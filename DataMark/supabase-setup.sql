-- =============================================
-- DataMark Technologies - Supabase Schema
-- Run this in your Supabase SQL Editor
-- =============================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- =============================================
-- PROFILES TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS profiles (
  id UUID REFERENCES auth.users ON DELETE CASCADE PRIMARY KEY,
  full_name TEXT,
  email TEXT UNIQUE,
  phone TEXT,
  address TEXT,
  city TEXT,
  country TEXT DEFAULT 'Lesotho',
  role TEXT DEFAULT 'customer' CHECK (role IN ('customer','admin')),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own profile" ON profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can insert own profile" ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles FOR UPDATE USING (auth.uid() = id);
CREATE POLICY "Admins can view all profiles" ON profiles FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- Create a customer profile automatically when a user registers.
-- This keeps signup working even when email confirmation is enabled and
-- avoids relying on browser-side profile inserts after auth.signUp().
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email, phone, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'phone', ''),
    'customer'
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    updated_at = NOW();

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================
-- PRODUCTS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('Laptops','Smartphones','Cameras','Accessories','Web Hosting')),
  price DECIMAL(10,2) NOT NULL,
  old_price DECIMAL(10,2),
  stock INTEGER DEFAULT 0,
  emoji TEXT DEFAULT '📦',
  image_url TEXT,
  tag TEXT,
  rating DECIMAL(2,1) DEFAULT 4.0,
  review_count INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE products ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view active products" ON products FOR SELECT USING (is_active = TRUE);
CREATE POLICY "Admins can manage products" ON products FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- =============================================
-- ORDERS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY DEFAULT 'DM-' || LPAD(FLOOR(RANDOM()*90000+10000)::TEXT, 5, '0'),
  user_id UUID REFERENCES profiles(id),
  status TEXT DEFAULT 'Processing' CHECK (status IN ('Processing','Confirmed','Packed','Shipped','Delivered','Cancelled')),
  subtotal DECIMAL(10,2) NOT NULL,
  shipping_cost DECIMAL(10,2) DEFAULT 15.00,
  tax DECIMAL(10,2),
  total DECIMAL(10,2) NOT NULL,
  shipping_name TEXT,
  shipping_email TEXT,
  shipping_phone TEXT,
  shipping_address TEXT,
  shipping_city TEXT,
  shipping_country TEXT DEFAULT 'Lesotho',
  payment_method TEXT DEFAULT 'Credit Card',
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own orders" ON orders FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can create orders" ON orders FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Admins can manage all orders" ON orders FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- =============================================
-- ORDER ITEMS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id TEXT REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id),
  product_name TEXT NOT NULL,
  product_emoji TEXT,
  quantity INTEGER NOT NULL DEFAULT 1,
  unit_price DECIMAL(10,2) NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can view own order items" ON order_items FOR SELECT USING (
  EXISTS (SELECT 1 FROM orders WHERE id = order_items.order_id AND user_id = auth.uid())
);
CREATE POLICY "Admins can manage order items" ON order_items FOR ALL USING (
  EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'admin')
);

-- =============================================
-- WISHLIST TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS wishlist (
  id SERIAL PRIMARY KEY,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, product_id)
);

ALTER TABLE wishlist ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users can manage own wishlist" ON wishlist FOR ALL USING (auth.uid() = user_id);

-- =============================================
-- REVIEWS TABLE
-- =============================================
CREATE TABLE IF NOT EXISTS reviews (
  id SERIAL PRIMARY KEY,
  product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(user_id, product_id)
);

ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can view reviews" ON reviews FOR SELECT USING (TRUE);
CREATE POLICY "Users can write reviews" ON reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can update own reviews" ON reviews FOR UPDATE USING (auth.uid() = user_id);

-- =============================================
-- SEED DEMO PRODUCTS
-- =============================================
-- Add image_url column if upgrading existing database
ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;

