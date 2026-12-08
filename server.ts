import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { Request, Response } from 'express';
import {
  and,
  asc,
  count,
  desc,
  eq,
  gte,
  ilike,
  inArray,
  lte,
  or,
  sql,
} from 'drizzle-orm';
import { createServer as createViteServer } from 'vite';
import { db } from './src/db/index.ts';
import {
  auditLogs,
  categories,
  contactMessages,
  customers,
  inventory,
  newsletterSubscribers,
  orderItems,
  orders,
  orderStatusHistory,
  productImages,
  products,
  productVariants,
  profiles,
  staffPermissions,
  storeSettings,
  userRoles,
} from './src/db/schema.ts';
import { ensureCatalogSeeded } from './src/db/seed.ts';
import { recordAuditLog } from './src/lib/audit.ts';
import { createRateLimiter } from './src/lib/rateLimit.ts';
import {
  AuthRequest,
  canManageCategories,
  canManageInventory,
  canManageProducts,
  canUpdateOrderStatus,
  canViewOrders,
  requireAuth,
  requireRoles,
  requireStaff,
} from './src/middleware/auth.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getClientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string | undefined)?.split(',')[0]?.trim() ||
    req.ip ||
    'unknown'
  );
}

function detectImageType(buffer: Buffer): { ext: string; mime: string } | null {
  if (buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function sanitizePublicUrl(url: string): string {
  const trimmed = url.trim();
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://')
  ) {
    return trimmed;
  }
  return '';
}

async function fetchHydratedProducts(options: { includeUnpublished?: boolean }) {
  const productRows = options.includeUnpublished
    ? await db.select().from(products).orderBy(desc(products.createdAt))
    : await db
        .select()
        .from(products)
        .where(eq(products.isPublished, true))
        .orderBy(desc(products.createdAt));

  if (productRows.length === 0) return [];

  const productIds = productRows.map((p) => p.id);
  const [categoryRows, imageRows, variantRows] = await Promise.all([
    db.select().from(categories).orderBy(asc(categories.sortOrder)),
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(asc(productImages.sortOrder)),
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds)),
  ]);

  const variantIds = variantRows.map((v) => v.id);
  const inventoryRows =
    variantIds.length > 0
      ? await db.select().from(inventory).where(inArray(inventory.variantId, variantIds))
      : [];

  const categoryMap = new Map(categoryRows.map((c) => [c.id, c]));
  const invMap = new Map(inventoryRows.map((i) => [i.variantId, i]));

  return productRows.map((product) => {
    const imgs = imageRows.filter((img) => img.productId === product.id);
    const vars = variantRows
      .filter((v) => v.productId === product.id)
      .map((v) => {
        const inv = invMap.get(v.id);
        return {
          ...v,
          quantity: inv?.quantity ?? 0,
          lowStockThreshold: inv?.lowStockThreshold ?? 5,
        };
      });

    const totalStock = vars.reduce((sum, v) => sum + v.quantity, 0);
    const effectivePrice = Number(product.discountedPrice ?? product.regularPrice);

    return {
      ...product,
      regularPriceNum: Number(product.regularPrice),
      discountedPriceNum: product.discountedPrice ? Number(product.discountedPrice) : null,
      effectivePrice,
      category: categoryMap.get(product.categoryId) ?? null,
      images: imgs,
      variants: vars,
      totalStock,
    };
  });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '8mb' }));

  // Serve uploaded product images safely
  app.use(
    '/uploads',
    express.static(UPLOADS_DIR, {
      fallthrough: true,
      maxAge: '7d',
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
      },
    })
  );

  // Rate limiters
  const checkoutLimiter = createRateLimiter({
    windowMs: 10 * 60 * 1000,
    maxRequests: 15,
    keyPrefix: 'checkout',
  });
  const trackLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    maxRequests: 30,
    keyPrefix: 'track',
  });
  const contactLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    maxRequests: 10,
    keyPrefix: 'contact',
  });
  const uploadLimiter = createRateLimiter({
    windowMs: 5 * 60 * 1000,
    maxRequests: 40,
    keyPrefix: 'upload',
  });

  // =========================================================================
  // SEO Routes: sitemap.xml & robots.txt
  // =========================================================================
  app.get('/robots.txt', (req, res) => {
    const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        'Disallow: /api/',
        `Sitemap: ${baseUrl}/sitemap.xml`,
      ].join('\n')
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      await ensureCatalogSeeded();
      const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(
        /\/$/,
        ''
      );
      const publishedProducts = await db
        .select({ slug: products.slug, updatedAt: products.updatedAt })
        .from(products)
        .where(eq(products.isPublished, true));

      const staticPaths = [
        '/',
        '/shop',
        '/men',
        '/women',
        '/kids',
        '/new-arrivals',
        '/best-sellers',
        '/track-order',
        '/about',
        '/contact',
        '/privacy-policy',
        '/terms',
      ];

      const urls = [
        ...staticPaths.map(
          (p) =>
            `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`
        ),
        ...publishedProducts.map(
          (p) =>
            `<url><loc>${baseUrl}/product/${p.slug}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`
        ),
      ];

      res
        .type('application/xml')
        .send(
          `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`
        );
    } catch (error) {
      console.error('Sitemap generation error:', error);
      res.status(500).send('Unable to generate sitemap');
    }
  });

  // =========================================================================
  // Health & Public Storefront Routes
  // =========================================================================
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/storefront/init', async (_req, res) => {
    try {
      await ensureCatalogSeeded();
      const [settings] = await db.select().from(storeSettings).limit(1);
      const activeCategories = await db
        .select()
        .from(categories)
        .where(eq(categories.isActive, true))
        .orderBy(asc(categories.sortOrder), asc(categories.name));

      res.json({ settings, categories: activeCategories });
    } catch (error) {
      console.error('Storefront init failed:', error);
      res.status(500).json({ error: 'Failed to load store settings' });
    }
  });

  app.get('/api/products', async (req, res) => {
    try {
      await ensureCatalogSeeded();
      let items = await fetchHydratedProducts({ includeUnpublished: false });

      const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
      const department =
        typeof req.query.department === 'string' ? req.query.department.trim() : '';
      const categorySlug =
        typeof req.query.category === 'string' ? req.query.category.trim() : '';
      const size = typeof req.query.size === 'string' ? req.query.size.trim() : '';
      const color = typeof req.query.color === 'string' ? req.query.color.trim().toLowerCase() : '';
      const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
      const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
      const featured = req.query.featured === 'true';
      const newArrival = req.query.newArrival === 'true';
      const bestSeller = req.query.bestSeller === 'true';
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';

      if (q) {
        items = items.filter(
          (p) =>
            p.name.toLowerCase().includes(q) ||
            p.description.toLowerCase().includes(q) ||
            p.sku.toLowerCase().includes(q) ||
            (p.category?.name.toLowerCase().includes(q) ?? false)
        );
      }

      if (department && department.toLowerCase() !== 'all') {
        const deptLower = department.toLowerCase();
        items = items.filter(
          (p) =>
            p.department.toLowerCase() === deptLower ||
            p.department.toLowerCase() === 'unisex'
        );
      }

      if (categorySlug && categorySlug !== 'all') {
        items = items.filter((p) => p.category?.slug === categorySlug);
      }

      if (size && size !== 'all') {
        items = items.filter((p) =>
          p.variants.some((v) => v.isActive && v.size === size && v.quantity > 0)
        );
      }

      if (color && color !== 'all') {
        items = items.filter((p) =>
          p.variants.some(
            (v) => v.isActive && v.colorName.toLowerCase().includes(color) && v.quantity > 0
          )
        );
      }

      if (minPrice !== null && !Number.isNaN(minPrice)) {
        items = items.filter((p) => p.effectivePrice >= minPrice);
      }

      if (maxPrice !== null && !Number.isNaN(maxPrice)) {
        items = items.filter((p) => p.effectivePrice <= maxPrice);
      }

      if (featured) items = items.filter((p) => p.isFeatured);
      if (newArrival) items = items.filter((p) => p.isNewArrival);
      if (bestSeller) items = items.filter((p) => p.isBestSeller);

      if (sort === 'price_asc') {
        items.sort((a, b) => a.effectivePrice - b.effectivePrice);
      } else if (sort === 'price_desc') {
        items.sort((a, b) => b.effectivePrice - a.effectivePrice);
      } else if (sort === 'popularity') {
        items.sort((a, b) => b.popularityScore - a.popularityScore);
      } else {
        items.sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      }

      res.json({ products: items });
    } catch (error) {
      console.error('Products fetch failed:', error);
      res.status(500).json({ error: 'Failed to load products' });
    }
  });

  app.get('/api/products/:slug', async (req, res) => {
    try {
      await ensureCatalogSeeded();
      const slug = req.params.slug;
      const items = await fetchHydratedProducts({ includeUnpublished: false });
      const product = items.find((p) => p.slug === slug);
      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }
      res.json({ product });
    } catch (error) {
      console.error('Product detail fetch failed:', error);
      res.status(500).json({ error: 'Failed to load product' });
    }
  });

  // =========================================================================
  // Cash on Delivery Checkout (Atomic Transaction + Server-Side Pricing)
  // =========================================================================
  app.post('/api/orders', checkoutLimiter, async (req, res) => {
    try {
      await ensureCatalogSeeded();
      const body = req.body ?? {};
      const customerName = String(body.customerName || '').trim();
      const phone = String(body.phone || '').trim();
      const email = body.email ? String(body.email).trim() : null;
      const province = String(body.province || '').trim();
      const district = String(body.district || '').trim();
      const municipality = String(body.municipality || '').trim();
      const wardNumber = String(body.wardNumber || '').trim();
      const fullAddress = String(body.fullAddress || '').trim();
      const orderNotes = body.orderNotes ? String(body.orderNotes).trim() : null;
      const rawItems = Array.isArray(body.items) ? body.items : [];

      if (
        !customerName ||
        customerName.length < 2 ||
        !phone ||
        phone.replace(/\D/g, '').length < 7 ||
        !province ||
        !district ||
        !municipality ||
        !wardNumber ||
        !fullAddress
      ) {
        return res.status(400).json({
          error:
            'Please fill in all required delivery fields including full name, valid phone number, province, district, municipality, ward number, and full delivery address.',
        });
      }

      if (rawItems.length === 0 || rawItems.length > 30) {
        return res.status(400).json({ error: 'Your shopping bag is empty or exceeds item limits.' });
      }

      // Merge duplicate variantIds safely
      const qtyByVariant = new Map<number, number>();
      for (const item of rawItems) {
        const variantId = Number(item?.variantId);
        const qty = Number(item?.quantity);
        if (!Number.isInteger(variantId) || variantId <= 0 || !Number.isInteger(qty) || qty <= 0 || qty > 50) {
          return res.status(400).json({ error: 'Invalid item quantity or variant selection.' });
        }
        qtyByVariant.set(variantId, (qtyByVariant.get(variantId) ?? 0) + qty);
      }

      const result = await db.transaction(async (tx) => {
        const [settings] = await tx.select().from(storeSettings).limit(1);
        const defaultDelivery = Number(settings?.defaultDeliveryCharge ?? 150);
        const freeThreshold = Number(settings?.freeDeliveryThreshold ?? 8000);

        let subtotal = 0;
        const preparedItems: Array<{
          productId: number;
          variantId: number;
          productNameSnapshot: string;
          skuSnapshot: string;
          sizeSnapshot: string;
          colorSnapshot: string;
          imageUrlSnapshot: string | null;
          unitPriceSnapshot: string;
          quantity: number;
          lineTotal: string;
        }> = [];

        for (const [variantId, qty] of qtyByVariant.entries()) {
          const [variant] = await tx
            .select()
            .from(productVariants)
            .where(eq(productVariants.id, variantId))
            .limit(1);

          if (!variant || !variant.isActive) {
            throw Object.assign(new Error('Selected product variant is no longer available.'), {
              statusCode: 400,
            });
          }

          const [product] = await tx
            .select()
            .from(products)
            .where(eq(products.id, variant.productId))
            .limit(1);

          if (!product || !product.isPublished) {
            throw Object.assign(
              new Error(`"${product?.name || 'Product'}" is currently unavailable.`),
              { statusCode: 400 }
            );
          }

          // Atomic stock check & decrement inside transaction to prevent overselling
          const updatedInv = await tx
            .update(inventory)
            .set({
              quantity: sql`${inventory.quantity} - ${qty}`,
              updatedAt: new Date(),
            })
            .where(and(eq(inventory.variantId, variantId), gte(inventory.quantity, qty)))
            .returning();

          if (updatedInv.length === 0) {
            throw Object.assign(
              new Error(
                `Insufficient stock for ${product.name} (${variant.size} · ${variant.colorName}). Please adjust quantity.`
              ),
              { statusCode: 409 }
            );
          }

          const [primaryImg] = await tx
            .select()
            .from(productImages)
            .where(eq(productImages.productId, product.id))
            .orderBy(desc(productImages.isPrimary), asc(productImages.sortOrder))
            .limit(1);

          const unitPrice = Number(product.discountedPrice ?? product.regularPrice);
          const lineTotal = unitPrice * qty;
          subtotal += lineTotal;

          preparedItems.push({
            productId: product.id,
            variantId: variant.id,
            productNameSnapshot: product.name,
            skuSnapshot: variant.variantSku,
            sizeSnapshot: variant.size,
            colorSnapshot: variant.colorName,
            imageUrlSnapshot: primaryImg?.imageUrl ?? null,
            unitPriceSnapshot: unitPrice.toFixed(2),
            quantity: qty,
            lineTotal: lineTotal.toFixed(2),
          });
        }

        const deliveryCharge = subtotal >= freeThreshold ? 0 : defaultDelivery;
        const grandTotal = subtotal + deliveryCharge;

        // Upsert customer record by phone
        const [customer] = await tx
          .insert(customers)
          .values({
            fullName: customerName,
            phone,
            email,
            province,
            district,
            municipality,
            wardNumber,
            fullAddress,
            totalOrders: 1,
          })
          .onConflictDoUpdate({
            target: customers.phone,
            set: {
              fullName: customerName,
              email,
              province,
              district,
              municipality,
              wardNumber,
              fullAddress,
              totalOrders: sql`${customers.totalOrders} + 1`,
              updatedAt: new Date(),
            },
          })
          .returning();

        const year = new Date().getFullYear();
        const randomCode = crypto.randomInt(100000, 999999);
        const orderNumber = `AV-${year}-${randomCode}`;
        const trackingToken = crypto.randomBytes(16).toString('hex');

        const [createdOrder] = await tx
          .insert(orders)
          .values({
            orderNumber,
            trackingToken,
            customerId: customer.id,
            customerName,
            phone,
            email,
            province,
            district,
            municipality,
            wardNumber,
            fullAddress,
            orderNotes,
            paymentMethod: 'Cash on Delivery',
            paymentStatus: 'UNPAID',
            status: 'New',
            subtotal: subtotal.toFixed(2),
            deliveryCharge: deliveryCharge.toFixed(2),
            grandTotal: grandTotal.toFixed(2),
          })
          .returning();

        for (const pi of preparedItems) {
          await tx.insert(orderItems).values({
            orderId: createdOrder.id,
            ...pi,
          });
        }

        await tx.insert(orderStatusHistory).values({
          orderId: createdOrder.id,
          previousStatus: null,
          newStatus: 'New',
          note: 'Cash on Delivery order placed via storefront.',
          changedByName: 'Customer Checkout',
        });

        return {
          order: createdOrder,
          items: preparedItems,
        };
      });

      res.status(201).json(result);
    } catch (error: any) {
      const statusCode = error?.statusCode || 500;
      console.error('Order creation error:', error);
      res.status(statusCode).json({
        error: error?.message || 'Could not complete order. Please try again.',
      });
    }
  });

  app.post('/api/orders/track', trackLimiter, async (req, res) => {
    try {
      const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
      const phone = String(req.body?.phone || '').trim();
      const trackingToken = String(req.body?.trackingToken || '').trim();

      if (!orderNumber || (!phone && !trackingToken)) {
        return res.status(400).json({
          error: 'Please enter both your order number and phone number to track your order.',
        });
      }

      const [order] = await db
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderNumber))
        .limit(1);

      if (!order) {
        return res.status(404).json({ error: 'No matching order found.' });
      }

      const normalizedInputPhone = phone.replace(/\D/g, '');
      const normalizedOrderPhone = order.phone.replace(/\D/g, '');
      const phoneMatches =
        normalizedInputPhone.length >= 6 && normalizedOrderPhone === normalizedInputPhone;
      const tokenMatches = trackingToken && order.trackingToken === trackingToken;

      if (!phoneMatches && !tokenMatches) {
        return res.status(403).json({
          error: 'Order verification failed. Check your order number and phone number.',
        });
      }

      const [items, history] = await Promise.all([
        db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
        db
          .select()
          .from(orderStatusHistory)
          .where(eq(orderStatusHistory.orderId, order.id))
          .orderBy(asc(orderStatusHistory.createdAt)),
      ]);

      // Strip internal staff notes from public response
      const { internalNotes: _hidden, ...publicOrder } = order;
      res.json({ order: publicOrder, items, history });
    } catch (error) {
      console.error('Order tracking failed:', error);
      res.status(500).json({ error: 'Unable to look up order status.' });
    }
  });

  app.post('/api/newsletter', contactLimiter, async (req, res) => {
    try {
      const email = String(req.body?.email || '').trim().toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Please enter a valid email address.' });
      }
      await db
        .insert(newsletterSubscribers)
        .values({ email })
        .onConflictDoNothing({ target: newsletterSubscribers.email });
      res.json({ ok: true, message: 'Subscribed to Atelier Vera dispatches.' });
    } catch (error) {
      console.error('Newsletter error:', error);
      res.status(500).json({ error: 'Unable to subscribe right now.' });
    }
  });

  app.post('/api/contact', contactLimiter, async (req, res) => {
    try {
      const name = String(req.body?.name || '').trim();
      const email = String(req.body?.email || '').trim();
      const subject = String(req.body?.subject || '').trim();
      const message = String(req.body?.message || '').trim();

      if (!name || !email || !subject || !message) {
        return res.status(400).json({ error: 'All contact fields are required.' });
      }

      await db.insert(contactMessages).values({ name, email, subject, message });
      res.status(201).json({ ok: true, message: 'Thank you. Our concierge team will respond shortly.' });
    } catch (error) {
      console.error('Contact form error:', error);
      res.status(500).json({ error: 'Unable to send message.' });
    }
  });

  // =========================================================================
  // Admin Auth & First Owner One-Time Setup
  // =========================================================================
  app.get('/api/admin/bootstrap-status', async (_req, res) => {
    try {
      await ensureCatalogSeeded();
      const [{ value: ownerCount }] = await db
        .select({ value: count() })
        .from(userRoles)
        .where(eq(userRoles.role, 'OWNER'));
      res.json({ ownerBootstrapped: Number(ownerCount) > 0 });
    } catch (error) {
      console.error('Bootstrap status error:', error);
      res.status(500).json({ error: 'Failed to inspect owner status' });
    }
  });

  app.post('/api/admin/bootstrap-owner', requireAuth, async (req: AuthRequest, res) => {
    try {
      if (!req.user?.uid || !req.user.email) {
        return res.status(400).json({ error: 'Authenticated email account required.' });
      }

      const fullName =
        String(req.body?.fullName || req.user.name || '').trim() ||
        req.user.email.split('@')[0];

      // Optional env guard: if OWNER_BOOTSTRAP_EMAIL is set in secrets, enforce it
      const requiredBootstrapEmail = process.env.OWNER_BOOTSTRAP_EMAIL?.trim().toLowerCase();
      if (
        requiredBootstrapEmail &&
        req.user.email.trim().toLowerCase() !== requiredBootstrapEmail
      ) {
        return res.status(403).json({
          error: 'This email is not authorized for initial owner setup.',
        });
      }

      const created = await db.transaction(async (tx) => {
        const [{ value: existingOwners }] = await tx
          .select({ value: count() })
          .from(userRoles)
          .where(eq(userRoles.role, 'OWNER'));

        if (Number(existingOwners) > 0) {
          throw Object.assign(
            new Error('An owner account already exists. Ask the store owner to add you as staff.'),
            { statusCode: 403 }
          );
        }

        const email = req.user!.email!.trim().toLowerCase();
        const [profile] = await tx
          .insert(profiles)
          .values({
            uid: req.user!.uid,
            email,
            fullName,
            isActive: true,
            lastLoginAt: new Date(),
          })
          .onConflictDoUpdate({
            target: profiles.email,
            set: {
              uid: req.user!.uid,
              fullName,
              isActive: true,
              lastLoginAt: new Date(),
              updatedAt: new Date(),
            },
          })
          .returning();

        await tx
          .insert(userRoles)
          .values({
            userId: profile.id,
            role: 'OWNER',
            assignedByUserId: profile.id,
          })
          .onConflictDoUpdate({
            target: userRoles.userId,
            set: { role: 'OWNER', updatedAt: new Date() },
          });

        await tx
          .insert(staffPermissions)
          .values({
            userId: profile.id,
            canManageProducts: true,
            canManageInventory: true,
            canManageCategories: true,
            canViewOrders: true,
            canUpdateOrderStatus: true,
            allowedOrderStatuses: [
              'New',
              'Confirmed',
              'Processing',
              'Shipped',
              'Delivered',
              'Cancelled',
              'Returned',
            ],
          })
          .onConflictDoUpdate({
            target: staffPermissions.userId,
            set: {
              canManageProducts: true,
              canManageInventory: true,
              canManageCategories: true,
              canViewOrders: true,
              canUpdateOrderStatus: true,
            },
          });

        await tx
          .update(storeSettings)
          .set({ ownerBootstrapped: true, updatedAt: new Date() });

        return profile;
      });

      await recordAuditLog({
        actorUserId: created.id,
        actorEmail: created.email,
        actorRole: 'OWNER',
        action: 'OWNER_BOOTSTRAPPED',
        entityType: 'profiles',
        entityId: created.id,
        ipAddress: getClientIp(req),
      });

      res.status(201).json({ ok: true, profile: created, role: 'OWNER' });
    } catch (error: any) {
      res.status(error?.statusCode || 500).json({
        error: error?.message || 'Failed to complete first owner setup.',
      });
    }
  });

  app.get('/api/admin/me', requireAuth, requireStaff, (req: AuthRequest, res) => {
    res.json({
      profile: req.staff!.profile,
      role: req.staff!.role,
      permissions: req.staff!.permissions,
    });
  });

  // =========================================================================
  // Admin Dashboard Overview
  // =========================================================================
  app.get('/api/admin/overview', requireAuth, requireStaff, async (_req: AuthRequest, res) => {
    try {
      const [
        [{ value: totalProducts }],
        [{ value: totalOrders }],
        [{ value: pendingOrders }],
        [{ value: confirmedOrders }],
        [{ value: deliveredOrders }],
        deliveredRows,
        allInventory,
        recentOrders,
      ] = await Promise.all([
        db.select({ value: count() }).from(products),
        db.select({ value: count() }).from(orders),
        db.select({ value: count() }).from(orders).where(eq(orders.status, 'New')),
        db.select({ value: count() }).from(orders).where(eq(orders.status, 'Confirmed')),
        db.select({ value: count() }).from(orders).where(eq(orders.status, 'Delivered')),
        db
          .select({ grandTotal: orders.grandTotal })
          .from(orders)
          .where(eq(orders.status, 'Delivered')),
        db
          .select({
            variantId: productVariants.id,
            variantSku: productVariants.variantSku,
            size: productVariants.size,
            colorName: productVariants.colorName,
            quantity: inventory.quantity,
            lowStockThreshold: inventory.lowStockThreshold,
            productName: products.name,
            productId: products.id,
          })
          .from(inventory)
          .innerJoin(productVariants, eq(inventory.variantId, productVariants.id))
          .innerJoin(products, eq(productVariants.productId, products.id))
          .where(lte(inventory.quantity, inventory.lowStockThreshold))
          .orderBy(asc(inventory.quantity))
          .limit(20),
        db.select().from(orders).orderBy(desc(orders.createdAt)).limit(8),
      ]);

      const deliveredSalesTotal = deliveredRows.reduce(
        (sum, r) => sum + Number(r.grandTotal),
        0
      );

      res.json({
        metrics: {
          totalProducts: Number(totalProducts),
          totalOrders: Number(totalOrders),
          pendingOrders: Number(pendingOrders),
          confirmedOrders: Number(confirmedOrders),
          deliveredOrders: Number(deliveredOrders),
          deliveredSalesTotal,
          lowStockCount: allInventory.length,
        },
        lowStockItems: allInventory,
        recentOrders,
      });
    } catch (error) {
      console.error('Admin overview failed:', error);
      res.status(500).json({ error: 'Failed to load dashboard overview' });
    }
  });

  // =========================================================================
  // Admin Image Upload (Secure Base64 + Magic Bytes Validation)
  // =========================================================================
  app.post(
    '/api/admin/upload',
    uploadLimiter,
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res) => {
      if (!canManageProducts(req.staff!)) {
        return res.status(403).json({ error: 'Permission denied to upload product media.' });
      }

      try {
        const dataUrl = String(req.body?.dataUrl || '');
        const match = dataUrl.match(/^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/);
        if (!match) {
          return res.status(400).json({
            error: 'Unsupported image format. Upload JPEG, PNG, or WEBP files only.',
          });
        }

        const buffer = Buffer.from(match[2], 'base64');
        if (buffer.length > 4 * 1024 * 1024) {
          return res.status(400).json({ error: 'Image must be 4MB or smaller.' });
        }

        const detected = detectImageType(buffer);
        if (!detected) {
          return res.status(400).json({ error: 'Invalid or corrupted image binary signature.' });
        }

        const filename = `${crypto.randomUUID()}.${detected.ext}`;
        const resolvedPath = path.resolve(UPLOADS_DIR, filename);
        if (!resolvedPath.startsWith(UPLOADS_DIR + path.sep)) {
          return res.status(400).json({ error: 'Invalid upload destination' });
        }

        await fs.promises.writeFile(resolvedPath, buffer);
        res.status(201).json({ url: `/uploads/${filename}` });
      } catch (error) {
        console.error('Upload error:', error);
        res.status(500).json({ error: 'Image upload failed' });
      }
    }
  );

  // =========================================================================
  // Admin Products & Categories
  // =========================================================================
  app.get('/api/admin/products', requireAuth, requireStaff, async (_req, res) => {
    try {
      const items = await fetchHydratedProducts({ includeUnpublished: true });
      res.json({ products: items });
    } catch (error) {
      console.error('Admin products error:', error);
      res.status(500).json({ error: 'Failed to fetch products' });
    }
  });

  app.post('/api/admin/products', requireAuth, requireStaff, async (req: AuthRequest, res) => {
    if (!canManageProducts(req.staff!)) {
      return res.status(403).json({ error: 'You do not have permission to create products.' });
    }

    try {
      const body = req.body ?? {};
      const name = String(body.name || '').trim();
      const description = String(body.description || '').trim();
      const fabricCare = String(
        body.fabricCare || 'Dry clean or gentle cold wash. Lay flat to dry.'
      ).trim();
      const categoryId = Number(body.categoryId);
      const department = String(body.department || 'Women').trim();
      const sku = String(body.sku || '').trim().toUpperCase();
      const regularPrice = Number(body.regularPrice);
      const discountedPrice =
        body.discountedPrice !== undefined &&
        body.discountedPrice !== null &&
        body.discountedPrice !== ''
          ? Number(body.discountedPrice)
          : null;

      if (
        !name ||
        !description ||
        !sku ||
        !Number.isInteger(categoryId) ||
        Number.isNaN(regularPrice) ||
        regularPrice < 0
      ) {
        return res.status(400).json({
          error: 'Product name, description, SKU, category, and valid regular price are required.',
        });
      }

      if (
        discountedPrice !== null &&
        (Number.isNaN(discountedPrice) || discountedPrice < 0 || discountedPrice >= regularPrice)
      ) {
        return res.status(400).json({
          error: 'Discounted price must be non-negative and lower than the regular price.',
        });
      }

      const imagesInput: Array<{ imageUrl: string; altText?: string; isPrimary?: boolean }> =
        Array.isArray(body.images) ? body.images : [];
      const variantsInput: Array<{
        size: string;
        colorName: string;
        colorHex?: string;
        quantity?: number;
        lowStockThreshold?: number;
      }> = Array.isArray(body.variants) ? body.variants : [];

      if (variantsInput.length === 0) {
        return res.status(400).json({
          error: 'At least one size and color variant is required.',
        });
      }

      const baseSlug = slugify(name) || `product-${Date.now()}`;
      const uniqueSlug = `${baseSlug}-${crypto.randomInt(100, 999)}`;

      const created = await db.transaction(async (tx) => {
        const [product] = await tx
          .insert(products)
          .values({
            name,
            slug: uniqueSlug,
            description,
            fabricCare,
            categoryId,
            department,
            sku,
            regularPrice: regularPrice.toFixed(2),
            discountedPrice: discountedPrice !== null ? discountedPrice.toFixed(2) : null,
            isFeatured: Boolean(body.isFeatured),
            isNewArrival: Boolean(body.isNewArrival),
            isBestSeller: Boolean(body.isBestSeller),
            isPublished: body.isPublished !== false,
          })
          .returning();

        for (let i = 0; i < imagesInput.length; i++) {
          const safeUrl = sanitizePublicUrl(String(imagesInput[i].imageUrl || ''));
          if (!safeUrl) continue;
          await tx.insert(productImages).values({
            productId: product.id,
            imageUrl: safeUrl,
            altText: String(imagesInput[i].altText || name),
            sortOrder: i,
            isPrimary: Boolean(imagesInput[i].isPrimary ?? i === 0),
          });
        }

        for (const v of variantsInput) {
          const size = String(v.size || '').trim().toUpperCase();
          const colorName = String(v.colorName || '').trim();
          const colorHex = String(v.colorHex || '#18181B').trim();
          const qty = Math.max(0, Math.floor(Number(v.quantity ?? 0)));
          const threshold = Math.max(0, Math.floor(Number(v.lowStockThreshold ?? 5)));
          if (!size || !colorName) continue;

          const colorCode = colorName.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'CLR';
          const variantSku = `${sku}-${size}-${colorCode}-${crypto.randomInt(10, 99)}`;

          const [variant] = await tx
            .insert(productVariants)
            .values({
              productId: product.id,
              size,
              colorName,
              colorHex,
              variantSku,
              isActive: true,
            })
            .returning();

          await tx.insert(inventory).values({
            variantId: variant.id,
            quantity: qty,
            lowStockThreshold: threshold,
          });
        }

        return product;
      });

      await recordAuditLog({
        actorUserId: req.staff!.profile.id,
        actorEmail: req.staff!.profile.email,
        actorRole: req.staff!.role,
        action: 'PRODUCT_CREATED',
        entityType: 'products',
        entityId: created.id,
        details: { name: created.name, sku: created.sku },
        ipAddress: getClientIp(req),
      });

      res.status(201).json({ product: created });
    } catch (error: any) {
      console.error('Create product error:', error);
      res.status(400).json({ error: error?.message || 'Failed to create product' });
    }
  });

  app.put('/api/admin/products/:id', requireAuth, requireStaff, async (req: AuthRequest, res) => {
    if (!canManageProducts(req.staff!)) {
      return res.status(403).json({ error: 'You do not have permission to edit products.' });
    }

    try {
      const productId = Number(req.params.id);
      if (!Number.isInteger(productId)) {
        return res.status(400).json({ error: 'Invalid product ID' });
      }

      const body = req.body ?? {};
      const name = String(body.name || '').trim();
      const description = String(body.description || '').trim();
      const fabricCare = String(
        body.fabricCare || 'Dry clean or gentle cold wash. Lay flat to dry.'
      ).trim();
      const categoryId = Number(body.categoryId);
      const department = String(body.department || 'Women').trim();
      const sku = String(body.sku || '').trim().toUpperCase();
      const regularPrice = Number(body.regularPrice);
      const discountedPrice =
        body.discountedPrice !== undefined &&
        body.discountedPrice !== null &&
        body.discountedPrice !== ''
          ? Number(body.discountedPrice)
          : null;

      if (!name || !description || !sku || Number.isNaN(regularPrice) || regularPrice < 0) {
        return res.status(400).json({ error: 'Missing required product fields.' });
      }

      if (
        discountedPrice !== null &&
        (Number.isNaN(discountedPrice) || discountedPrice < 0 || discountedPrice >= regularPrice)
      ) {
        return res.status(400).json({
          error: 'Discounted price must be lower than regular price.',
        });
      }

      const imagesInput: Array<{ imageUrl: string; altText?: string; isPrimary?: boolean }> =
        Array.isArray(body.images) ? body.images : [];
      const variantsInput: Array<{
        id?: number;
        size: string;
        colorName: string;
        colorHex?: string;
        quantity?: number;
        lowStockThreshold?: number;
      }> = Array.isArray(body.variants) ? body.variants : [];

      const updated = await db.transaction(async (tx) => {
        const [product] = await tx
          .update(products)
          .set({
            name,
            description,
            fabricCare,
            categoryId,
            department,
            sku,
            regularPrice: regularPrice.toFixed(2),
            discountedPrice: discountedPrice !== null ? discountedPrice.toFixed(2) : null,
            isFeatured: Boolean(body.isFeatured),
            isNewArrival: Boolean(body.isNewArrival),
            isBestSeller: Boolean(body.isBestSeller),
            isPublished: Boolean(body.isPublished),
            updatedAt: new Date(),
          })
          .where(eq(products.id, productId))
          .returning();

        if (!product) {
          throw Object.assign(new Error('Product not found'), { statusCode: 404 });
        }

        // Replace images cleanly
        await tx.delete(productImages).where(eq(productImages.productId, productId));
        for (let i = 0; i < imagesInput.length; i++) {
          const safeUrl = sanitizePublicUrl(String(imagesInput[i].imageUrl || ''));
          if (!safeUrl) continue;
          await tx.insert(productImages).values({
            productId,
            imageUrl: safeUrl,
            altText: String(imagesInput[i].altText || name),
            sortOrder: i,
            isPrimary: Boolean(imagesInput[i].isPrimary ?? i === 0),
          });
        }

        // Sync variants cleanly while preserving existing variant IDs
        const existingVariants = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.productId, productId));
        const existingByKey = new Map(
          existingVariants.map((v) => [`${v.size}::${v.colorName.toLowerCase()}`, v])
        );
        const keptIds = new Set<number>();

        for (const v of variantsInput) {
          const size = String(v.size || '').trim().toUpperCase();
          const colorName = String(v.colorName || '').trim();
          const colorHex = String(v.colorHex || '#18181B').trim();
          const qty = Math.max(0, Math.floor(Number(v.quantity ?? 0)));
          const threshold = Math.max(0, Math.floor(Number(v.lowStockThreshold ?? 5)));
          if (!size || !colorName) continue;

          const existing = existingByKey.get(`${size}::${colorName.toLowerCase()}`);
          if (existing) {
            keptIds.add(existing.id);
            await tx
              .update(productVariants)
              .set({ colorHex, isActive: true })
              .where(eq(productVariants.id, existing.id));
            await tx
              .update(inventory)
              .set({ quantity: qty, lowStockThreshold: threshold, updatedAt: new Date() })
              .where(eq(inventory.variantId, existing.id));
          } else {
            const colorCode =
              colorName.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'CLR';
            const variantSku = `${sku}-${size}-${colorCode}-${crypto.randomInt(10, 99)}`;
            const [inserted] = await tx
              .insert(productVariants)
              .values({
                productId,
                size,
                colorName,
                colorHex,
                variantSku,
                isActive: true,
              })
              .returning();
            keptIds.add(inserted.id);
            await tx.insert(inventory).values({
              variantId: inserted.id,
              quantity: qty,
              lowStockThreshold: threshold,
            });
          }
        }

        for (const oldVar of existingVariants) {
          if (!keptIds.has(oldVar.id)) {
            await tx
              .update(productVariants)
              .set({ isActive: false })
              .where(eq(productVariants.id, oldVar.id));
          }
        }

        return product;
      });

      await recordAuditLog({
        actorUserId: req.staff!.profile.id,
        actorEmail: req.staff!.profile.email,
        actorRole: req.staff!.role,
        action: 'PRODUCT_UPDATED',
        entityType: 'products',
        entityId: productId,
        details: { name: updated.name, sku: updated.sku },
        ipAddress: getClientIp(req),
      });

      res.json({ product: updated });
    } catch (error: any) {
      res.status(error?.statusCode || 500).json({ error: error?.message || 'Update failed' });
    }
  });

  app.patch(
    '/api/admin/products/:id/flags',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res) => {
      if (!canManageProducts(req.staff!)) {
        return res.status(403).json({ error: 'Permission denied' });
      }
      const productId = Number(req.params.id);
      const patch: Partial<typeof products.$inferInsert> = { updatedAt: new Date() };
      if (typeof req.body?.isPublished === 'boolean') patch.isPublished = req.body.isPublished;
      if (typeof req.body?.isFeatured === 'boolean') patch.isFeatured = req.body.isFeatured;
      if (typeof req.body?.isNewArrival === 'boolean') patch.isNewArrival = req.body.isNewArrival;
      if (typeof req.body?.isBestSeller === 'boolean') patch.isBestSeller = req.body.isBestSeller;

      const [updated] = await db
        .update(products)
        .set(patch)
        .where(eq(products.id, productId))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Product not found' });

      await recordAuditLog({
        actorUserId: req.staff!.profile.id,
        actorEmail: req.staff!.profile.email,
        actorRole: req.staff!.role,
        action: 'PRODUCT_FLAGS_UPDATED',
        entityType: 'products',
        entityId: productId,
        details: patch as Record<string, unknown>,
        ipAddress: getClientIp(req),
      });

      res.json({ product: updated });
    }
  );

  app.delete(
    '/api/admin/products/:id',
    requireAuth,
    requireStaff,
    requireRoles('OWNER', 'ADMIN'),
    async (req: AuthRequest, res) => {
      const productId = Number(req.params.id);
      const [deleted] = await db
        .delete(products)
        .where(eq(products.id, productId))
        .returning();
      if (!deleted) return res.status(404).json({ error: 'Product not found' });

      await recordAuditLog({
        actorUserId: req.staff!.profile.id,
        actorEmail: req.staff!.profile.email,
        actorRole: req.staff!.role,
        action: 'PRODUCT_DELETED',
        entityType: 'products',
        entityId: productId,
        details: { name: deleted.name, sku: deleted.sku },
        ipAddress: getClientIp(req),
      });

      res.json({ ok: true });
    }
  );

  // Categories
  app.get('/api/admin/categories', requireAuth, requireStaff, async (_req, res) => {
    const rows = await db
      .select()
      .from(categories)
      .orderBy(asc(categories.sortOrder), asc(categories.name));
    res.json({ categories: rows });
  });

  app.post('/api/admin/categories', requireAuth, requireStaff, async (req: AuthRequest, res) => {
    if (!canManageCategories(req.staff!)) {
      return res.status(403).json({ error: 'Permission denied to manage categories.' });
    }
    const name = String(req.body?.name || '').trim();
    const department = String(req.body?.department || 'Unisex').trim();
    const description = String(req.body?.description || '').trim();
    const imageUrl = req.body?.imageUrl ? sanitizePublicUrl(String(req.body.imageUrl)) : null;
    if (!name) return res.status(400).json({ error: 'Category name is required.' });

    const slug = slugify(name);
    const [created] = await db
      .insert(categories)
      .values({
        name,
        slug,
        department,
        description,
        imageUrl,
        sortOrder: Number(req.body?.sortOrder || 0),
        isActive: req.body?.isActive !== false,
      })
      .returning();

    await recordAuditLog({
      actorUserId: req.staff!.profile.id,
      actorEmail: req.staff!.profile.email,
      actorRole: req.staff!.role,
      action: 'CATEGORY_CREATED',
      entityType: 'categories',
      entityId: created.id,
      details: { name: created.name },
      ipAddress: getClientIp(req),
    });

    res.status(201).json({ category: created });
  });

  app.put('/api/admin/categories/:id', requireAuth, requireStaff, async (req: AuthRequest, res) => {
    if (!canManageCategories(req.staff!)) {
      return res.status(403).json({ error: 'Permission denied' });
    }
    const id = Number(req.params.id);
    const name = String(req.body?.name || '').trim();
    if (!name) return res.status(400).json({ error: 'Category name is required.' });

    const [updated] = await db
      .update(categories)
      .set({
        name,
        department: String(req.body?.department || 'Unisex'),
        description: String(req.body?.description || ''),
        imageUrl: req.body?.imageUrl ? sanitizePublicUrl(String(req.body.imageUrl)) : null,
        isActive: req.body?.isActive !== false,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, id))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Category not found' });
    res.json({ category: updated });
  });

  app.delete(
    '/api/admin/categories/:id',
    requireAuth,
    requireStaff,
    requireRoles('OWNER', 'ADMIN'),
    async (req: AuthRequest, res) => {
      try {
        const id = Number(req.params.id);
        const [deleted] = await db.delete(categories).where(eq(categories.id, id)).returning();
        if (!deleted) return res.status(404).json({ error: 'Category not found' });
        res.json({ ok: true });
      } catch {
        res.status(400).json({
          error: 'Cannot delete a category that still has products assigned to it.',
        });
      }
    }
  );

  // =========================================================================
  // Admin Inventory
  // =========================================================================
  app.get('/api/admin/inventory', requireAuth, requireStaff, async (_req, res) => {
    const rows = await db
      .select({
        variantId: productVariants.id,
        productId: products.id,
        productName: products.name,
        sku: products.sku,
        variantSku: productVariants.variantSku,
        size: productVariants.size,
        colorName: productVariants.colorName,
        colorHex: productVariants.colorHex,
        isActive: productVariants.isActive,
        quantity: inventory.quantity,
        lowStockThreshold: inventory.lowStockThreshold,
        updatedAt: inventory.updatedAt,
      })
      .from(inventory)
      .innerJoin(productVariants, eq(inventory.variantId, productVariants.id))
      .innerJoin(products, eq(productVariants.productId, products.id))
      .orderBy(asc(inventory.quantity), asc(products.name));

    res.json({ inventory: rows });
  });

  app.patch(
    '/api/admin/inventory/:variantId',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res) => {
      if (!canManageInventory(req.staff!)) {
        return res.status(403).json({ error: 'You do not have permission to adjust inventory.' });
      }
      const variantId = Number(req.params.variantId);
      const quantity = Math.max(0, Math.floor(Number(req.body?.quantity ?? 0)));
      const lowStockThreshold = Math.max(0, Math.floor(Number(req.body?.lowStockThreshold ?? 5)));

      const [updated] = await db
        .update(inventory)
        .set({ quantity, lowStockThreshold, updatedAt: new Date() })
        .where(eq(inventory.variantId, variantId))
        .returning();

      if (!updated) return res.status(404).json({ error: 'Variant inventory record not found' });

      await recordAuditLog({
        actorUserId: req.staff!.profile.id,
        actorEmail: req.staff!.profile.email,
        actorRole: req.staff!.role,
        action: 'INVENTORY_ADJUSTED',
        entityType: 'inventory',
        entityId: variantId,
        details: { quantity, lowStockThreshold },
        ipAddress: getClientIp(req),
      });

      res.json({ inventory: updated });
    }
  );

  // =========================================================================
  // Admin Orders Management (Atomic Cancellation Stock Restore + Status History)
  // =========================================================================
  app.get('/api/admin/orders', requireAuth, requireStaff, async (req: AuthRequest, res) => {
    if (!canViewOrders(req.staff!)) {
      return res.status(403).json({ error: 'You do not have permission to view orders.' });
    }

    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'All';
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';

    const conditions = [];
    if (statusFilter && statusFilter !== 'All') {
      conditions.push(eq(orders.status, statusFilter as any));
    }
    if (q) {
      conditions.push(
        or(
          ilike(orders.orderNumber, `%${q}%`),
          ilike(orders.phone, `%${q}%`),
          ilike(orders.customerName, `%${q}%`)
        )
      );
    }

    const orderRows =
      conditions.length > 0
        ? await db
            .select()
            .from(orders)
            .where(and(...conditions))
            .orderBy(desc(orders.createdAt))
        : await db.select().from(orders).orderBy(desc(orders.createdAt));

    const orderIds = orderRows.map((o) => o.id);
    const [itemsRows, historyRows] =
      orderIds.length > 0
        ? await Promise.all([
            db.select().from(orderItems).where(inArray(orderItems.orderId, orderIds)),
            db
              .select()
              .from(orderStatusHistory)
              .where(inArray(orderStatusHistory.orderId, orderIds))
              .orderBy(asc(orderStatusHistory.createdAt)),
          ])
        : [[], []];

    const hydrated = orderRows.map((o) => ({
      ...o,
      items: itemsRows.filter((i) => i.orderId === o.id),
      history: historyRows.filter((h) => h.orderId === o.id),
    }));

    res.json({ orders: hydrated });
  });

  app.patch(
    '/api/admin/orders/:id/status',
    requireAuth,
    requireStaff,
    async (req: AuthRequest, res) => {
      try {
        const orderId = Number(req.params.id);
        const newStatus = req.body?.status as string | undefined;
        const internalNotes =
          typeof req.body?.internalNotes === 'string' ? req.body.internalNotes : undefined;
        const paymentCollected = req.body?.paymentCollected;

        const validStatuses = [
          'New',
          'Confirmed',
          'Processing',
          'Shipped',
          'Delivered',
          'Cancelled',
          'Returned',
        ];
        if (newStatus && !validStatuses.includes(newStatus)) {
          return res.status(400).json({ error: 'Invalid order status.' });
        }

        if (newStatus && !canUpdateOrderStatus(req.staff!, newStatus)) {
          return res.status(403).json({
            error: `Your role or staff permissions do not allow moving orders to "${newStatus}".`,
          });
        }

        const updatedOrder = await db.transaction(async (tx) => {
          const [existing] = await tx
            .select()
            .from(orders)
            .where(eq(orders.id, orderId))
            .limit(1);

          if (!existing) {
            throw Object.assign(new Error('Order not found'), { statusCode: 404 });
          }

          const targetStatus = (newStatus ?? existing.status) as typeof existing.status;

          // Never mark COD paid before delivery
          let nextPaymentStatus = existing.paymentStatus;
          if (paymentCollected === true) {
            if (targetStatus !== 'Delivered') {
              throw Object.assign(
                new Error('Cash on Delivery orders can only be marked paid upon delivery.'),
                { statusCode: 400 }
              );
            }
            nextPaymentStatus = 'COLLECTED';
          }

          // Stock restoration when moving to Cancelled or Returned
          let nextInventoryRestored = existing.inventoryRestored;
          if (
            (targetStatus === 'Cancelled' || targetStatus === 'Returned') &&
            !existing.inventoryRestored
          ) {
            const items = await tx
              .select()
              .from(orderItems)
              .where(eq(orderItems.orderId, orderId));

            for (const item of items) {
              if (item.variantId) {
                await tx
                  .update(inventory)
                  .set({
                    quantity: sql`${inventory.quantity} + ${item.quantity}`,
                    updatedAt: new Date(),
                  })
                  .where(eq(inventory.variantId, item.variantId));
              }
            }
            nextInventoryRestored = true;
          }

          const [saved] = await tx
            .update(orders)
            .set({
              status: targetStatus,
              paymentStatus: nextPaymentStatus,
              internalNotes:
                internalNotes !== undefined ? internalNotes : existing.internalNotes,
              inventoryRestored: nextInventoryRestored,
              updatedAt: new Date(),
            })
            .where(eq(orders.id, orderId))
            .returning();

          if (newStatus && newStatus !== existing.status) {
            await tx.insert(orderStatusHistory).values({
              orderId,
              previousStatus: existing.status,
              newStatus: targetStatus,
              note:
                internalNotes ||
                `Status updated from ${existing.status} to ${targetStatus}.`,
              changedByUserId: req.staff!.profile.id,
              changedByName: `${req.staff!.profile.fullName} (${req.staff!.role})`,
            });
          }

          return { existing, saved };
        });

        await recordAuditLog({
          actorUserId: req.staff!.profile.id,
          actorEmail: req.staff!.profile.email,
          actorRole: req.staff!.role,
          action: 'ORDER_UPDATED',
          entityType: 'orders',
          entityId: updatedOrder.saved.orderNumber,
          details: {
            previousStatus: updatedOrder.existing.status,
            newStatus: updatedOrder.saved.status,
            paymentStatus: updatedOrder.saved.paymentStatus,
          },
          ipAddress: getClientIp(req),
        });

        res.json({ order: updatedOrder.saved });
      } catch (error: any) {
        res.status(error?.statusCode || 500).json({
          error: error?.message || 'Failed to update order.',
        });
      }
    }
  );

  // =========================================================================
  // Admin Customers Directory
  // =========================================================================
  app.get('/api/admin/customers', requireAuth, requireStaff, async (_req, res) => {
    const rows = await db
      .select()
      .from(customers)
      .orderBy(desc(customers.updatedAt));
    res.json({ customers: rows });
  });

  // =========================================================================
  // Owner-Only Staff Management & Permissions
  // =========================================================================
  app.get(
    '/api/admin/staff',
    requireAuth,
    requireStaff,
    requireRoles('OWNER'),
    async (_req, res) => {
      const [profileRows, roleRows, permRows] = await Promise.all([
        db.select().from(profiles).orderBy(asc(profiles.id)),
        db.select().from(userRoles),
        db.select().from(staffPermissions),
      ]);

      const roleMap = new Map(roleRows.map((r) => [r.userId, r]));
      const permMap = new Map(permRows.map((p) => [p.userId, p]));

      const staffList = profileRows.map((p) => ({
        ...p,
        role: roleMap.get(p.id)?.role ?? 'STAFF',
        permissions: permMap.get(p.id) ?? null,
      }));

      res.json({ staff: staffList });
    }
  );

  app.post(
    '/api/admin/staff',
    requireAuth,
    requireStaff,
    requireRoles('OWNER'),
    async (req: AuthRequest, res) => {
      try {
        const email = String(req.body?.email || '').trim().toLowerCase();
        const fullName = String(req.body?.fullName || '').trim();
        const role = String(req.body?.role || 'STAFF').toUpperCase();

        if (!email || !fullName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          return res.status(400).json({ error: 'Valid staff email and full name are required.' });
        }
        if (role !== 'ADMIN' && role !== 'STAFF') {
          return res.status(400).json({
            error: 'Staff accounts can only be assigned ADMIN or STAFF role.',
          });
        }

        const permsInput = req.body?.permissions ?? {};

        const created = await db.transaction(async (tx) => {
          const [existing] = await tx
            .select()
            .from(profiles)
            .where(eq(profiles.email, email))
            .limit(1);
          if (existing) {
            throw Object.assign(new Error('A staff account with this email already exists.'), {
              statusCode: 409,
            });
          }

          const [profile] = await tx
            .insert(profiles)
            .values({
              email,
              fullName,
              phone: req.body?.phone ? String(req.body.phone).trim() : null,
              isActive: true,
            })
            .returning();

          await tx.insert(userRoles).values({
            userId: profile.id,
            role: role as 'ADMIN' | 'STAFF',
            assignedByUserId: req.staff!.profile.id,
          });

          const [perms] = await tx
            .insert(staffPermissions)
            .values({
              userId: profile.id,
              canManageProducts:
                role === 'ADMIN' ? true : Boolean(permsInput.canManageProducts),
              canManageInventory:
                role === 'ADMIN' ? true : Boolean(permsInput.canManageInventory),
              canManageCategories:
                role === 'ADMIN' ? true : Boolean(permsInput.canManageCategories),
              canViewOrders: permsInput.canViewOrders !== false,
              canUpdateOrderStatus: permsInput.canUpdateOrderStatus !== false,
              allowedOrderStatuses: Array.isArray(permsInput.allowedOrderStatuses)
                ? permsInput.allowedOrderStatuses
                : ['Confirmed', 'Processing', 'Shipped'],
            })
            .returning();

          return { profile, role, permissions: perms };
        });

        await recordAuditLog({
          actorUserId: req.staff!.profile.id,
          actorEmail: req.staff!.profile.email,
          actorRole: req.staff!.role,
          action: 'STAFF_CREATED',
          entityType: 'profiles',
          entityId: created.profile.id,
          details: { email, role },
          ipAddress: getClientIp(req),
        });

        res.status(201).json(created);
      } catch (error: any) {
        res.status(error?.statusCode || 500).json({
          error: error?.message || 'Failed to create staff account.',
        });
      }
    }
  );

  app.patch(
    '/api/admin/staff/:id',
    requireAuth,
    requireStaff,
    requireRoles('OWNER'),
    async (req: AuthRequest, res) => {
      try {
        const targetId = Number(req.params.id);
        if (targetId === req.staff!.profile.id) {
          return res.status(403).json({
            error: 'Security rule: You cannot change your own role or disable your own account.',
          });
        }

        const [targetRole] = await db
          .select()
          .from(userRoles)
          .where(eq(userRoles.userId, targetId))
          .limit(1);

        if (!targetRole) {
          return res.status(404).json({ error: 'Staff member not found.' });
        }

        if (targetRole.role === 'OWNER') {
          return res.status(403).json({ error: 'Cannot modify an OWNER account.' });
        }

        const newRole = req.body?.role ? String(req.body.role).toUpperCase() : targetRole.role;
        if (newRole !== 'ADMIN' && newRole !== 'STAFF') {
          return res.status(400).json({ error: 'Role must be ADMIN or STAFF.' });
        }

        await db.transaction(async (tx) => {
          if (typeof req.body?.isActive === 'boolean') {
            await tx
              .update(profiles)
              .set({ isActive: req.body.isActive, updatedAt: new Date() })
              .where(eq(profiles.id, targetId));
          }

          await tx
            .update(userRoles)
            .set({ role: newRole as 'ADMIN' | 'STAFF', updatedAt: new Date() })
            .where(eq(userRoles.userId, targetId));

          if (req.body?.permissions) {
            const p = req.body.permissions;
            await tx
              .update(staffPermissions)
              .set({
                canManageProducts: Boolean(p.canManageProducts),
                canManageInventory: Boolean(p.canManageInventory),
                canManageCategories: Boolean(p.canManageCategories),
                canViewOrders: Boolean(p.canViewOrders),
                canUpdateOrderStatus: Boolean(p.canUpdateOrderStatus),
                allowedOrderStatuses: Array.isArray(p.allowedOrderStatuses)
                  ? p.allowedOrderStatuses
                  : ['Confirmed', 'Processing', 'Shipped'],
                updatedAt: new Date(),
              })
              .where(eq(staffPermissions.userId, targetId));
          }
        });

        await recordAuditLog({
          actorUserId: req.staff!.profile.id,
          actorEmail: req.staff!.profile.email,
          actorRole: req.staff!.role,
          action: 'STAFF_UPDATED',
          entityType: 'profiles',
          entityId: targetId,
          details: { newRole, isActive: req.body?.isActive },
          ipAddress: getClientIp(req),
        });

        res.json({ ok: true });
      } catch (error) {
        console.error('Staff update failed:', error);
        res.status(500).json({ error: 'Failed to update staff account.' });
      }
    }
  );

  // =========================================================================
  // Store Settings (OWNER only) & Audit Logs (OWNER / ADMIN)
  // =========================================================================
  app.get('/api/admin/settings', requireAuth, requireStaff, async (_req, res) => {
    const [settings] = await db.select().from(storeSettings).limit(1);
    res.json({ settings });
  });

  app.put(
    '/api/admin/settings',
    requireAuth,
    requireStaff,
    requireRoles('OWNER'),
    async (req: AuthRequest, res) => {
      const [existing] = await db.select().from(storeSettings).limit(1);
      if (!existing) return res.status(404).json({ error: 'Settings not found' });

      const defaultDeliveryCharge = Math.max(
        0,
        Number(req.body?.defaultDeliveryCharge ?? existing.defaultDeliveryCharge)
      );
      const freeDeliveryThreshold = Math.max(
        0,
        Number(req.body?.freeDeliveryThreshold ?? existing.freeDeliveryThreshold)
      );

      const [updated] = await db
        .update(storeSettings)
        .set({
          storeName: String(req.body?.storeName || existing.storeName).trim(),
          tagline: String(req.body?.tagline || existing.tagline).trim(),
          supportEmail: String(req.body?.supportEmail || existing.supportEmail).trim(),
          supportPhone: String(req.body?.supportPhone || existing.supportPhone).trim(),
          currencySymbol: String(req.body?.currencySymbol ?? existing.currencySymbol),
          defaultDeliveryCharge: defaultDeliveryCharge.toFixed(2),
          freeDeliveryThreshold: freeDeliveryThreshold.toFixed(2),
          announcementText: String(
            req.body?.announcementText ?? existing.announcementText
          ).trim(),
          announcementEnabled: Boolean(
            req.body?.announcementEnabled ?? existing.announcementEnabled
          ),
          faviconUrl:
            req.body?.faviconUrl === null || req.body?.faviconUrl === ''
              ? null
              : req.body?.faviconUrl !== undefined
                ? sanitizePublicUrl(String(req.body.faviconUrl)) || existing.faviconUrl
                : existing.faviconUrl,
          updatedAt: new Date(),
        })
        .where(eq(storeSettings.id, existing.id))
        .returning();

      await recordAuditLog({
        actorUserId: req.staff!.profile.id,
        actorEmail: req.staff!.profile.email,
        actorRole: req.staff!.role,
        action: 'STORE_SETTINGS_UPDATED',
        entityType: 'store_settings',
        entityId: updated.id,
        ipAddress: getClientIp(req),
      });

      res.json({ settings: updated });
    }
  );

  app.get(
    '/api/admin/audit-logs',
    requireAuth,
    requireStaff,
    requireRoles('OWNER', 'ADMIN'),
    async (_req, res) => {
      const logs = await db
        .select()
        .from(auditLogs)
        .orderBy(desc(auditLogs.createdAt))
        .limit(100);
      res.json({ logs });
    }
  );

  // =========================================================================
  // Vite Dev Middleware / Production Static Serving
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Vera server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
