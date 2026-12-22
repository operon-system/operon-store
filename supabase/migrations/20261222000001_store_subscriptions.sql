-- ============================================================================
-- operon-store additive schema extension on existing `commerce` schema
-- Adds: customer_subscriptions, subscription_logs, webhook_events
-- Seeds: sample AI subscription & perpetual license catalog for store.tuquet.com
-- Note: Does NOT alter/drop existing commerce tables or console-linked products
-- ============================================================================

DO $$ BEGIN
    CREATE TYPE commerce.subscription_status AS ENUM (
        'pending_provision',
        'active',
        'expiring_soon',
        'expired',
        'canceled'
    );
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

CREATE TABLE IF NOT EXISTS commerce.customer_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    buyer_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    buyer_tenant_id UUID REFERENCES public.tenants(id) ON DELETE SET NULL,
    buyer_email TEXT NOT NULL,
    product_id UUID NOT NULL REFERENCES commerce.products(id) ON DELETE RESTRICT,
    variant_id UUID NOT NULL REFERENCES commerce.product_variants(id) ON DELETE RESTRICT,
    product_name TEXT NOT NULL,
    variant_name TEXT NOT NULL,
    target_account TEXT NOT NULL,
    duration_months INT NOT NULL CHECK (duration_months > 0),
    status commerce.subscription_status NOT NULL DEFAULT 'pending_provision',
    started_at TIMESTAMPTZ,
    expires_at TIMESTAMPTZ,
    last_order_id UUID REFERENCES commerce.orders(id) ON DELETE SET NULL,
    last_order_code VARCHAR(32),
    admin_note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_commerce_subs_buyer_user ON commerce.customer_subscriptions (buyer_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_commerce_subs_buyer_email ON commerce.customer_subscriptions (LOWER(buyer_email));
CREATE INDEX IF NOT EXISTS idx_commerce_subs_status_exp ON commerce.customer_subscriptions (status, expires_at);

CREATE TABLE IF NOT EXISTS commerce.subscription_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    subscription_id UUID NOT NULL REFERENCES commerce.customer_subscriptions(id) ON DELETE CASCADE,
    action TEXT NOT NULL,
    months_added INT NOT NULL DEFAULT 0,
    order_id UUID REFERENCES commerce.orders(id) ON DELETE SET NULL,
    order_code VARCHAR(32),
    note TEXT,
    actor_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_commerce_sub_logs_sub ON commerce.subscription_logs (subscription_id, created_at DESC);

CREATE TABLE IF NOT EXISTS commerce.webhook_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    provider TEXT NOT NULL,
    external_tx_id TEXT NOT NULL,
    transfer_code TEXT,
    amount NUMERIC(18, 2),
    status TEXT NOT NULL DEFAULT 'processed',
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    processed_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
    CONSTRAINT uq_commerce_webhook_provider_tx UNIQUE (provider, external_tx_id)
);

-- Enable RLS (accessed via Edge Function service/db role & platform admin)
ALTER TABLE commerce.customer_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.subscription_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE commerce.webhook_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subs_owner_select" ON commerce.customer_subscriptions;
CREATE POLICY "subs_owner_select" ON commerce.customer_subscriptions
    FOR SELECT TO authenticated
    USING (buyer_user_id = auth.uid() OR public.is_platform_admin());

DROP POLICY IF EXISTS "subs_admin_all" ON commerce.customer_subscriptions;
CREATE POLICY "subs_admin_all" ON commerce.customer_subscriptions
    FOR ALL TO authenticated
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "sub_logs_admin_all" ON commerce.subscription_logs;
CREATE POLICY "sub_logs_admin_all" ON commerce.subscription_logs
    FOR ALL TO authenticated
    USING (public.is_platform_admin())
    WITH CHECK (public.is_platform_admin());

DROP POLICY IF EXISTS "webhook_events_admin_select" ON commerce.webhook_events;
CREATE POLICY "webhook_events_admin_select" ON commerce.webhook_events
    FOR SELECT TO authenticated
    USING (public.is_platform_admin());

-- ============================================================================
-- Seed sample categories & products for store.tuquet.com (idempotent)
-- ============================================================================

