export interface Category {
  id: string
  slug: string
  name: string
  description: string | null
  icon: string | null
  sort_order: number
  is_active?: boolean
}

export interface ProductFaq {
  q: string
  a: string
}

export interface ProductVariant {
  id: string
  product_id: string
  sku: string
  name: string
  price_credits: number
  compare_at_credits: number | null
  stock_mode: "serialized" | "unlimited" | "finite_counter"
  available_stock: number
  sold_count: number
  min_qty: number
  max_qty: number
  sort_order: number
  is_active?: boolean
  fulfillment_payload: {
    delivery_mode?: "license_key" | "subscription_months" | string
    duration_months?: number | null
    is_perpetual?: boolean
    warranty_days?: number
    cost_credits?: number
    [key: string]: unknown
  }
}

export interface ProductConfig {
  delivery_mode?: "license_key" | "subscription_months" | "digital_file" | string
  requires_input?: boolean
  input_label?: string | null
  input_placeholder?: string | null
  is_perpetual?: boolean
  warranty_days?: number
  warranty_hours?: number
  warranty_note?: string | null
  badge?: string | null
  is_demo_catalog?: boolean
  gallery?: string[]
  highlights?: string[]
  activation_guide?: string[]
  faqs?: ProductFaq[]
  [key: string]: unknown
}

export interface Product {
  id: string
  category_id: string | null
  category_slug: string | null
  category_name: string | null
  slug: string
  name: string
  short_description: string | null
  description: string | null
  product_type: "serial_stock" | "resource" | "digital_file" | "wallet_credit"
  visibility: "public" | "tenant_only"
  is_active?: boolean
  sort_order?: number
  thumbnail_url: string | null
  tags: string[]
  fulfillment_config: ProductConfig
  variants: ProductVariant[]
}

export interface RelatedProduct {
  id: string
  slug: string
  name: string
  short_description: string | null
  thumbnail_url: string | null
  category_name: string | null
  fulfillment_config: ProductConfig
  min_price: number | null
}

export interface PaymentGateway {
  id: string
  name: string
  channel: "internal_wallet" | "bank_transfer" | "e_wallet" | "card_intl" | "crypto"
  driver: string
  currency: string
  rate_per_credit: string | number
  public_config: Record<string, unknown>
  is_active?: boolean
  sort_order: number
}

export interface BankReceivingAccount {
  id: string
  bank_bin: string
  bank_name: string
  account_no: string
  account_name: string
  qr_template: string
  daily_limit_vnd: number
  current_daily_total?: number
  priority: number
  is_active: boolean
  status: string
  is_demo?: boolean
}

export interface CartItem {
  variant_id: string
  product_id: string
  product_slug: string
  product_name: string
  variant_name: string
  sku: string
  price_credits: number
  quantity: number
  delivery_mode: string
  thumbnail_url?: string | null
  requires_input?: boolean
  input_label?: string | null
  target_account?: string
  renew_subscription_id?: string
}

export interface WalletInfo {
  tenant_id: string
  tenant_name: string
  balance_credits: number
  total_topped_up_credits: number
  total_spent_credits: number
}

export type StoreRole = "admin" | "merchant" | "reseller" | "customer"

export interface AdminUserRecord {
  id: string
  email: string
  full_name: string
  store_role: StoreRole
  platform_role: string | null
  discount_percent: number
  is_banned: boolean
  wallet_balance_credits: number
  created_at: string
  last_sign_in_at: string | null
}

export interface MeResponse {
  user: { id: string; email: string }
  profile: { id: string; email: string; full_name: string | null; avatar_url: string | null } | null
  store_role?: StoreRole
  is_admin: boolean
  is_staff?: boolean
  discount_percent?: number
  permissions?: string[]
  default_tenant_id: string | null
  wallets: WalletInfo[]
}

export interface DeliveryRecord {
  id: string
  order_id: string
  order_item_id: string
  delivery_type: string
  delivered_payload: Record<string, unknown>
  created_at: string
}

export interface OrderRecord {
  id: string
  order_code: string
  buyer_email: string | null
  payment_method: string
  payment_intent_id: string | null
  total_credits: number
  status: string
  metadata?: Record<string, unknown>
  transfer_code?: string | null
  intent_status?: string | null
  pay_amount?: number | string | null
  pay_currency?: string | null
  checkout_payload?: Record<string, unknown> | null
  paid_at: string | null
  fulfilled_at: string | null
  created_at: string
  items?: Array<{
    id: string
    product_name: string
    variant_name: string
    quantity: number
    unit_price_credits: number
    total_price_credits: number
  }>
  deliveries?: DeliveryRecord[]
}

export interface SubscriptionRecord {
  id: string
  buyer_email?: string
  product_id: string
  variant_id: string
  product_name: string
  variant_name: string
  target_account: string
  duration_months: number
  status: "pending_provision" | "active" | "expiring_soon" | "expired" | "canceled"
  started_at: string | null
  expires_at: string | null
  last_order_code: string | null
  admin_note?: string | null
  created_at: string
}

export interface CouponRecord {
  id: string
  code: string
  discount_type: "percent" | "fixed_credits"
  discount_value: number
  min_order_credits: number
  max_uses: number | null
  used_count: number
  expires_at: string | null
  is_active: boolean
  note: string | null
  created_at: string
}
