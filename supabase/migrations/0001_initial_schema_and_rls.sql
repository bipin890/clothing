-- ATELIER VERA Clothing E-Commerce — Production PostgreSQL + Supabase RLS Migration
-- Use this migration if deploying to a standalone Supabase PostgreSQL project.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Enums
DO $$ BEGIN
  CREATE TYPE staff_role AS ENUM ('OWNER', 'ADMIN', 'STAFF');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE order_status AS ENUM ('New', 'Confirmed', 'Processing', 'Shipped', 'Delivered', 'Cancelled', 'Returned');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE payment_status AS ENUM ('UNPAID', 'COLLECTED', 'REFUNDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Tables
CREATE TABLE IF NOT EXISTS profiles (
  id SERIAL PRIMARY KEY,
  uid TEXT UNIQUE,
  email TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  phone TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_roles (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  role staff_role NOT NULL DEFAULT 'STAFF',
  assigned_by_user_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS staff_permissions (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL UNIQUE REFERENCES profiles(id) ON DELETE CASCADE,
  can_manage_products BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_inventory BOOLEAN NOT NULL DEFAULT FALSE,
  can_manage_categories BOOLEAN NOT NULL DEFAULT FALSE,
  can_view_orders BOOLEAN NOT NULL DEFAULT TRUE,
  can_update_order_status BOOLEAN NOT NULL DEFAULT TRUE,
  allowed_order_statuses JSONB NOT NULL DEFAULT '["Confirmed","Processing","Shipped"]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  department TEXT NOT NULL DEFAULT 'Unisex',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL,
  fabric_care TEXT NOT NULL DEFAULT 'Dry clean or gentle cold wash. Lay flat to dry.',
  category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
  department TEXT NOT NULL DEFAULT 'Women',
  sku TEXT NOT NULL UNIQUE,
  regular_price NUMERIC(12,2) NOT NULL CHECK (regular_price >= 0),
  discounted_price NUMERIC(12,2) CHECK (discounted_price IS NULL OR discounted_price >= 0),
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  popularity_score INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_images (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  image_url TEXT NOT NULL,
  alt_text TEXT NOT NULL DEFAULT 'Product image',
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_variants (
  id SERIAL PRIMARY KEY,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size TEXT NOT NULL,
  color_name TEXT NOT NULL,
  color_hex TEXT NOT NULL DEFAULT '#18181B',
  variant_sku TEXT NOT NULL UNIQUE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (product_id, size, color_name)
);

CREATE TABLE IF NOT EXISTS inventory (
  id SERIAL PRIMARY KEY,
  variant_id INTEGER NOT NULL UNIQUE REFERENCES product_variants(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  low_stock_threshold INTEGER NOT NULL DEFAULT 5,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customers (
  id SERIAL PRIMARY KEY,
  full_name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  email TEXT,
  province TEXT NOT NULL,
  district TEXT NOT NULL,
  municipality TEXT NOT NULL,
  ward_number TEXT NOT NULL,
  full_address TEXT NOT NULL,
  total_orders INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  tracking_token TEXT NOT NULL UNIQUE,
  customer_id INTEGER NOT NULL REFERENCES customers(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  province TEXT NOT NULL,
  district TEXT NOT NULL,
  municipality TEXT NOT NULL,
  ward_number TEXT NOT NULL,
  full_address TEXT NOT NULL,
  order_notes TEXT,
  payment_method TEXT NOT NULL DEFAULT 'Cash on Delivery',
  payment_status payment_status NOT NULL DEFAULT 'UNPAID',
  status order_status NOT NULL DEFAULT 'New',
  subtotal NUMERIC(12,2) NOT NULL,
  delivery_charge NUMERIC(12,2) NOT NULL,
  grand_total NUMERIC(12,2) NOT NULL,
  internal_notes TEXT,
  assigned_staff_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  inventory_restored BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  variant_id INTEGER REFERENCES product_variants(id) ON DELETE SET NULL,
  product_name_snapshot TEXT NOT NULL,
  sku_snapshot TEXT NOT NULL,
  size_snapshot TEXT NOT NULL,
  color_snapshot TEXT NOT NULL,
  image_url_snapshot TEXT,
  unit_price_snapshot NUMERIC(12,2) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  line_total NUMERIC(12,2) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_status_history (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  previous_status TEXT,
  new_status TEXT NOT NULL,
  note TEXT,
  changed_by_user_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  changed_by_name TEXT NOT NULL DEFAULT 'System',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS store_settings (
  id SERIAL PRIMARY KEY,
  store_name TEXT NOT NULL DEFAULT 'ATELIER VERA',
  tagline TEXT NOT NULL DEFAULT 'Architectural Essentials & Tailored Silhouettes',
  support_email TEXT NOT NULL DEFAULT 'concierge@ateliervera.com',
  support_phone TEXT NOT NULL DEFAULT '+977 1 555 0192',
  currency_symbol TEXT NOT NULL DEFAULT 'NPR ',
  default_delivery_charge NUMERIC(12,2) NOT NULL DEFAULT 150.00,
  free_delivery_threshold NUMERIC(12,2) NOT NULL DEFAULT 8000.00,
  announcement_text TEXT NOT NULL DEFAULT 'Complimentary nationwide delivery on orders over NPR 8,000',
  announcement_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  favicon_url TEXT,
  owner_bootstrapped BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id SERIAL PRIMARY KEY,
  actor_user_id INTEGER REFERENCES profiles(id) ON DELETE SET NULL,
  actor_email TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (Supabase Production Hardening)
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE staff_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_images ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

-- Public Storefront Read Policies
CREATE POLICY "Public can view active categories" ON categories
  FOR SELECT USING (is_active = TRUE);

CREATE POLICY "Public can view published products" ON products
  FOR SELECT USING (is_published = TRUE);

CREATE POLICY "Public can view images of published products" ON product_images
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM products p WHERE p.id = product_images.product_id AND p.is_published = TRUE)
  );

CREATE POLICY "Public can view active variants of published products" ON product_variants
  FOR SELECT USING (
    is_active = TRUE AND EXISTS (SELECT 1 FROM products p WHERE p.id = product_variants.product_id AND p.is_published = TRUE)
  );

CREATE POLICY "Public can view inventory counts" ON inventory
  FOR SELECT USING (TRUE);

CREATE POLICY "Public can view store settings" ON store_settings
  FOR SELECT USING (TRUE);

-- Role helper function for Supabase Auth JWTs (when using Supabase directly)
CREATE OR REPLACE FUNCTION public.current_staff_role()
RETURNS TEXT LANGUAGE SQL STABLE SECURITY DEFINER AS $$
  SELECT ur.role::text
  FROM profiles p
  JOIN user_roles ur ON ur.user_id = p.id
  WHERE p.uid = auth.uid()::text AND p.is_active = TRUE
  LIMIT 1;
$$;

-- Prevent self-role escalation & protect admin tables
CREATE POLICY "Owners and Admins manage products" ON products
  FOR ALL USING (public.current_staff_role() IN ('OWNER', 'ADMIN'));

CREATE POLICY "Owners manage staff roles" ON user_roles
  FOR ALL USING (public.current_staff_role() = 'OWNER')
  WITH CHECK (public.current_staff_role() = 'OWNER' AND user_id <> (SELECT id FROM profiles WHERE uid = auth.uid()::text));

CREATE POLICY "Staff read orders" ON orders
  FOR SELECT USING (public.current_staff_role() IN ('OWNER', 'ADMIN', 'STAFF'));

CREATE POLICY "Staff read audit logs" ON audit_logs
  FOR SELECT USING (public.current_staff_role() IN ('OWNER', 'ADMIN'));

-- Supabase Storage Bucket Policy (for 'product-images' bucket)
-- INSERT INTO storage.buckets (id, name, public) VALUES ('product-images', 'product-images', true) ON CONFLICT DO NOTHING;
-- CREATE POLICY "Public read product images" ON storage.objects FOR SELECT USING (bucket_id = 'product-images');
-- CREATE POLICY "Staff upload product images" ON storage.objects FOR INSERT WITH CHECK (bucket_id = 'product-images' AND public.current_staff_role() IN ('OWNER', 'ADMIN'));
