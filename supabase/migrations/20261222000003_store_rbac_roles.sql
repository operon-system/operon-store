-- =============================================================================
-- Operon Store RBAC Roles & Helper Functions (Idempotent)
-- Adds merchant, reseller, customer system roles without modifying console roles
-- =============================================================================

-- 1. SQL helper reading server-controlled app_metadata.store_role
CREATE OR REPLACE FUNCTION public.store_role()
RETURNS TEXT
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT CASE
    WHEN COALESCE(auth.jwt() -> 'app_metadata' ->> 'platform_role', '') = 'superadmin' THEN 'admin'
    WHEN COALESCE(auth.jwt() -> 'app_metadata' ->> 'store_role', '') IN ('admin', 'merchant', 'reseller', 'customer')
      THEN auth.jwt() -> 'app_metadata' ->> 'store_role'
    ELSE 'customer'
  END;
$function$;

CREATE OR REPLACE FUNCTION public.is_store_staff()
RETURNS BOOLEAN
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO ''
AS $function$
  SELECT public.store_role() IN ('admin', 'merchant');
$function$;

-- 2. Register store-specific system roles in public.roles (fixed UUIDs for idempotency)
INSERT INTO public.roles (id, tenant_id, name, display_name, description, is_system)
VALUES
  ('00000000-0000-0000-0000-000000000010', NULL, 'merchant', 'Vận hành cửa hàng', 'Vận hành cửa hàng: quản lý sản phẩm, ảnh, kho key, đơn hàng và gia hạn (không đổi STK/phân quyền)', TRUE),
  ('00000000-0000-0000-0000-000000000011', NULL, 'reseller', 'Đại lý bán sỉ', 'Đại lý / đối tác bán sỉ: xem danh mục nội bộ (tenant_only) và hưởng chiết khấu đại lý', TRUE),
  ('00000000-0000-0000-0000-000000000012', NULL, 'customer', 'Khách hàng', 'Khách hàng tiêu chuẩn: mua sắm công khai, quản lý Ví Xu, đơn hàng và gia hạn cá nhân', TRUE)
ON CONFLICT (id) DO UPDATE SET
  display_name = EXCLUDED.display_name,
  description = EXCLUDED.description,
  is_system = TRUE;

-- 3. Map permissions (using existing IDs in public.permissions)
INSERT INTO public.role_permissions (role_id, permission_id)
VALUES
  -- merchant: store operations, read payments/wallets
  ('00000000-0000-0000-0000-000000000010', 'commerce:read'),
  ('00000000-0000-0000-0000-000000000010', 'commerce:manage'),
  ('00000000-0000-0000-0000-000000000010', 'commerce:purchase'),
  ('00000000-0000-0000-0000-000000000010', 'payments:read'),
  ('00000000-0000-0000-0000-000000000010', 'wallets:read'),
  -- reseller: browse & purchase (incl. tenant_only via store-api) + view own wallet
  ('00000000-0000-0000-0000-000000000011', 'commerce:read'),
  ('00000000-0000-0000-0000-000000000011', 'commerce:purchase'),
  ('00000000-0000-0000-0000-000000000011', 'wallets:read'),
  -- customer: browse & purchase public items + view own wallet
  ('00000000-0000-0000-0000-000000000012', 'commerce:read'),
  ('00000000-0000-0000-0000-000000000012', 'commerce:purchase'),
  ('00000000-0000-0000-0000-000000000012', 'wallets:read')
ON CONFLICT DO NOTHING;