INSERT INTO commerce.categories (slug, name, description, icon, sort_order, is_active)
VALUES
    ('ai-subscriptions', 'Gói cước AI & Cloud', 'Nâng cấp và gia hạn theo số tháng (1T / 3T / 6T / 12T) cho doanh nghiệp & cá nhân', 'sparkles', 1, TRUE),
    ('perpetual-licenses', 'License Vĩnh viễn', 'Bản quyền mua đứt 1 lần, cấp key tự động từ kho sau khi thanh toán', 'shield-check', 2, TRUE)
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    icon = EXCLUDED.icon,
    sort_order = EXCLUDED.sort_order,
    is_active = TRUE;

-- Update old seeded categories sort order nicely after new ones
UPDATE commerce.categories SET sort_order = 3 WHERE slug = 'accounts-keys';
UPDATE commerce.categories SET sort_order = 4 WHERE slug = 'resources';
UPDATE commerce.categories SET sort_order = 5 WHERE slug = 'digital-files';
UPDATE commerce.categories SET sort_order = 6 WHERE slug = 'wallet-topup';

-- Product 1: Google Workspace Business + Gemini (Subscription)
INSERT INTO commerce.products (category_id, slug, name, short_description, description, product_type, visibility, is_active, tags, fulfillment_config, sort_order)
SELECT
    c.id,
    'google-workspace-gemini',
    'Google Workspace Business + Gemini AI',
    'Email tên miền riêng kèm trợ lý Gemini tích hợp Docs, Sheets, Meet. Gia hạn linh hoạt theo số tháng.',
    'Gói triển khai/gia hạn Google Workspace + Gemini dành cho đội nhóm và doanh nghiệp nhỏ. Sau khi thanh toán, hệ thống tạo hồ sơ theo dõi ngày hết hạn, gửi thông báo Telegram cho kỹ thuật kích hoạt và tự động nhắc gia hạn trước 7/3/1 ngày.',
    'digital_file',
    'public',
    TRUE,
    ARRAY['ai', 'google', 'subscription', 'workspace'],
    jsonb_build_object(
        'delivery_mode', 'subscription_months',
        'requires_input', true,
        'input_label', 'Email hoặc tên miền Workspace cần kích hoạt / gia hạn',
        'input_placeholder', 'vd: admin@congty.com',
        'warranty_note', 'Hỗ trợ xuyên suốt thời hạn gói',
        'badge', 'Phổ biến',
        'is_demo_catalog', true
    ),
    1
FROM commerce.categories c WHERE c.slug = 'ai-subscriptions'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    short_description = EXCLUDED.short_description,
    description = EXCLUDED.description,
    fulfillment_config = EXCLUDED.fulfillment_config,
    is_active = TRUE;

-- Product 2: AI Pro Seat (Subscription)
INSERT INTO commerce.products (category_id, slug, name, short_description, description, product_type, visibility, is_active, tags, fulfillment_config, sort_order)
SELECT
    c.id,
    'ai-pro-workspace-seat',
    'Gói AI Pro Workspace (Gia hạn theo tháng)',
    'Quyền truy cập mô hình AI cao cấp phục vụ viết lách, phân tích và lập trình. Cộng dồn hạn dùng tự động.',
    'Hỗ trợ mua mới hoặc gia hạn cộng dồn trực tiếp trên gói đang hoạt động. Bạn có thể theo dõi ngày hết hạn và bấm gia hạn 1 chạm ngay trong mục Tài khoản.',
    'digital_file',
    'public',
    TRUE,
    ARRAY['ai', 'subscription', 'monthly'],
    jsonb_build_object(
        'delivery_mode', 'subscription_months',
        'requires_input', true,
        'input_label', 'Email tài khoản nhận gói AI',
        'input_placeholder', 'vd: ban@gmail.com',
        'warranty_note', 'Bảo hành đủ số ngày đăng ký',
        'badge', 'Gia hạn nhanh',
        'is_demo_catalog', true
    ),
    2
FROM commerce.categories c WHERE c.slug = 'ai-subscriptions'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    short_description = EXCLUDED.short_description,
    description = EXCLUDED.description,
    fulfillment_config = EXCLUDED.fulfillment_config,
    is_active = TRUE;

