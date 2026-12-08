import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const staffRoleEnum = pgEnum('staff_role', ['OWNER', 'ADMIN', 'STAFF']);

export const orderStatusEnum = pgEnum('order_status', [
  'New',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
  'Returned',
]);

export const paymentStatusEnum = pgEnum('payment_status', ['UNPAID', 'COLLECTED', 'REFUNDED']);

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').unique(),
    email: text('email').notNull().unique(),
    fullName: text('full_name').notNull(),
    phone: text('phone'),
    isActive: boolean('is_active').notNull().default(true),
    lastLoginAt: timestamp('last_login_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [index('idx_profiles_email').on(table.email)]
);

export const userRoles = pgTable(
  'user_roles',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .unique()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    role: staffRoleEnum('role').notNull().default('STAFF'),
    assignedByUserId: integer('assigned_by_user_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [index('idx_user_roles_role').on(table.role)]
);

export const staffPermissions = pgTable('staff_permissions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .unique()
    .references(() => profiles.id, { onDelete: 'cascade' }),
  canManageProducts: boolean('can_manage_products').notNull().default(false),
  canManageInventory: boolean('can_manage_inventory').notNull().default(false),
  canManageCategories: boolean('can_manage_categories').notNull().default(false),
  canViewOrders: boolean('can_view_orders').notNull().default(true),
  canUpdateOrderStatus: boolean('can_update_order_status').notNull().default(true),
  allowedOrderStatuses: jsonb('allowed_order_statuses')
    .$type<string[]>()
    .notNull()
    .default(['Confirmed', 'Processing', 'Shipped']),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull().default(''),
    imageUrl: text('image_url'),
    department: text('department').notNull().default('Unisex'), // Men, Women, Kids, Unisex
    sortOrder: integer('sort_order').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [index('idx_categories_slug').on(table.slug)]
);

export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull(),
    fabricCare: text('fabric_care').notNull().default('Dry clean or gentle cold wash. Lay flat to dry.'),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    department: text('department').notNull().default('Women'), // Men, Women, Kids, Unisex
    sku: text('sku').notNull().unique(),
    regularPrice: numeric('regular_price', { precision: 12, scale: 2 }).notNull(),
    discountedPrice: numeric('discounted_price', { precision: 12, scale: 2 }),
    isFeatured: boolean('is_featured').notNull().default(false),
    isNewArrival: boolean('is_new_arrival').notNull().default(false),
    isBestSeller: boolean('is_best_seller').notNull().default(false),
    isPublished: boolean('is_published').notNull().default(true),
    popularityScore: integer('popularity_score').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_products_category').on(table.categoryId),
    index('idx_products_published').on(table.isPublished),
    index('idx_products_department').on(table.department),
  ]
);

export const productImages = pgTable(
  'product_images',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    imageUrl: text('image_url').notNull(),
    altText: text('alt_text').notNull().default('Product image'),
    sortOrder: integer('sort_order').notNull().default(0),
    isPrimary: boolean('is_primary').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('idx_product_images_product').on(table.productId)]
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    size: text('size').notNull(), // XS, S, M, L, XL, XXL
    colorName: text('color_name').notNull(),
    colorHex: text('color_hex').notNull().default('#18181B'),
    variantSku: text('variant_sku').notNull().unique(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_variants_product').on(table.productId),
    uniqueIndex('idx_variants_unique_combo').on(table.productId, table.size, table.colorName),
  ]
);