INSERT INTO products (name, description, category, price, old_price, stock, emoji, image_url, tag, rating) VALUES
  ('ProBook Laptop 15"', 'Intel Core i7, 16GB RAM, 512GB SSD, Windows 11', 'Laptops', 980.00, 1200.00, 12, '💻', 'images/laptop.jpeg', 'NEW', 5.0),
  ('HP Spectre x360', 'Intel Core i7, 13" Touch, 16GB RAM, 512GB SSD', 'Laptops', 1150.00, 1400.00, 8, '💻', 'images/HP-Spectre-x360-13T-aw0013dx-4-1.jpg', 'NEW', 5.0),
  ('Lenovo ThinkPad', 'Business laptop, 14" FHD, 16GB RAM, 1TB SSD', 'Laptops', 850.00, NULL, 6, '💻', 'images/think pad.jpeg', NULL, 4.5),
  ('Lenovo IdeaPad', '15.6" FHD, Intel i5, 8GB RAM, 512GB SSD', 'Laptops', 620.00, 780.00, 10, '💻', 'images/lenovo.jpeg', NULL, 4.0),
  ('Gaming Laptop Pro', 'RTX 4070, Intel i9, 32GB RAM, 1TB NVMe', 'Laptops', 1850.00, 2200.00, 4, '💻', 'images/laptop 2.jpeg', 'HOT', 5.0),
  ('Laptop Collection Bundle', '2x Laptops + accessories bundle for business', 'Laptops', 1600.00, 1900.00, 3, '💻', 'images/laptop collection.jpeg', 'DEAL', 4.5),
  ('Samsung Galaxy S24', '6.2" AMOLED, 50MP, 256GB, 5G', 'Smartphones', 850.00, NULL, 12, '📱', 'images/smart phone.jpeg', 'NEW', 5.0),
  ('Smartphone Pro Max', '6.7" Display, 108MP camera, 5000mAh battery', 'Smartphones', 720.00, 900.00, 7, '📱', 'images/smmart phone.jpeg', NULL, 4.5),
  ('Budget Phone 4G', '6.5" IPS, 48MP, 4GB RAM, 128GB', 'Smartphones', 350.00, NULL, 15, '📱', 'images/phone.jpeg', NULL, 4.0),
  ('Phone 3 Edition', '6.1" OLED, 64MP triple camera, 4500mAh', 'Smartphones', 480.00, 580.00, 9, '📱', 'images/phone 3.jpeg', NULL, 4.0),
  ('Budget Phone 7', '6.3" display, 32MP, 4GB RAM, Android 14', 'Smartphones', 290.00, NULL, 20, '📱', 'images/phone7.jpeg', NULL, 3.5),
  ('Smart Watch Series 9', 'Health tracking, GPS, ECG, 18hr battery', 'Smartphones', 399.00, NULL, 10, '⌚', 'images/smart watch 3.jpeg', 'NEW', 5.0),
  ('Studio Headphones X', 'Active Noise Cancelling, 40hr battery, Bluetooth 5.3', 'Accessories', 280.00, NULL, 25, '🎧', 'images/headphones.jpeg', NULL, 5.0),
  ('JBL Wireless Headphones', 'Deep bass, 30hr battery, foldable design', 'Accessories', 195.00, 250.00, 18, '🎧', 'images/jblheadphones.jpeg', 'POPULAR', 4.5),
  ('Laptop Speakers Pro', 'Portable stereo, Bluetooth 5.0, 10hr battery', 'Accessories', 89.00, NULL, 30, '🔊', 'images/laptop speakers.jpeg', NULL, 4.0),
  ('Desktop Speakers 2.1', '60W subwoofer system, RGB lighting, USB power', 'Accessories', 125.00, 160.00, 12, '🔊', 'images/laptop speakers2.jpeg', NULL, 4.0),
  ('Accessories Collection', 'Cable management, hub, stand bundle', 'Accessories', 145.00, 180.00, 20, '🎒', 'images/accesories collection.jpeg', NULL, 4.0),
  ('Mirrorless Camera A7', '24MP Full-Frame, 4K video, Wi-Fi, Weather-sealed', 'Cameras', 1200.00, 1400.00, 3, '📷', 'images/camera.jpeg', NULL, 4.0),
  ('DSLR Camera Pro', '30MP APS-C sensor, 4K, 10fps burst, dual card slots', 'Cameras', 950.00, 1100.00, 5, '📷', 'images/cam.jpeg', NULL, 4.5),
  ('Camera Model A', '20MP mirrorless, 4K video, 5-axis stabilization', 'Cameras', 780.00, NULL, 7, '📷', 'images/camaa.jpeg', NULL, 4.0),
  ('Camera Model B', '24MP, 30fps video, touchscreen, Wi-Fi NFC', 'Cameras', 699.00, 850.00, 6, '📷', 'images/camaaa.jpeg', 'HOT', 4.5),
  ('Camera M Edition', '18MP compact, optical zoom 10x, 4K video', 'Cameras', 520.00, NULL, 8, '📷', 'images/cameram.jpeg', NULL, 4.0),
  ('Camera Bundle', '24MP + 2 lenses + bag, professional starter kit', 'Cameras', 1500.00, 1800.00, 3, '📷', 'images/camera collection background.jpeg', 'DEAL', 5.0),
  ('Action Camera 4K', 'Waterproof 30m, 4K 60fps, Wi-Fi, Voice control', 'Cameras', 320.00, 399.00, 11, '📹', 'images/camera2.jpeg', NULL, 4.0),
  ('Pocket Camera', '16MP, 8x zoom, compact travel camera', 'Cameras', 280.00, NULL, 14, '📷', 'images/camm.jpeg', NULL, 3.5),
  ('Web Hosting Business', '100GB SSD, Unlimited bandwidth, Free SSL, 5 sites', 'Web Hosting', 29.99, NULL, 999, '🌐', 'images/web hosting.jpeg', 'POPULAR', 5.0),
  ('Web Hosting Starter', '10GB SSD, 5 email accounts, Free SSL, 1 site', 'Web Hosting', 9.99, NULL, 999, '🌐', 'images/web hosting.jpeg', NULL, 4.0)
ON CONFLICT DO NOTHING;

-- =============================================
-- USEFUL VIEWS
-- =============================================

-- Order summary view
CREATE OR REPLACE VIEW order_summary AS
SELECT
  o.id,
  o.status,
  o.total,
  o.created_at,
  p.full_name AS customer_name,
  p.email AS customer_email,
  COUNT(oi.id) AS item_count
FROM orders o
LEFT JOIN profiles p ON o.user_id = p.id
LEFT JOIN order_items oi ON o.id = oi.order_id
GROUP BY o.id, p.full_name, p.email;

-- Product sales view
CREATE OR REPLACE VIEW product_sales AS
SELECT
  p.id,
  p.name,
  p.category,
  p.price,
  p.stock,
  COALESCE(SUM(oi.quantity), 0) AS total_sold,
  COALESCE(SUM(oi.total_price), 0) AS total_revenue
FROM products p
LEFT JOIN order_items oi ON p.id = oi.product_id
GROUP BY p.id;

-- =============================================
-- FUNCTIONS
-- =============================================

-- Auto-update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON products FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles FOR EACH ROW EXECUTE FUNCTION update_updated_at();