-- Product 3: Microsoft 365 + Copilot Business (Subscription)
INSERT INTO commerce.products (category_id, slug, name, short_description, description, product_type, visibility, is_active, tags, fulfillment_config, sort_order)
SELECT
    c.id,
    'microsoft-365-copilot',
    'Microsoft 365 + Copilot Business',
    'Bộ Office cloud + Copilot AI hỗ trợ Word, Excel, PowerPoint, Outlook. Phù hợp team & văn phòng.',
    'Cấp phát seat theo tài khoản/tenant Microsoft 365. Thanh toán VietQR hoặc Ví Xu, quản lý gia hạn tập trung và xuất biên nhận điện tử.',
    'digital_file',
    'public',
    TRUE,
    ARRAY['microsoft', 'copilot', 'ai', 'subscription'],
    jsonb_build_object(
        'delivery_mode', 'subscription_months',
        'requires_input', true,
        'input_label', 'Email / Tenant Microsoft 365',
        'input_placeholder', 'vd: user@congty.onmicrosoft.com',
        'warranty_note', 'Đổi trả nếu kích hoạt lỗi',
        'badge', 'B2B / Team',
        'is_demo_catalog', true
    ),
    3
FROM commerce.categories c WHERE c.slug = 'ai-subscriptions'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    short_description = EXCLUDED.short_description,
    description = EXCLUDED.description,
    fulfillment_config = EXCLUDED.fulfillment_config,
    is_active = TRUE;

-- Product 4: Office LTSC 2024 Perpetual (Key Vault)
INSERT INTO commerce.products (category_id, slug, name, short_description, description, product_type, visibility, is_active, tags, fulfillment_config, sort_order)
SELECT
    c.id,
    'office-ltsc-2024',
    'Office LTSC Professional Plus 2024',
    'Bản quyền mua đứt vĩnh viễn cho Windows. Giao key tự động ngay sau khi xác nhận thanh toán.',
    'Bao gồm Word, Excel, PowerPoint, Outlook. Không tốn phí gia hạn hằng tháng. Key được mã hóa AES-256-GCM trong kho và giao nguyên tử (chống trùng key).',
    'serial_stock',
    'public',
    TRUE,
    ARRAY['license', 'perpetual', 'instant', 'office'],
    jsonb_build_object(
        'delivery_mode', 'license_key',
        'is_perpetual', true,
        'format', 'XXXXX-XXXXX-XXXXX-XXXXX-XXXXX',
        'warranty_days', 365,
        'badge', 'Giao tự động',
        'is_demo_catalog', true
    ),
    1
FROM commerce.categories c WHERE c.slug = 'perpetual-licenses'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    short_description = EXCLUDED.short_description,
    description = EXCLUDED.description,
    fulfillment_config = EXCLUDED.fulfillment_config,
    is_active = TRUE;

-- Product 5: Windows 11 Pro Retail Key (Key Vault)
INSERT INTO commerce.products (category_id, slug, name, short_description, description, product_type, visibility, is_active, tags, fulfillment_config, sort_order)
SELECT
    c.id,
    'windows-11-pro-retail',
    'Windows 11 Pro Retail Key',
    'Key kích hoạt Windows 11 Pro bản quyền vĩnh viễn, nhận key tức thì 24/7.',
    'Áp dụng kích hoạt online cho 1 thiết bị PC/Laptop. Lưu trữ vĩnh viễn lịch sử key trong trang Tài khoản để tra cứu bất cứ lúc nào.',
    'serial_stock',
    'public',
    TRUE,
    ARRAY['license', 'perpetual', 'instant', 'windows'],
    jsonb_build_object(
        'delivery_mode', 'license_key',
        'is_perpetual', true,
        'format', 'XXXXX-XXXXX-XXXXX-XXXXX-XXXXX',
        'warranty_days', 365,
        'badge', 'Bán chạy',
        'is_demo_catalog', true
    ),
    2
FROM commerce.categories c WHERE c.slug = 'perpetual-licenses'
ON CONFLICT (slug) DO UPDATE SET
    name = EXCLUDED.name,
    short_description = EXCLUDED.short_description,
    description = EXCLUDED.description,
    fulfillment_config = EXCLUDED.fulfillment_config,
    is_active = TRUE;