export const inventory = pgTable(
  'inventory',
  {
    id: serial('id').primaryKey(),
    variantId: integer('variant_id')
      .notNull()
      .unique()
      .references(() => productVariants.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(0),
    lowStockThreshold: integer('low_stock_threshold').notNull().default(5),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [index('idx_inventory_quantity').on(table.quantity)]
);

export const customers = pgTable(
  'customers',
  {
    id: serial('id').primaryKey(),
    fullName: text('full_name').notNull(),
    phone: text('phone').notNull().unique(),
    email: text('email'),
    province: text('province').notNull(),
    district: text('district').notNull(),
    municipality: text('municipality').notNull(),
    wardNumber: text('ward_number').notNull(),
    fullAddress: text('full_address').notNull(),
    totalOrders: integer('total_orders').notNull().default(0),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [index('idx_customers_phone').on(table.phone)]
);

export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    trackingToken: text('tracking_token').notNull().unique(),
    customerId: integer('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    customerName: text('customer_name').notNull(),
    phone: text('phone').notNull(),
    email: text('email'),
    province: text('province').notNull(),
    district: text('district').notNull(),
    municipality: text('municipality').notNull(),
    wardNumber: text('ward_number').notNull(),
    fullAddress: text('full_address').notNull(),
    orderNotes: text('order_notes'),
    paymentMethod: text('payment_method').notNull().default('Cash on Delivery'),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default('UNPAID'),
    status: orderStatusEnum('status').notNull().default('New'),
    subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull(),
    deliveryCharge: numeric('delivery_charge', { precision: 12, scale: 2 }).notNull(),
    grandTotal: numeric('grand_total', { precision: 12, scale: 2 }).notNull(),
    internalNotes: text('internal_notes'),
    assignedStaffId: integer('assigned_staff_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    inventoryRestored: boolean('inventory_restored').notNull().default(false),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [
    index('idx_orders_number').on(table.orderNumber),
    index('idx_orders_phone').on(table.phone),
    index('idx_orders_status').on(table.status),
    index('idx_orders_created_at').on(table.createdAt),
  ]
);

export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id').references(() => products.id, { onDelete: 'set null' }),
    variantId: integer('variant_id').references(() => productVariants.id, {
      onDelete: 'set null',
    }),
    productNameSnapshot: text('product_name_snapshot').notNull(),
    skuSnapshot: text('sku_snapshot').notNull(),
    sizeSnapshot: text('size_snapshot').notNull(),
    colorSnapshot: text('color_snapshot').notNull(),
    imageUrlSnapshot: text('image_url_snapshot'),
    unitPriceSnapshot: numeric('unit_price_snapshot', { precision: 12, scale: 2 }).notNull(),
    quantity: integer('quantity').notNull(),
    lineTotal: numeric('line_total', { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('idx_order_items_order').on(table.orderId)]
);

export const orderStatusHistory = pgTable(
  'order_status_history',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    previousStatus: text('previous_status'),
    newStatus: text('new_status').notNull(),
    note: text('note'),
    changedByUserId: integer('changed_by_user_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    changedByName: text('changed_by_name').notNull().default('System'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('idx_order_history_order').on(table.orderId)]
);

export const storeSettings = pgTable('store_settings', {
  id: serial('id').primaryKey(),
  storeName: text('store_name').notNull().default('ATELIER VERA'),
  tagline: text('tagline').notNull().default('Architectural Essentials & Tailored Silhouettes'),
  supportEmail: text('support_email').notNull().default('concierge@ateliervera.com'),
  supportPhone: text('support_phone').notNull().default('+977 1 555 0192'),
  currencySymbol: text('currency_symbol').notNull().default('NPR '),
  defaultDeliveryCharge: numeric('default_delivery_charge', { precision: 12, scale: 2 })
    .notNull()
    .default('150.00'),
  freeDeliveryThreshold: numeric('free_delivery_threshold', { precision: 12, scale: 2 })
    .notNull()
    .default('8000.00'),
  announcementText: text('announcement_text')
    .notNull()
    .default('Complimentary nationwide delivery on orders over NPR 8,000 · Cash on Delivery available'),
  announcementEnabled: boolean('announcement_enabled').notNull().default(true),
  faviconUrl: text('favicon_url'),
  ownerBootstrapped: boolean('owner_bootstrapped').notNull().default(false),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: serial('id').primaryKey(),
    actorUserId: integer('actor_user_id').references(() => profiles.id, {
      onDelete: 'set null',
    }),
    actorEmail: text('actor_email').notNull(),
    actorRole: text('actor_role').notNull(),
    action: text('action').notNull(),
    entityType: text('entity_type').notNull(),
    entityId: text('entity_id'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [index('idx_audit_logs_created').on(table.createdAt)]
);

export const newsletterSubscribers = pgTable('newsletter_subscribers', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

export const contactMessages = pgTable('contact_messages', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Relations
export const profilesRelations = relations(profiles, ({ one }) => ({
  userRole: one(userRoles, { fields: [profiles.id], references: [userRoles.userId] }),
  permissions: one(staffPermissions, {
    fields: [profiles.id],
    references: [staffPermissions.userId],
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  images: many(productImages),
  variants: many(productVariants),
}));

export const productImagesRelations = relations(productImages, ({ one }) => ({
  product: one(products, { fields: [productImages.productId], references: [products.id] }),
}));

export const productVariantsRelations = relations(productVariants, ({ one }) => ({
  product: one(products, { fields: [productVariants.productId], references: [products.id] }),
  inventory: one(inventory, { fields: [productVariants.id], references: [inventory.variantId] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  items: many(orderItems),
  history: many(orderStatusHistory),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));

export const orderStatusHistoryRelations = relations(orderStatusHistory, ({ one }) => ({
  order: one(orders, { fields: [orderStatusHistory.orderId], references: [orders.id] }),
}));
