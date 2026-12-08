import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  inventory,
  productImages,
  productVariants,
  products,
  storeSettings,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;
let hasSeeded = false;

export async function ensureCatalogSeeded(): Promise<void> {
  if (hasSeeded) return;
  if (seedPromise) return seedPromise;

  seedPromise = (async () => {
    try {
      const [{ value: settingsCount }] = await db
        .select({ value: count() })
        .from(storeSettings);

      if (Number(settingsCount) === 0) {
        await db.insert(storeSettings).values({
          storeName: 'ATELIER VERA',
          tagline: 'Heavyweight Streetwear & Daily Silhouettes',
          supportEmail: 'concierge@ateliervera.com',
          supportPhone: '+977 1 555 0192',
          currencySymbol: 'NPR ',
          defaultDeliveryCharge: '120.00',
          freeDeliveryThreshold: '4500.00',
          announcementText:
            'Drop 04 Live · Free Cash on Delivery over NPR 4,500 · Pay at your door',
          announcementEnabled: true,
          ownerBootstrapped: false,
        });
      }

      const [{ value: categoryCount }] = await db
        .select({ value: count() })
        .from(categories);

      if (Number(categoryCount) > 0) {
        hasSeeded = true;
        return;
      }

      const insertedCategories = await db
        .insert(categories)
        .values([
          {
            name: 'Hoodies & Fleece',
            slug: 'hoodies-fleece',
            description: '480gsm heavyweight boxy zip hoodies and acid-washed crewnecks.',
            imageUrl: '/src/assets/images/youth_hoodie_product_1796739027619.jpg',
            department: 'Unisex',
            sortOrder: 1,
            isActive: true,
          },
          {
            name: 'Cargos & Carpenter Pants',
            slug: 'cargos-carpenter-pants',
            description: 'Wide-leg parachute cargos and double-knee utility trousers.',
            imageUrl: '/src/assets/images/youth_cargo_product_1796739027053.jpg',
            department: 'Men',
            sortOrder: 2,
            isActive: true,
          },
          {
            name: 'Utility Jackets',
            slug: 'utility-jackets',
            description: 'Cropped canvas work jackets and boxy zip overshirts.',
            imageUrl: '/src/assets/images/youth_women_street_1796739025571.jpg',
            department: 'Women',
            sortOrder: 3,
            isActive: true,
          },
          {
            name: 'Heavyweight Tees',
            slug: 'heavyweight-tees',
            description: '280gsm drop-shoulder boxy cotton tees for daily rotation.',
            imageUrl: '/src/assets/images/youth_tee_product_1796739027481.jpg',
            department: 'Unisex',
            sortOrder: 4,
            isActive: true,
          },
          {
            name: 'Teens & Juniors',
            slug: 'teens-juniors',
            description: 'Relaxed cotton waffle sets and everyday street fits for younger teens.',
            imageUrl: '/src/assets/images/category_kids_essentials_1796738267313.jpg',
            department: 'Kids',
            sortOrder: 5,
            isActive: true,
          },
          {
            name: 'Washed Denim',
            slug: 'washed-denim',
            description: 'Baggy vintage-wash straight and wide-leg jeans.',
            imageUrl: '/src/assets/images/youth_women_street_1796739025571.jpg',
            department: 'Women',
            sortOrder: 6,
            isActive: true,
          },
        ])
        .returning();

      const catMap = new Map<string, number>();
      for (const c of insertedCategories) {
        catMap.set(c.slug, c.id);
      }

      const seedProducts = [
        {
          name: '480gsm Boxy Washed Zip Hoodie',
          slug: 'boxy-washed-zip-hoodie',
          description:
            'Cut with a cropped torso and dropped shoulders from 480gsm French terry cotton. Enzyme pigment-washed for a lived-in charcoal patina with a heavy two-way metal zipper.',
          fabricCare: '100% Combed Heavyweight Cotton (480gsm). Cold wash inside out.',
          categorySlug: 'hoodies-fleece',
          department: 'Unisex',
          sku: 'AV-HD-101',
          regularPrice: '4600.00',
          discountedPrice: '3950.00',
          isFeatured: true,
          isNewArrival: true,
          isBestSeller: true,
          popularityScore: 99,
          images: [
            {
              url: '/src/assets/images/youth_hoodie_product_1796739027619.jpg',
              alt: '480gsm Boxy Washed Zip Hoodie in Washed Charcoal',
              isPrimary: true,
            },
            {
              url: '/src/assets/images/youth_hero_streetwear_1796739025764.jpg',
              alt: '480gsm Boxy Washed Zip Hoodie street editorial look',
              isPrimary: false,
            },
          ],
          sizes: ['XS', 'S', 'M', 'L', 'XL'],
          colors: [
            { name: 'Washed Charcoal', hex: '#3B3B3F' },
            { name: 'Acid Black', hex: '#141416' },
          ],
          stockPerVariant: 12,
        },
        {
          name: 'Articulated Parachute Cargo Pants',
          slug: 'articulated-parachute-cargo-pants',
          description:
            'Wide-leg nylon-cotton ripstop cargos featuring articulated knee pleats, expandable bellows side pockets, and toggle bungee hems to switch between stacked and straight fits.',
          fabricCare: '70% Cotton / 30% Ripstop Nylon. Cold machine wash, line dry.',
          categorySlug: 'cargos-carpenter-pants',
          department: 'Men',
          sku: 'AV-CG-204',
          regularPrice: '4200.00',
          discountedPrice: null,
          isFeatured: true,
          isNewArrival: true,
          isBestSeller: true,
          popularityScore: 96,
          images: [
            {
              url: '/src/assets/images/youth_cargo_product_1796739027053.jpg',
              alt: 'Articulated Parachute Cargo Pants in Olive Drab',
              isPrimary: true,
            },
          ],
          sizes: ['S', 'M', 'L', 'XL'],
          colors: [
            { name: 'Olive Drab', hex: '#4B5338' },
            { name: 'Washed Charcoal', hex: '#36373A' },
          ],
          stockPerVariant: 9,
        },
        {
          name: 'Cropped Canvas Utility Jacket',
          slug: 'cropped-canvas-utility-jacket',
          description:
            'Boxy cropped workwear jacket in stonewashed 12oz cotton canvas. Finished with dual chest flap pockets, raw-edge hem detailing, and relaxed sleeve volume for easy layering.',
          fabricCare: '100% 12oz Cotton Duck Canvas. Gentle cold wash.',
          categorySlug: 'utility-jackets',
          department: 'Women',
          sku: 'AV-UJ-302',
          regularPrice: '5400.00',
          discountedPrice: '4750.00',
          isFeatured: true,
          isNewArrival: true,
          isBestSeller: true,
          popularityScore: 95,
          images: [
            {
              url: '/src/assets/images/youth_women_street_1796739025571.jpg',
              alt: 'Cropped Canvas Utility Jacket in Slate Wash',
              isPrimary: true,
            },
          ],
          sizes: ['XS', 'S', 'M', 'L'],
          colors: [
            { name: 'Slate Denim', hex: '#5D6670' },
            { name: 'Olive Drab', hex: '#586246' },
          ],
          stockPerVariant: 7,
        },
        {
          name: 'Acid-Wash Oversized Crewneck',
          slug: 'acid-wash-oversized-crewneck',
          description:
            'Boxy drop-shoulder sweatshirt crafted in 440gsm brushed fleece with thick rib-knit collar and raw-cut bottom hem. Styled to pair effortlessly with carpenter denim or cargos.',
          fabricCare: '100% Cotton Fleece (440gsm). Wash cold separately.',
          categorySlug: 'hoodies-fleece',
          department: 'Men',
          sku: 'AV-CR-401',
          regularPrice: '3450.00',
          discountedPrice: null,
          isFeatured: true,
          isNewArrival: true,
          isBestSeller: false,
          popularityScore: 91,
          images: [
            {
              url: '/src/assets/images/youth_men_street_1796739026664.jpg',
              alt: 'Acid-Wash Oversized Crewneck in Acid Black',
              isPrimary: true,
            },
          ],
          sizes: ['S', 'M', 'L', 'XL', 'XXL'],
          colors: [
            { name: 'Acid Black', hex: '#1E1E21' },
            { name: 'Washed Charcoal', hex: '#4A4B50' },
          ],
          stockPerVariant: 10,
        },
        {
          name: '280gsm Drop-Shoulder Boxy Tee',
          slug: 'drop-shoulder-boxy-tee',
          description:
            'Our signature everyday heavyweight tee knitted from dense 280gsm open-end organic cotton jersey. Features a high-mock 1-inch ribbed neckline that never loses shape.',
          fabricCare: '100% Heavyweight Organic Cotton (280gsm). Machine wash cold.',
          categorySlug: 'heavyweight-tees',
          department: 'Unisex',
          sku: 'AV-TE-501',
          regularPrice: '1850.00',
          discountedPrice: '1550.00',
          isFeatured: true,
          isNewArrival: false,
          isBestSeller: true,
          popularityScore: 97,
          images: [
            {
              url: '/src/assets/images/youth_tee_product_1796739027481.jpg',
              alt: '280gsm Drop-Shoulder Boxy Tee in Chalk White',
              isPrimary: true,
            },
          ],
          sizes: ['XS', 'S', 'M', 'L', 'XL'],
          colors: [
            { name: 'Chalk White', hex: '#F3F2EE' },
            { name: 'Acid Black', hex: '#18181B' },
          ],
          stockPerVariant: 14,
        },
        {
          name: 'Junior Waffle-Knit Street Set',
          slug: 'junior-waffle-knit-street-set',
          description:
            'Two-piece relaxed waffle-knit crewneck and drawstring joggers built for teens and younger skaters. Soft breathable organic cotton with reinforced knees and cuffs.',
          fabricCare: '100% Organic Combed Cotton. Machine wash cold.',
          categorySlug: 'teens-juniors',
          department: 'Kids',
          sku: 'AV-TN-602',
          regularPrice: '2950.00',
          discountedPrice: null,
          isFeatured: false,
          isNewArrival: true,
          isBestSeller: false,
          popularityScore: 84,
          images: [
            {
              url: '/src/assets/images/category_kids_essentials_1796738267313.jpg',
              alt: 'Junior Waffle-Knit Street Set',
              isPrimary: true,
            },
          ],
          sizes: ['XS', 'S', 'M', 'L'],
          colors: [
            { name: 'Oatmeal', hex: '#DCD5C8' },
            { name: 'Olive Drab', hex: '#7D8D79' },
          ],
          stockPerVariant: 4,
        },
      ];

      for (const item of seedProducts) {
        const categoryId = catMap.get(item.categorySlug) ?? insertedCategories[0].id;
        const [prod] = await db
          .insert(products)
          .values({
            name: item.name,
            slug: item.slug,
            description: item.description,
            fabricCare: item.fabricCare,
            categoryId,
            department: item.department,
            sku: item.sku,
            regularPrice: item.regularPrice,
            discountedPrice: item.discountedPrice,
            isFeatured: item.isFeatured,
            isNewArrival: item.isNewArrival,
            isBestSeller: item.isBestSeller,
            isPublished: true,
            popularityScore: item.popularityScore,
          })
          .returning();

        for (let i = 0; i < item.images.length; i++) {
          await db.insert(productImages).values({
            productId: prod.id,
            imageUrl: item.images[i].url,
            altText: item.images[i].alt,
            sortOrder: i,
            isPrimary: item.images[i].isPrimary,
          });
        }

        for (const size of item.sizes) {
          for (const color of item.colors) {
            const colorCode =
              color.name.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase();
            const variantSku = `${item.sku}-${size}-${colorCode}`;
            const [variant] = await db
              .insert(productVariants)
              .values({
                productId: prod.id,
                size,
                colorName: color.name,
                colorHex: color.hex,
                variantSku,
                isActive: true,
              })
              .returning();

            await db.insert(inventory).values({
              variantId: variant.id,
              quantity: item.stockPerVariant,
              lowStockThreshold: 5,
            });
          }
        }
      }

      hasSeeded = true;
    } catch (error) {
      console.error('Error seeding initial catalog:', error);
      throw new Error('Failed to initialize storefront catalog', { cause: error });
    } finally {
      seedPromise = null;
    }
  })();

  return seedPromise;
}
