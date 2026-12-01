-- ============================================================
-- BizPOS Database Schema
-- Run this in your Supabase project: SQL Editor → New query
-- ============================================================

-- Businesses
CREATE TABLE IF NOT EXISTS public.businesses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  owner_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Products
CREATE TABLE IF NOT EXISTS public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  category TEXT,
  image_url TEXT,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Orders
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
  cashier_id UUID NOT NULL REFERENCES auth.users(id),
  subtotal DECIMAL(10,2) NOT NULL,
  discount DECIMAL(10,2) DEFAULT 0,
  total DECIMAL(10,2) NOT NULL,
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'card', 'qr', 'other')),
  amount_paid DECIMAL(10,2),
  change_amount DECIMAL(10,2) DEFAULT 0,
  status TEXT DEFAULT 'completed' CHECK (status IN ('completed', 'voided', 'pending')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Order Items (denormalized product_name for history integrity)
CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES public.products(id),
  product_name TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price DECIMAL(10,2) NOT NULL,
  total_price DECIMAL(10,2) NOT NULL,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- Row Level Security (multi-tenant isolation)
-- ============================================================

ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Businesses: owner only
DROP POLICY IF EXISTS "owner_select" ON public.businesses;
DROP POLICY IF EXISTS "owner_insert" ON public.businesses;
DROP POLICY IF EXISTS "owner_update" ON public.businesses;
DROP POLICY IF EXISTS "owner_delete" ON public.businesses;
CREATE POLICY "owner_select" ON public.businesses FOR SELECT USING (owner_id = auth.uid());
CREATE POLICY "owner_insert" ON public.businesses FOR INSERT WITH CHECK (owner_id = auth.uid());
CREATE POLICY "owner_update" ON public.businesses FOR UPDATE USING (owner_id = auth.uid());
CREATE POLICY "owner_delete" ON public.businesses FOR DELETE USING (owner_id = auth.uid());

-- Products: business owner only
DROP POLICY IF EXISTS "biz_owner_all" ON public.products;
CREATE POLICY "biz_owner_all" ON public.products FOR ALL USING (
  business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
);

-- Orders: business owner only
DROP POLICY IF EXISTS "biz_owner_all" ON public.orders;
CREATE POLICY "biz_owner_all" ON public.orders FOR ALL USING (
  business_id IN (SELECT id FROM public.businesses WHERE owner_id = auth.uid())
);

-- Order items: via order → business → owner
DROP POLICY IF EXISTS "biz_owner_all" ON public.order_items;
CREATE POLICY "biz_owner_all" ON public.order_items FOR ALL USING (
  order_id IN (
    SELECT id FROM public.orders WHERE business_id IN (
      SELECT id FROM public.businesses WHERE owner_id = auth.uid()
    )
  )
);

-- ============================================================
-- Indexes for performance
-- ============================================================

CREATE INDEX IF NOT EXISTS idx_products_business ON public.products(business_id);
CREATE INDEX IF NOT EXISTS idx_orders_business ON public.orders(business_id);
CREATE INDEX IF NOT EXISTS idx_orders_created ON public.orders(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order ON public.order_items(order_id);