-- Variants (price_credits = Xu, 1 Xu = 1.000đ)
INSERT INTO commerce.product_variants (product_id, sku, name, price_credits, compare_at_credits, stock_mode, available_stock, min_qty, max_qty, fulfillment_payload, is_active, sort_order)
SELECT p.id, v.sku, v.name, v.price_credits, v.compare_at_credits, v.stock_mode, v.available_stock, 1, v.max_qty, v.payload, TRUE, v.sort_order
FROM (VALUES
    ('google-workspace-gemini', 'GWS-GEM-1M', '1 Tháng', 199, 250, 'unlimited', 0, 20, '{"delivery_mode":"subscription_months","duration_months":1,"cost_credits":165,"warranty_days":30}'::jsonb, 1),
    ('google-workspace-gemini', 'GWS-GEM-3M', '3 Tháng (Tiết kiệm 3%)', 579, 750, 'unlimited', 0, 20, '{"delivery_mode":"subscription_months","duration_months":3,"cost_credits":485,"warranty_days":90}'::jsonb, 2),
    ('google-workspace-gemini', 'GWS-GEM-12M', '12 Tháng (Tiết kiệm 8%)', 2190, 2990, 'unlimited', 0, 20, '{"delivery_mode":"subscription_months","duration_months":12,"cost_credits":1850,"warranty_days":365}'::jsonb, 3),

    ('ai-pro-workspace-seat', 'AIPRO-1M', '1 Tháng', 149, 199, 'unlimited', 0, 10, '{"delivery_mode":"subscription_months","duration_months":1,"cost_credits":120,"warranty_days":30}'::jsonb, 1),
    ('ai-pro-workspace-seat', 'AIPRO-3M', '3 Tháng', 419, 597, 'unlimited', 0, 10, '{"delivery_mode":"subscription_months","duration_months":3,"cost_credits":345,"warranty_days":90}'::jsonb, 2),
    ('ai-pro-workspace-seat', 'AIPRO-6M', '6 Tháng', 799, 1194, 'unlimited', 0, 10, '{"delivery_mode":"subscription_months","duration_months":6,"cost_credits":660,"warranty_days":180}'::jsonb, 3),

    ('microsoft-365-copilot', 'M365-COP-1M', '1 Tháng', 249, 299, 'unlimited', 0, 20, '{"delivery_mode":"subscription_months","duration_months":1,"cost_credits":210,"warranty_days":30}'::jsonb, 1),
    ('microsoft-365-copilot', 'M365-COP-12M', '12 Tháng', 2690, 3588, 'unlimited', 0, 20, '{"delivery_mode":"subscription_months","duration_months":12,"cost_credits":2290,"warranty_days":365}'::jsonb, 2),

    ('office-ltsc-2024', 'OFF24-1PC-PERM', 'Vĩnh viễn · 1 PC', 299, 490, 'serialized', 0, 10, '{"delivery_mode":"license_key","is_perpetual":true,"cost_credits":190,"warranty_days":365}'::jsonb, 1),
    ('office-ltsc-2024', 'OFF24-5PC-PERM', 'Vĩnh viễn · Combo 5 PC', 1290, 1990, 'serialized', 0, 5, '{"delivery_mode":"license_key","is_perpetual":true,"cost_credits":880,"warranty_days":365}'::jsonb, 2),

    ('windows-11-pro-retail', 'WIN11-PRO-PERM', 'Vĩnh viễn · 1 PC', 189, 320, 'serialized', 0, 10, '{"delivery_mode":"license_key","is_perpetual":true,"cost_credits":110,"warranty_days":365}'::jsonb, 1)
) AS v(product_slug, sku, name, price_credits, compare_at_credits, stock_mode, available_stock, max_qty, payload, sort_order)
JOIN commerce.products p ON p.slug = v.product_slug
ON CONFLICT (sku) DO UPDATE SET
    name = EXCLUDED.name,
    price_credits = EXCLUDED.price_credits,
    compare_at_credits = EXCLUDED.compare_at_credits,
    stock_mode = EXCLUDED.stock_mode,
    fulfillment_payload = EXCLUDED.fulfillment_payload,
    is_active = TRUE,
    sort_order = EXCLUDED.sort_order;
