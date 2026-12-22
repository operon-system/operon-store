import "jsr:@supabase/functions-js/edge-runtime.d.ts"
import postgres from "npm:postgres@3.4.5"
import { createClient } from "npm:@supabase/supabase-js@2.49.4"

// -----------------------------------------------------------------------------
// Environment & Lazy Clients
// -----------------------------------------------------------------------------
const SUPABASE_URL = (Deno.env.get("SUPABASE_URL") ?? "").trim()
const SUPABASE_ANON_KEY = (Deno.env.get("SUPABASE_ANON_KEY") ?? "").trim()
const SUPABASE_SERVICE_ROLE_KEY = (Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "").trim()
const SUPABASE_DB_URL = (Deno.env.get("SUPABASE_DB_URL") ?? "").trim()
const VAULT_ENCRYPTION_KEY = (Deno.env.get("VAULT_ENCRYPTION_KEY") ?? "").trim()
const TELEGRAM_BOT_TOKEN = (Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "").trim()
const TELEGRAM_NOTIFICATION_CHAT_ID = (Deno.env.get("TELEGRAM_NOTIFICATION_CHAT_ID") ?? "").trim()
const TELEGRAM_ANNOUNCEMENT_CHAT_ID = (Deno.env.get("TELEGRAM_ANNOUNCEMENT_CHAT_ID") ?? "").trim()
const RESEND_API_KEY = (Deno.env.get("RESEND_API_KEY") ?? "").trim()
const RESEND_FROM_EMAIL = (Deno.env.get("RESEND_FROM_EMAIL") ?? "Operon Store <store@tuquet.com>").trim()
const SEPAY_WEBHOOK_KEY = (Deno.env.get("SEPAY_WEBHOOK_KEY") ?? "").trim()
const CRON_SECRET = (Deno.env.get("CRON_SECRET") ?? "").trim()

const sql = postgres(SUPABASE_DB_URL, {
  max: 3,
  idle_timeout: 20,
  connect_timeout: 10,
  prepare: false,
})

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const ALLOWED_ORIGINS = new Set([
  "https://store.tuquet.com",
  "https://operon-store.pages.dev",
  "http://localhost:5173",
  "http://localhost:4173",
  "http://localhost:8000",
])

function corsHeaders(req: Request): HeadersInit {
  const origin = req.headers.get("origin") ?? ""
  const allowOrigin =
    ALLOWED_ORIGINS.has(origin) || origin.endsWith(".operon-store.pages.dev")
      ? origin
      : "https://store.tuquet.com"
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Methods": "GET, POST, PATCH, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  }
}

function json(req: Request, data: unknown, status = 200, extraHeaders: HeadersInit = {}): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders(req),
      ...extraHeaders,
    },
  })
}

function errRes(req: Request, message: string, status = 400): Response {
  return json(req, { error: message }, status)
}

// -----------------------------------------------------------------------------
// AES-256-GCM Encryption for License Vault (Web Crypto API)
// Format: enc:v1:<iv_base64>:<ciphertext_base64>
// -----------------------------------------------------------------------------
let cachedCryptoKey: CryptoKey | null = null

async function getVaultKey(): Promise<CryptoKey | null> {
  if (!VAULT_ENCRYPTION_KEY || VAULT_ENCRYPTION_KEY.length < 64) return null
  if (cachedCryptoKey) return cachedCryptoKey
  const hex = VAULT_ENCRYPTION_KEY.slice(0, 64)
  const bytes = new Uint8Array(32)
  for (let i = 0; i < 32; i++) bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  cachedCryptoKey = await crypto.subtle.importKey("raw", bytes, { name: "AES-GCM" }, false, [
    "encrypt",
    "decrypt",
  ])
  return cachedCryptoKey
}

function toB64(bytes: Uint8Array): string {
  let s = ""
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}

function fromB64(b64: string): Uint8Array {
  const s = atob(b64)
  const out = new Uint8Array(s.length)
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i)
  return out
}

async function encryptPayload(plain: string): Promise<string> {
  const key = await getVaultKey()
  if (!key) return plain
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new TextEncoder().encode(plain),
  )
  return `enc:v1:${toB64(iv)}:${toB64(new Uint8Array(ct))}`
}

async function decryptPayload(stored: string | null | undefined): Promise<string> {
  if (!stored) return ""
  if (!stored.startsWith("enc:v1:")) return stored
  const parts = stored.split(":")
  if (parts.length !== 4) return stored
  const key = await getVaultKey()
  if (!key) return "[locked]"
  try {
    const pt = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv: fromB64(parts[2]) },
      key,
      fromB64(parts[3]),
    )
    return new TextDecoder().decode(pt)
  } catch {
    return "[decrypt_error]"
  }
}

async function decryptDeliveryRecord(d: Record<string, unknown>): Promise<Record<string, unknown>> {
  const payload = d.delivered_payload as Record<string, unknown> | null
  if (!payload || typeof payload !== "object") return d
  const copy = { ...payload }
  if (typeof copy.secret_payload === "string") {
    copy.secret_payload = await decryptPayload(copy.secret_payload)
  }
  return { ...d, delivered_payload: copy }
}

// -----------------------------------------------------------------------------
// Notifications: Telegram (Dual Channel) & Resend
// -----------------------------------------------------------------------------
function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

async function sendTelegram(channel: "notification" | "announcement", html: string): Promise<boolean> {
  if (!TELEGRAM_BOT_TOKEN) return false
  const chatId = channel === "announcement" ? TELEGRAM_ANNOUNCEMENT_CHAT_ID : TELEGRAM_NOTIFICATION_CHAT_ID
  if (!chatId) return false
  try {
    const r = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: chatId,
        text: html,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    })
    return r.ok
  } catch {
    return false
  }
}

async function sendEmail(to: string, subject: string, html: string): Promise<boolean> {
  if (!RESEND_API_KEY || !to) return false
  const wrapped = `<div style="font-family:'Be Vietnam Pro',Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;background:#09090b;color:#f4f4f5;padding:32px;border-radius:14px;max-width:560px;margin:0 auto;border:1px solid #27272a;"><div style="display:flex;align-items:center;gap:10px;padding-bottom:20px;margin-bottom:20px;border-bottom:1px solid #27272a;"><img src="https://store.tuquet.com/logo-mark.png" width="28" height="28" alt="Operon Store" style="border-radius:6px;display:block;" /><span style="font-size:15px;letter-spacing:-0.3px;"><strong style="color:#fafafa;font-weight:600;">Operon</strong> <span style="color:#a1a1aa;font-weight:400;">Store</span></span></div><div style="font-size:14px;line-height:1.65;color:#e4e4e7;">${html}</div><div style="margin-top:24px;padding-top:16px;border-top:1px solid #27272a;font-size:12px;color:#71717a;">Hệ sinh thái Operon · <a href="https://store.tuquet.com" style="color:#d4d4d8;text-decoration:none;">store.tuquet.com</a></div></div>`
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ from: RESEND_FROM_EMAIL, to: [to], subject, html: wrapped }),
    })
    return r.ok
  } catch {
    return false
  }
}

// -----------------------------------------------------------------------------
// Lightweight per-isolate rate limiter (defense-in-depth for public endpoints)
// -----------------------------------------------------------------------------
const rateLimitBuckets = new Map<string, number[]>()

function isRateLimited(req: Request, scope: string, maxRequests: number, windowMs: number): boolean {
  const ip =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown"
  const key = `${scope}:${ip}`
  const now = Date.now()
  const fresh = (rateLimitBuckets.get(key) ?? []).filter((ts) => now - ts < windowMs)
  if (fresh.length >= maxRequests) {
    rateLimitBuckets.set(key, fresh)
    return true
  }
  fresh.push(now)
  rateLimitBuckets.set(key, fresh)
  if (rateLimitBuckets.size > 2000) {
    for (const [k, list] of rateLimitBuckets) {
      if (list.every((ts) => now - ts >= windowMs)) rateLimitBuckets.delete(k)
    }
  }
  return false
}

// -----------------------------------------------------------------------------
// Auth & RBAC Helpers (app_metadata is server-controlled)
// -----------------------------------------------------------------------------
type StoreRole = "admin" | "merchant" | "reseller" | "customer"

const STORE_ROLE_PERMS: Record<StoreRole, string[]> = {
  admin: ["store:admin", "store:manage", "payments:manage", "users:manage", "catalog:wholesale", "store:purchase"],
  merchant: ["store:manage", "catalog:wholesale", "store:purchase"],
  reseller: ["catalog:wholesale", "store:purchase"],
  customer: ["store:purchase"],
}

const DB_ROLE_IDS: Record<StoreRole, string> = {
  admin: "00000000-0000-0000-0000-000000000001",
  merchant: "00000000-0000-0000-0000-000000000010",
  reseller: "00000000-0000-0000-0000-000000000011",
  customer: "00000000-0000-0000-0000-000000000012",
}

interface AuthUser {
  id: string
  email: string
  storeRole: StoreRole
  isAdmin: boolean
  isStaff: boolean
  discountPercent: number
  permissions: string[]
  defaultTenantId: string | null
}

function parseStoreRole(appMeta: Record<string, unknown> | undefined): StoreRole {
  if (appMeta?.platform_role === "superadmin") return "admin"
  const raw = String(appMeta?.store_role ?? "").toLowerCase()
  if (raw === "admin" || raw === "merchant" || raw === "reseller" || raw === "customer") return raw
  return "customer"
}

async function getAuthUser(req: Request): Promise<AuthUser | null> {
  const authHeader = req.headers.get("authorization") ?? ""
  if (!authHeader.startsWith("Bearer ")) return null
  const token = authHeader.slice(7).trim()
  if (!token || token === SUPABASE_ANON_KEY) return null
  const { data, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !data?.user) return null
  const u = data.user
  const appMeta = u.app_metadata as Record<string, unknown> | undefined
  const storeRole = parseStoreRole(appMeta)
  const isAdmin = storeRole === "admin"
  const isStaff = storeRole === "admin" || storeRole === "merchant"
  const rawDisc = Number(appMeta?.discount_percent ?? 0)
  const discountPercent =
    storeRole === "reseller" && Number.isFinite(rawDisc)
      ? Math.max(0, Math.min(50, Math.round(rawDisc)))
      : 0
  const memberships = await sql<{ tenant_id: string }[]>`
    SELECT tenant_id FROM public.tenant_members
    WHERE user_id = ${u.id} AND status = 'active'
    ORDER BY joined_at ASC LIMIT 1
  `
  return {
    id: u.id,
    email: u.email ?? "",
    storeRole,
    isAdmin,
    isStaff,
    discountPercent,
    permissions: STORE_ROLE_PERMS[storeRole],
    defaultTenantId: memberships[0]?.tenant_id ?? null,
  }
}

function formatVnd(xu: number): string {
  return new Intl.NumberFormat("vi-VN").format(xu * 1000) + "đ"
}

function addMonths(base: Date, months: number): Date {
  const d = new Date(base.getTime())
  const day = d.getUTCDate()
  d.setUTCMonth(d.getUTCMonth() + months)
  if (d.getUTCDate() < day) d.setUTCDate(0)
  return d
}

// -----------------------------------------------------------------------------
// Subscription sync after order paid/completed
// -----------------------------------------------------------------------------
async function syncSubscriptionsForOrder(orderId: string): Promise<number> {
  const [order] = await sql<
    {
      id: string
      order_code: string
      buyer_user_id: string | null
      buyer_tenant_id: string | null
      buyer_email: string | null
      metadata: Record<string, unknown> | null
      status: string
    }[]
  >`SELECT id, order_code, buyer_user_id, buyer_tenant_id, buyer_email, metadata, status FROM commerce.orders WHERE id = ${orderId}`
  if (!order) return 0

  const items = await sql<
    {
      id: string
      product_id: string
      variant_id: string
      product_name: string
      variant_name: string
      quantity: number
      fulfillment_payload: Record<string, unknown> | null
      product_config: Record<string, unknown> | null
    }[]
  >`
    SELECT oi.id, oi.product_id, oi.variant_id, oi.product_name, oi.variant_name, oi.quantity,
           pv.fulfillment_payload, p.fulfillment_config as product_config
    FROM commerce.order_items oi
    JOIN commerce.product_variants pv ON pv.id = oi.variant_id
    JOIN commerce.products p ON p.id = oi.product_id
    WHERE oi.order_id = ${orderId}
  `

  const itemInputs =
    (order.metadata?.item_inputs as Record<string, { target_account?: string; renew_subscription_id?: string }>) ?? {}
  let count = 0

  for (const item of items) {
    const mode = item.fulfillment_payload?.delivery_mode ?? item.product_config?.delivery_mode
    if (mode !== "subscription_months") continue

    const existing = await sql`
      SELECT id FROM commerce.subscription_logs WHERE order_id = ${order.id} AND note = ${"order_item:" + item.id} LIMIT 1
    `
    if (existing.length > 0) continue

    const durationMonths = Number(item.fulfillment_payload?.duration_months ?? 1) * item.quantity
    const inputMeta = itemInputs[item.variant_id] ?? {}
    const targetAccount = (inputMeta.target_account || order.buyer_email || "Chưa cung cấp").trim()
    const renewId = inputMeta.renew_subscription_id

    if (renewId) {
      const [sub] = await sql<{ id: string; expires_at: string | null; status: string }[]>`
        SELECT id, expires_at, status FROM commerce.customer_subscriptions
        WHERE id = ${renewId}
          AND (buyer_user_id = ${order.buyer_user_id} OR LOWER(buyer_email) = LOWER(${order.buyer_email ?? ""}))
      `
      if (sub) {
        const now = new Date()
        const base = sub.expires_at && new Date(sub.expires_at) > now ? new Date(sub.expires_at) : now
        const nextExp = addMonths(base, durationMonths)
        await sql`
          UPDATE commerce.customer_subscriptions
          SET expires_at = ${nextExp.toISOString()},
              status = CASE WHEN status = 'active' THEN 'active'::commerce.subscription_status ELSE 'pending_provision'::commerce.subscription_status END,
              last_order_id = ${order.id}, last_order_code = ${order.order_code},
              updated_at = timezone('utc'::text, now())
          WHERE id = ${sub.id}
        `
        await sql`
          INSERT INTO commerce.subscription_logs (subscription_id, action, months_added, order_id, order_code, note)
          VALUES (${sub.id}, 'renewed', ${durationMonths}, ${order.id}, ${order.order_code}, ${"order_item:" + item.id})
        `
        count++
        continue
      }
    }

    const [created] = await sql<{ id: string }[]>`
      INSERT INTO commerce.customer_subscriptions (
        buyer_user_id, buyer_tenant_id, buyer_email,
        product_id, variant_id, product_name, variant_name,
        target_account, duration_months, status, last_order_id, last_order_code
      )
      VALUES (
        ${order.buyer_user_id}, ${order.buyer_tenant_id}, ${order.buyer_email ?? ""},
        ${item.product_id}, ${item.variant_id}, ${item.product_name}, ${item.variant_name},
        ${targetAccount}, ${durationMonths}, 'pending_provision', ${order.id}, ${order.order_code}
      )
      RETURNING id
    `
    await sql`
      INSERT INTO commerce.subscription_logs (subscription_id, action, months_added, order_id, order_code, note)
      VALUES (${created.id}, 'created', ${durationMonths}, ${order.id}, ${order.order_code}, ${"order_item:" + item.id})
    `
    count++
  }

  return count
}

function getRoute(req: Request): string {
  const url = new URL(req.url)
  const parts = url.pathname.split("/").filter(Boolean)
  const idx = parts.indexOf("store-api")
  const sub = idx >= 0 ? parts.slice(idx + 1) : parts
  return "/" + sub.join("/")
}

function safeFileExt(filename: string, mime: string): string {
  const m = mime.toLowerCase()
  if (m === "image/png") return "png"
  if (m === "image/webp") return "webp"
  if (m === "image/gif") return "gif"
  if (m === "image/jpeg" || m === "image/jpg") return "jpg"
  const raw = filename.split(".").pop()?.toLowerCase() ?? "jpg"
  return ["png", "jpg", "jpeg", "webp", "gif"].includes(raw) ? (raw === "jpeg" ? "jpg" : raw) : "jpg"
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders(req) })
  }

  const route = getRoute(req)
  const method = req.method

  try {
    // -------------------------------------------------------------------------
    // Health
    // -------------------------------------------------------------------------
    if (method === "GET" && (route === "/" || route === "/health")) {
      return json(req, { ok: true, service: "operon-store-api", version: "2.0.0", ts: new Date().toISOString() })
    }

    // -------------------------------------------------------------------------
    // Public Catalog
    // -------------------------------------------------------------------------
    if (method === "GET" && route === "/catalog") {
      const user = await getAuthUser(req)
      const canSeeWholesale = Boolean(user && ["admin", "merchant", "reseller"].includes(user.storeRole))
      const categories = await sql`
        SELECT id, slug, name, description, icon, sort_order
        FROM commerce.categories
        WHERE is_active = TRUE
        ORDER BY sort_order ASC, name ASC
      `
      const products = await sql`
        SELECT p.id, p.category_id, p.slug, p.name, p.short_description, p.description,
               p.product_type, p.visibility, p.thumbnail_url, p.tags, p.fulfillment_config, p.sort_order,
               c.slug AS category_slug, c.name AS category_name
        FROM commerce.products p
        LEFT JOIN commerce.categories c ON c.id = p.category_id
        WHERE p.is_active = TRUE
          AND (${canSeeWholesale} OR p.visibility = 'public')
        ORDER BY c.sort_order ASC NULLS LAST, p.sort_order ASC, p.created_at DESC
      `
      const variants = await sql`
        SELECT id, product_id, sku, name, price_credits, compare_at_credits,
               stock_mode, available_stock, sold_count, min_qty, max_qty, sort_order,
               (fulfillment_payload - 'cost_credits') AS fulfillment_payload
        FROM commerce.product_variants
        WHERE is_active = TRUE
        ORDER BY sort_order ASC, price_credits ASC
      `
      const gateways = await sql`
        SELECT id, name, channel, driver, currency, rate_per_credit, public_config, sort_order
        FROM billing.payment_gateways
        WHERE is_active = TRUE
        ORDER BY sort_order ASC
      `

      const variantsByProd = new Map<string, unknown[]>()
      for (const v of variants) {
        const list = variantsByProd.get(v.product_id) ?? []
        list.push({
          ...v,
          price_credits: Number(v.price_credits),
          compare_at_credits: v.compare_at_credits ? Number(v.compare_at_credits) : null,
        })
        variantsByProd.set(v.product_id, list)
      }

      const [demoBank] = await sql<{ has_demo: boolean }[]>`
        SELECT EXISTS(
          SELECT 1 FROM billing.bank_receiving_accounts
          WHERE is_active = TRUE AND account_no = '0000123456789'
        ) AS has_demo
      `

      return json(req, {
        categories,
        products: products.map((p) => ({ ...p, variants: variantsByProd.get(p.id) ?? [] })),
        gateways,
        store_meta: {
          demo_payment_active: Boolean(demoBank?.has_demo),
        },
      })
    }

    // -------------------------------------------------------------------------
    // Public Product Detail (/products/:slug)
    // -------------------------------------------------------------------------
    if (method === "GET" && /^\/products\/[a-z0-9-]+$/i.test(route)) {
      const user = await getAuthUser(req)
      const canSeeWholesale = Boolean(user && ["admin", "merchant", "reseller"].includes(user.storeRole))
      const slug = route.split("/")[2].toLowerCase()
      const [product] = await sql`
        SELECT p.id, p.category_id, p.slug, p.name, p.short_description, p.description,
               p.product_type, p.visibility, p.thumbnail_url, p.tags, p.fulfillment_config, p.sort_order,
               c.slug AS category_slug, c.name AS category_name
        FROM commerce.products p
        LEFT JOIN commerce.categories c ON c.id = p.category_id
        WHERE p.slug = ${slug} AND p.is_active = TRUE
        LIMIT 1
      `
      if (!product) return errRes(req, "Không tìm thấy sản phẩm", 404)
      if (product.visibility !== "public" && !canSeeWholesale) {
        return errRes(req, "Sản phẩm nội bộ chỉ dành cho Đại lý / Đối tác", 403)
      }
      const variants = await sql`
        SELECT id, product_id, sku, name, price_credits, compare_at_credits,
               stock_mode, available_stock, sold_count, min_qty, max_qty, sort_order,
               (fulfillment_payload - 'cost_credits') AS fulfillment_payload
        FROM commerce.product_variants
        WHERE product_id = ${product.id} AND is_active = TRUE
        ORDER BY sort_order ASC, price_credits ASC
      `
      const related = await sql`
        SELECT p.id, p.slug, p.name, p.short_description, p.thumbnail_url, p.fulfillment_config, p.product_type,
               c.name AS category_name,
               (SELECT MIN(price_credits)::int FROM commerce.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = TRUE) AS min_price
        FROM commerce.products p
        LEFT JOIN commerce.categories c ON c.id = p.category_id
        WHERE p.id <> ${product.id} AND p.is_active = TRUE AND p.visibility = 'public'
        ORDER BY (p.category_id = ${product.category_id}) DESC, p.sort_order ASC
        LIMIT 3
      `
      return json(req, {
        product: {
          ...product,
          variants: variants.map((v) => ({
            ...v,
            price_credits: Number(v.price_credits),
            compare_at_credits: v.compare_at_credits ? Number(v.compare_at_credits) : null,
          })),
        },
        related,
      })
    }

    // -------------------------------------------------------------------------
    // Public Coupon Validate
    // -------------------------------------------------------------------------
    if (method === "POST" && route === "/coupons/validate") {
      if (isRateLimited(req, "coupon", 20, 60_000)) {
        return errRes(req, "Bạn kiểm tra mã quá nhanh. Vui lòng thử lại sau 1 phút.", 429)
      }
      const b = await req.json()
      const code = String(b.code ?? "").trim().toUpperCase().slice(0, 40)
      const subtotal = Math.max(0, Math.floor(Number(b.subtotal_credits ?? 0) || 0))
      if (!code) return errRes(req, "Vui lòng nhập mã giảm giá.")
      const [c] = await sql<{
        id: string
        code: string
        discount_type: string
        discount_value: number
        min_order_credits: number
        max_uses: number | null
        used_count: number
        expires_at: string | null
        is_active: boolean
        note: string | null
      }[]>`SELECT * FROM commerce.coupons WHERE UPPER(code) = ${code} LIMIT 1`
      if (!c || !c.is_active) return errRes(req, "Mã giảm giá không tồn tại hoặc đã tắt.", 404)
      if (c.expires_at && new Date(c.expires_at) <= new Date()) {
        return errRes(req, "Mã giảm giá đã hết hạn.")
      }
      if (c.max_uses !== null && c.used_count >= c.max_uses) {
        return errRes(req, "Mã giảm giá đã hết lượt sử dụng.")
      }
      if (subtotal < Number(c.min_order_credits)) {
        return errRes(req, `Đơn hàng tối thiểu ${Number(c.min_order_credits)} Xu để áp dụng mã này.`)
      }
      const rawDiscount =
        c.discount_type === "percent"
          ? Math.floor((subtotal * Math.min(80, Number(c.discount_value))) / 100)
          : Math.min(subtotal, Number(c.discount_value))
      const discount = Math.max(0, Math.min(subtotal - 1, rawDiscount))
      return json(req, {
        valid: true,
        code: c.code,
        discount_type: c.discount_type,
        discount_value: Number(c.discount_value),
        discount_credits: discount,
        net_credits: Math.max(1, subtotal - discount),
        note: c.note,
      })
    }

    // -------------------------------------------------------------------------
    // Checkout (Guest + Auth + Ví Xu / VietQR / MoMo)
    // -------------------------------------------------------------------------
    if (method === "POST" && route === "/checkout") {
      if (isRateLimited(req, "checkout", 10, 60_000)) {
        return errRes(req, "Bạn thao tác quá nhanh. Vui lòng thử lại sau 1 phút.", 429)
      }
      const user = await getAuthUser(req)
      const body = await req.json()
      const items = Array.isArray(body.items) ? body.items : []
      if (items.length === 0) return errRes(req, "Giỏ hàng trống.")
      if (items.length > 25) return errRes(req, "Tối đa 25 sản phẩm mỗi đơn hàng.")

      const paymentMethod = String(body.payment_method ?? "bank_transfer")
      const gatewayCode = body.gateway_code ? String(body.gateway_code) : null
      const buyerEmail = String(body.buyer_email ?? user?.email ?? "").trim()
      if (!buyerEmail || buyerEmail.length > 180 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail)) {
        return errRes(req, "Vui lòng nhập email hợp lệ để nhận đơn hàng.")
      }
      if (paymentMethod === "internal_wallet" && !user?.defaultTenantId) {
        return errRes(req, "Cần đăng nhập tài khoản Operon có Ví Xu để thanh toán bằng Xu.", 401)
      }

      const rpcItems = items.map((i: { variant_id: string; quantity?: number }) => ({
        variant_id: i.variant_id,
        quantity: Math.min(100, Math.max(1, Math.floor(Number(i.quantity ?? 1) || 1))),
      }))
      const itemInputs: Record<string, { target_account?: string; renew_subscription_id?: string }> = {}
      for (const i of items) {
        const target = i.target_account ? String(i.target_account).trim() : buyerEmail
        if (target || i.renew_subscription_id) {
          itemInputs[String(i.variant_id)] = {
            target_account: target,
            renew_subscription_id: i.renew_subscription_id ? String(i.renew_subscription_id).trim() : undefined,
          }
        }
      }

      const result = await sql.begin(async (tx) => {
        if (user) {
          await tx`SELECT set_config('request.jwt.claim.sub', ${user.id}, true)`
          await tx`SELECT set_config('request.jwt.claim.role', 'authenticated', true)`
        }
        const [row] = await tx<{ res: Record<string, unknown> }[]>`
          SELECT commerce.create_checkout_order(
            ${sql.json(rpcItems as any)},
            ${paymentMethod}::varchar,
            ${user?.defaultTenantId ?? null}::uuid,
            ${gatewayCode}::varchar,
            ${buyerEmail}::varchar,
            ${body.idempotency_key ? String(body.idempotency_key) : null}::varchar
          ) AS res
        `
        const resObj = row.res
        const orderObj = resObj.order as { id: string; metadata?: Record<string, unknown> }
        const mergedMeta = {
          ...(orderObj.metadata ?? {}),
          item_inputs: itemInputs,
        }
        await tx`
          UPDATE commerce.orders
          SET metadata = ${sql.json(mergedMeta as any)},
              notes = ${body.notes ? String(body.notes).slice(0, 500) : null},
              buyer_user_id = COALESCE(buyer_user_id, ${user?.id ?? null}::uuid)
          WHERE id = ${orderObj.id}
        `

        // Apply best single discount (server-controlled reseller % OR valid coupon) on pending VND orders
        const ordAny = resObj.order as {
          id: string
          status: string
          subtotal_credits?: number
          total_credits: number
          discount_credits?: number
          payment_intent_id?: string | null
          metadata?: Record<string, unknown>
        }
        const piAny = resObj.payment_intent as {
          id?: string
          pay_currency?: string
          pay_amount?: number
          checkout_payload?: Record<string, unknown>
        } | null
        const requestedCoupon = body.coupon_code ? String(body.coupon_code).trim().toUpperCase().slice(0, 40) : ""
        if (ordAny.status === "pending_payment" && piAny?.id && piAny.pay_currency === "VND") {
          const subtotal = Number(ordAny.subtotal_credits ?? ordAny.total_credits)
          const resellerDiscount =
            user?.storeRole === "reseller" && user.discountPercent > 0
              ? Math.floor((subtotal * user.discountPercent) / 100)
              : 0

          let couponRow: { id: string; code: string; discount_type: string; discount_value: number; min_order_credits: number; max_uses: number | null; used_count: number; expires_at: string | null; is_active: boolean } | null = null
          let couponDiscount = 0
          if (requestedCoupon) {
            const [c] = await tx<typeof couponRow[]>`
              SELECT id, code, discount_type, discount_value, min_order_credits, max_uses, used_count, expires_at, is_active
              FROM commerce.coupons WHERE UPPER(code) = ${requestedCoupon} FOR UPDATE
            `
            if (
              c &&
              c.is_active &&
              (!c.expires_at || new Date(c.expires_at) > new Date()) &&
              (c.max_uses === null || c.used_count < c.max_uses) &&
              subtotal >= Number(c.min_order_credits)
            ) {
              couponRow = c
              const rawC =
                c.discount_type === "percent"
                  ? Math.floor((subtotal * Math.min(80, Number(c.discount_value))) / 100)
                  : Math.min(subtotal, Number(c.discount_value))
              couponDiscount = Math.max(0, Math.min(subtotal - 1, rawC))
            }
          }

          let appliedDiscount = 0
          let discountSource: Record<string, unknown> = {}
          if (couponRow && couponDiscount >= resellerDiscount && couponDiscount > 0) {
            appliedDiscount = couponDiscount
            discountSource = { coupon_code: couponRow.code, discount_source: "coupon" }
            await tx`UPDATE commerce.coupons SET used_count = used_count + 1, updated_at = timezone('utc'::text, now()) WHERE id = ${couponRow.id}`
          } else if (resellerDiscount > 0) {
            appliedDiscount = Math.min(subtotal - 1, resellerDiscount)
            discountSource = { reseller_discount_percent: user?.discountPercent ?? 0, discount_source: "reseller" }
          }

          if (appliedDiscount > 0) {
            const netCredits = Math.max(1, subtotal - appliedDiscount)
            const netVnd = netCredits * 1000
            const nextCp = { ...(piAny.checkout_payload ?? {}), pay_amount: netVnd }
            if (typeof nextCp.qr_image_url === "string") {
              nextCp.qr_image_url = nextCp.qr_image_url.replace(/amount=\d+/, `amount=${netVnd}`)
            }
            const nextMeta = { ...mergedMeta, ...discountSource }
            await tx`
              UPDATE commerce.orders
              SET discount_credits = ${appliedDiscount}, total_credits = ${netCredits}, metadata = ${sql.json(nextMeta as any)}
              WHERE id = ${ordAny.id}
            `
            await tx`
              UPDATE billing.payment_intents
              SET amount_credits = ${netCredits}, pay_amount = ${netVnd}, checkout_payload = ${sql.json(nextCp as any)}
              WHERE id = ${piAny.id}::uuid
            `
            ordAny.discount_credits = appliedDiscount
            ordAny.total_credits = netCredits
            ordAny.metadata = nextMeta
            piAny.pay_amount = netVnd
            piAny.checkout_payload = nextCp
          }
        }

        return resObj
      })

      const orderObj = result.order as { id: string; order_code: string; status: string; total_credits: number }
      const intentObj = result.payment_intent as { transfer_code?: string } | null
      let subsCreated = 0
      if (orderObj.status === "completed") subsCreated = await syncSubscriptionsForOrder(orderObj.id)

      const fulfillment = result.fulfillment as { deliveries?: Record<string, unknown>[] } | null
      if (fulfillment?.deliveries && Array.isArray(fulfillment.deliveries)) {
        fulfillment.deliveries = await Promise.all(fulfillment.deliveries.map(decryptDeliveryRecord))
      }

      const targets = Object.values(itemInputs).map((x) => x.target_account).filter(Boolean).join(", ")
      await sendTelegram(
        "notification",
        `<b>🛒 Đơn hàng mới: ${escapeHtml(orderObj.order_code)}</b>\n` +
          `Khách: ${escapeHtml(buyerEmail)}\n` +
          `Tổng: <b>${Number(orderObj.total_credits)} Xu (${formatVnd(Number(orderObj.total_credits))})</b>\n` +
          `Cổng: <code>${escapeHtml(paymentMethod)}</code> | Trạng thái: <b>${escapeHtml(orderObj.status)}</b>\n` +
          (intentObj?.transfer_code ? `Mã CK: <code>${escapeHtml(intentObj.transfer_code)}</code>\n` : "") +
          (targets ? `TK kích hoạt: <code>${escapeHtml(targets)}</code>\n` : "") +
          (subsCreated > 0 ? `⏳ Đã tạo <b>${subsCreated}</b> gói chờ kích hoạt tại /admin\n` : "") +
          `Quản trị: https://store.tuquet.com/admin`,
      )

      return json(req, result, 201)
    }

    // -------------------------------------------------------------------------
    // Guest Order Lookup
    // -------------------------------------------------------------------------
    if (method === "POST" && route === "/orders/lookup") {
      if (isRateLimited(req, "lookup", 20, 60_000)) {
        return errRes(req, "Bạn tra cứu quá nhanh. Vui lòng thử lại sau 1 phút.", 429)
      }
      const body = await req.json()
      const orderCode = String(body.order_code ?? "").trim().toUpperCase().slice(0, 40)
      const claimToken = String(body.claim_token ?? "").trim().slice(0, 128)
      if (!orderCode || !claimToken) return errRes(req, "Cần nhập đủ Mã đơn hàng và Claim Token.")

      const [row] = await sql<{ res: Record<string, unknown> }[]>`
        SELECT commerce.get_guest_order_deliveries(${orderCode}::varchar, ${claimToken}::varchar) AS res
      `
      const data = row.res as {
        order: Record<string, unknown>
        items: Record<string, unknown>[]
        deliveries: Record<string, unknown>[]
      }
      data.deliveries = await Promise.all((data.deliveries ?? []).map(decryptDeliveryRecord))
      let paymentIntent = null
      if (data.order?.payment_intent_id) {
        const [pi] = await sql`
          SELECT id, gateway_id, status, transfer_code, pay_amount, pay_currency, checkout_payload, paid_at
          FROM billing.payment_intents WHERE id = ${String(data.order.payment_intent_id)}
        `
        paymentIntent = pi ?? null
      }
      const subs = await sql`
        SELECT id, product_name, variant_name, target_account, duration_months, status, started_at, expires_at
        FROM commerce.customer_subscriptions WHERE last_order_id = ${String(data.order.id)}
      `
      return json(req, { ...data, payment_intent: paymentIntent, subscriptions: subs })
    }

    // -------------------------------------------------------------------------
    // Authenticated Customer Routes
    // -------------------------------------------------------------------------
    if (method === "GET" && route === "/me") {
      const user = await getAuthUser(req)
      if (!user) return errRes(req, "Unauthorized", 401)
      const [profile] = await sql`SELECT id, email, full_name, avatar_url FROM public.profiles WHERE id = ${user.id}`
      const wallets = user.defaultTenantId
        ? await sql`
            SELECT w.tenant_id, t.name AS tenant_name, w.balance_credits, w.total_topped_up_credits, w.total_spent_credits
            FROM billing.wallets w JOIN public.tenants t ON t.id = w.tenant_id
            WHERE w.tenant_id IN (SELECT tenant_id FROM public.tenant_members WHERE user_id = ${user.id} AND status = 'active')
          `
        : []
      return json(req, {
        user: { id: user.id, email: user.email },
        profile: profile ?? null,
        store_role: user.storeRole,
        is_admin: user.isAdmin,
        is_staff: user.isStaff,
        discount_percent: user.discountPercent,
        permissions: user.permissions,
        default_tenant_id: user.defaultTenantId,
        wallets: wallets.map((w) => ({
          ...w,
          balance_credits: Number(w.balance_credits),
          total_topped_up_credits: Number(w.total_topped_up_credits),
          total_spent_credits: Number(w.total_spent_credits),
        })),
      })
    }

    if (method === "GET" && route === "/me/orders") {
      const user = await getAuthUser(req)
      if (!user) return errRes(req, "Unauthorized", 401)
      const orders = await sql`
        SELECT o.id, o.order_code, o.buyer_email, o.payment_method, o.payment_intent_id,
               o.total_credits, o.status, o.metadata, o.paid_at, o.fulfilled_at, o.created_at,
               pi.transfer_code, pi.status AS intent_status, pi.pay_amount, pi.pay_currency, pi.checkout_payload
        FROM commerce.orders o
        LEFT JOIN billing.payment_intents pi ON pi.id = o.payment_intent_id
        WHERE o.buyer_user_id = ${user.id} OR LOWER(o.buyer_email) = LOWER(${user.email})
        ORDER BY o.created_at DESC LIMIT 50
      `
      const orderIds = orders.map((o) => o.id)
      const items = orderIds.length
        ? await sql`SELECT * FROM commerce.order_items WHERE order_id = ANY(${orderIds}::uuid[]) ORDER BY created_at ASC`
        : []
      const deliveriesRaw = orderIds.length
        ? await sql`SELECT * FROM commerce.order_deliveries WHERE order_id = ANY(${orderIds}::uuid[]) ORDER BY created_at ASC`
        : []
      const deliveries = await Promise.all(deliveriesRaw.map((d) => decryptDeliveryRecord(d as Record<string, unknown>)))
      return json(req, {
        orders: orders.map((o) => ({
          ...o,
          total_credits: Number(o.total_credits),
          items: items.filter((i) => i.order_id === o.id),
          deliveries: deliveries.filter((d) => d.order_id === o.id),
        })),
      })
    }

    if (method === "GET" && route === "/me/subscriptions") {
      const user = await getAuthUser(req)
      if (!user) return errRes(req, "Unauthorized", 401)
      const subs = await sql`
        SELECT id, product_id, variant_id, product_name, variant_name, target_account,
               duration_months, status, started_at, expires_at, last_order_code, created_at
        FROM commerce.customer_subscriptions
        WHERE buyer_user_id = ${user.id} OR LOWER(buyer_email) = LOWER(${user.email})
        ORDER BY created_at DESC
      `
      return json(req, { subscriptions: subs })
    }

    // -------------------------------------------------------------------------
    // Admin / Merchant Routes (RBAC enforced via app_metadata)
    // -------------------------------------------------------------------------
    if (route.startsWith("/admin/")) {
      const user = await getAuthUser(req)
      if (!user) return errRes(req, "Unauthorized", 401)
      if (!user.isStaff) return errRes(req, "Forbidden: Yêu cầu quyền Admin hoặc Merchant", 403)

      // Strict admin-only sections: payments/bank accounts & user/role management
      if ((route.startsWith("/admin/payments") || route.startsWith("/admin/users")) && !user.isAdmin) {
        return errRes(req, "Forbidden: Chỉ Quản trị viên (admin) mới được truy cập mục này", 403)
      }

      // Media upload -> Supabase public bucket `store-media`
      if (method === "POST" && route === "/admin/media/upload") {
        const b = await req.json()
        const filename = String(b.filename ?? "image.jpg")
        const contentType = String(b.content_type ?? "image/jpeg")
        const dataB64 = String(b.data_base64 ?? "")
        if (!contentType.startsWith("image/")) return errRes(req, "Chỉ hỗ trợ định dạng ảnh (PNG, JPG, WEBP, GIF).")
        if (!dataB64) return errRes(req, "Không có dữ liệu ảnh.")

        const cleanB64 = dataB64.includes(",") ? dataB64.split(",")[1] : dataB64
        const bytes = fromB64(cleanB64)
        if (bytes.byteLength > 5 * 1024 * 1024) return errRes(req, "Dung lượng ảnh vượt quá 5MB.")

        const ext = safeFileExt(filename, contentType)
        const folder = b.folder === "hero" ? "hero" : "products"
        const objectPath = `${folder}/${crypto.randomUUID()}.${ext}`

        const { error: upErr } = await supabaseAdmin.storage
          .from("store-media")
          .upload(objectPath, bytes, { contentType, cacheControl: "31536000", upsert: false })
        if (upErr) return errRes(req, `Upload lỗi: ${upErr.message}`, 500)

        const { data: pub } = supabaseAdmin.storage.from("store-media").getPublicUrl(objectPath)
        return json(req, { ok: true, path: objectPath, url: pub.publicUrl }, 201)
      }

      // Overview + setup checklist status
      if (method === "GET" && route === "/admin/overview") {
        const [stats] = await sql`
          SELECT
            (SELECT count(*)::int FROM commerce.orders) AS total_orders,
            (SELECT count(*)::int FROM commerce.orders WHERE status IN ('pending_payment', 'manual_review')) AS pending_orders,
            (SELECT COALESCE(sum(total_credits), 0)::bigint FROM commerce.orders WHERE status = 'completed') AS revenue_credits,
            (SELECT count(*)::int FROM commerce.customer_subscriptions WHERE status = 'pending_provision') AS pending_subscriptions,
            (SELECT count(*)::int FROM commerce.customer_subscriptions WHERE status = 'expiring_soon') AS expiring_subscriptions,
            (SELECT count(*)::int FROM commerce.product_variants WHERE stock_mode = 'serialized' AND is_active = TRUE AND available_stock < 5) AS low_stock_variants,
            (SELECT count(*)::int FROM commerce.stock_items WHERE status = 'available') AS available_keys,
            (SELECT count(*)::int FROM commerce.products WHERE is_active = TRUE AND (thumbnail_url IS NULL OR thumbnail_url = '')) AS products_missing_image,
            (SELECT EXISTS(SELECT 1 FROM billing.bank_receiving_accounts WHERE is_active = TRUE AND account_no = '0000123456789')) AS has_demo_bank_account,
            (SELECT count(*)::int FROM billing.payment_gateways WHERE id = 'stripe_card' AND is_active = TRUE) AS mock_stripe_active
        `
        const [profit] = await sql`
          SELECT
            COALESCE(sum(oi.total_price_credits), 0)::bigint AS rev,
            COALESCE(sum(COALESCE((pv.fulfillment_payload->>'cost_credits')::bigint, 0) * oi.quantity), 0)::bigint AS cost
          FROM commerce.order_items oi
          JOIN commerce.orders o ON o.id = oi.order_id
          JOIN commerce.product_variants pv ON pv.id = oi.variant_id
          WHERE o.status = 'completed'
        `
        return json(req, {
          ...stats,
          revenue_credits: Number(stats.revenue_credits),
          estimated_profit_credits: Number(profit.rev) - Number(profit.cost),
          vault_encrypted: Boolean(VAULT_ENCRYPTION_KEY && VAULT_ENCRYPTION_KEY.length >= 64),
          telegram_configured: Boolean(TELEGRAM_BOT_TOKEN && TELEGRAM_NOTIFICATION_CHAT_ID),
          resend_configured: Boolean(RESEND_API_KEY),
          sepay_configured: Boolean(SEPAY_WEBHOOK_KEY),
        })
      }

      // Admin Catalog
      if (method === "GET" && route === "/admin/catalog") {
        const categories = await sql`SELECT * FROM commerce.categories ORDER BY sort_order ASC, name ASC`
        const products = await sql`
          SELECT p.*, c.name AS category_name, c.slug AS category_slug
          FROM commerce.products p
          LEFT JOIN commerce.categories c ON c.id = p.category_id
          ORDER BY p.sort_order ASC, p.created_at DESC
        `
        const variants = await sql`SELECT * FROM commerce.product_variants ORDER BY sort_order ASC, sku ASC`
        return json(req, {
          categories,
          products: products.map((p) => ({
            ...p,
            variants: variants
              .filter((v) => v.product_id === p.id)
              .map((v) => ({
                ...v,
                price_credits: Number(v.price_credits),
                compare_at_credits: v.compare_at_credits ? Number(v.compare_at_credits) : null,
              })),
          })),
        })
      }

      // Categories CRUD
      if (method === "POST" && route === "/admin/categories") {
        const b = await req.json()
        const [cat] = await sql`
          INSERT INTO commerce.categories (slug, name, description, sort_order, is_active)
          VALUES (${String(b.slug).trim().toLowerCase()}, ${String(b.name).trim()}, ${b.description ?? null}, ${Number(b.sort_order ?? 10)}, TRUE)
          RETURNING *
        `
        return json(req, { category: cat }, 201)
      }

      if (method === "PATCH" && /^\/admin\/categories\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [cat] = await sql`
          UPDATE commerce.categories
          SET name = COALESCE(${b.name ?? null}, name),
              description = COALESCE(${b.description ?? null}, description),
              sort_order = COALESCE(${b.sort_order !== undefined ? Number(b.sort_order) : null}, sort_order),
              is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        return json(req, { category: cat })
      }

      // Create product
      if (method === "POST" && route === "/admin/products") {
        const b = await req.json()
        const mode = b.delivery_mode ?? "subscription_months"
        const productType = mode === "license_key" ? "serial_stock" : "digital_file"
        const config = {
          ...(typeof b.fulfillment_config === "object" && b.fulfillment_config ? b.fulfillment_config : {}),
          delivery_mode: mode,
          requires_input: Boolean(b.requires_input ?? mode === "subscription_months"),
          input_label: b.input_label ?? (mode === "subscription_months" ? "Email / Tài khoản nhận gói" : null),
          input_placeholder: b.input_placeholder ?? "vd: email@congty.com",
          is_perpetual: Boolean(b.is_perpetual ?? mode === "license_key"),
          badge: b.badge ?? null,
          warranty_note: b.warranty_note ?? null,
          gallery: Array.isArray(b.gallery) ? b.gallery : [],
          highlights: Array.isArray(b.highlights) ? b.highlights : [],
          activation_guide: Array.isArray(b.activation_guide) ? b.activation_guide : [],
          faqs: Array.isArray(b.faqs) ? b.faqs : [],
        }
        const [p] = await sql`
          INSERT INTO commerce.products (category_id, slug, name, short_description, description, product_type, visibility, is_active, thumbnail_url, tags, fulfillment_config, sort_order)
          VALUES (
            ${b.category_id}, ${String(b.slug).trim().toLowerCase()}, ${String(b.name).trim()},
            ${b.short_description ?? null}, ${b.description ?? null},
            ${productType}, ${b.visibility === "tenant_only" ? "tenant_only" : "public"},
            ${b.is_active !== false}, ${b.thumbnail_url ?? null},
            ${Array.isArray(b.tags) ? b.tags : []},
            ${sql.json(config as any)}, ${Number(b.sort_order ?? 10)}
          )
          RETURNING *
        `
        return json(req, { product: p }, 201)
      }

      // Full Update product
      if (method === "PATCH" && /^\/admin\/products\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [existing] = await sql<{ fulfillment_config: Record<string, unknown>; product_type: string }[]>`
          SELECT fulfillment_config, product_type FROM commerce.products WHERE id = ${id}
        `
        if (!existing) return errRes(req, "Không tìm thấy sản phẩm.", 404)

        const mergedConfig = {
          ...(existing.fulfillment_config ?? {}),
          ...(typeof b.fulfillment_config === "object" && b.fulfillment_config ? b.fulfillment_config : {}),
          ...(b.delivery_mode !== undefined ? { delivery_mode: b.delivery_mode } : {}),
          ...(b.requires_input !== undefined ? { requires_input: Boolean(b.requires_input) } : {}),
          ...(b.input_label !== undefined ? { input_label: b.input_label } : {}),
          ...(b.input_placeholder !== undefined ? { input_placeholder: b.input_placeholder } : {}),
          ...(b.is_perpetual !== undefined ? { is_perpetual: Boolean(b.is_perpetual) } : {}),
          ...(b.badge !== undefined ? { badge: b.badge || null } : {}),
          ...(b.warranty_note !== undefined ? { warranty_note: b.warranty_note || null } : {}),
          ...(Array.isArray(b.gallery) ? { gallery: b.gallery } : {}),
          ...(Array.isArray(b.highlights) ? { highlights: b.highlights } : {}),
          ...(Array.isArray(b.activation_guide) ? { activation_guide: b.activation_guide } : {}),
          ...(Array.isArray(b.faqs) ? { faqs: b.faqs } : {}),
        }

        const nextMode = String(mergedConfig.delivery_mode ?? "")
        const nextType =
          b.delivery_mode !== undefined
            ? nextMode === "license_key"
              ? "serial_stock"
              : "digital_file"
            : existing.product_type

        const [p] = await sql`
          UPDATE commerce.products
          SET category_id = COALESCE(${b.category_id ?? null}, category_id),
              slug = COALESCE(${b.slug ? String(b.slug).trim().toLowerCase() : null}, slug),
              name = COALESCE(${b.name !== undefined ? String(b.name).trim() : null}, name),
              short_description = ${b.short_description !== undefined ? b.short_description : sql`short_description`},
              description = ${b.description !== undefined ? b.description : sql`description`},
              thumbnail_url = ${b.thumbnail_url !== undefined ? (b.thumbnail_url || null) : sql`thumbnail_url`},
              visibility = COALESCE(${b.visibility === "tenant_only" || b.visibility === "public" ? b.visibility : null}, visibility),
              is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              tags = ${Array.isArray(b.tags) ? b.tags : sql`tags`},
              sort_order = COALESCE(${b.sort_order !== undefined ? Number(b.sort_order) : null}, sort_order),
              product_type = ${nextType}::commerce.product_type,
              fulfillment_config = ${sql.json(mergedConfig as any)},
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        return json(req, { product: p })
      }

      // Delete or soft-archive product
      if (method === "DELETE" && /^\/admin\/products\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const [{ used }] = await sql<{ used: number }[]>`
          SELECT count(*)::int AS used FROM commerce.order_items WHERE product_id = ${id}
        `
        if (used > 0) {
          await sql`UPDATE commerce.products SET is_active = FALSE, updated_at = timezone('utc'::text, now()) WHERE id = ${id}`
          return json(req, { ok: true, archived: true, message: "Sản phẩm đã có đơn hàng nên được chuyển sang Ẩn (an toàn dữ liệu)." })
        }
        await sql`DELETE FROM commerce.customer_subscriptions WHERE product_id = ${id}`
        await sql`DELETE FROM commerce.products WHERE id = ${id}`
        return json(req, { ok: true, deleted: true })
      }

      // Variants CRUD
      if (method === "POST" && route === "/admin/variants") {
        const b = await req.json()
        const mode = b.delivery_mode ?? "subscription_months"
        const payload = {
          delivery_mode: mode,
          duration_months: b.duration_months ? Number(b.duration_months) : null,
          is_perpetual: Boolean(b.is_perpetual ?? mode === "license_key"),
          cost_credits: Number(b.cost_credits ?? 0),
          warranty_days: Number(b.warranty_days ?? 0),
        }
        const [v] = await sql`
          INSERT INTO commerce.product_variants (product_id, sku, name, price_credits, compare_at_credits, stock_mode, min_qty, max_qty, fulfillment_payload, is_active, sort_order)
          VALUES (
            ${b.product_id}, ${String(b.sku).trim().toUpperCase()}, ${String(b.name).trim()},
            ${Number(b.price_credits)}, ${b.compare_at_credits ? Number(b.compare_at_credits) : null},
            ${mode === "license_key" ? "serialized" : "unlimited"},
            1, ${Number(b.max_qty ?? 20)},
            ${sql.json(payload as any)}, TRUE, ${Number(b.sort_order ?? 1)}
          )
          RETURNING *
        `
        return json(req, { variant: v }, 201)
      }

      if (method === "PATCH" && /^\/admin\/variants\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [existing] = await sql<{ fulfillment_payload: Record<string, unknown>; stock_mode: string }[]>`
          SELECT fulfillment_payload, stock_mode FROM commerce.product_variants WHERE id = ${id}
        `
        if (!existing) return errRes(req, "Variant not found", 404)
        const mergedPayload = {
          ...(existing.fulfillment_payload ?? {}),
          ...(b.delivery_mode !== undefined ? { delivery_mode: b.delivery_mode } : {}),
          ...(b.cost_credits !== undefined ? { cost_credits: Number(b.cost_credits) } : {}),
          ...(b.warranty_days !== undefined ? { warranty_days: Number(b.warranty_days) } : {}),
          ...(b.duration_months !== undefined ? { duration_months: b.duration_months ? Number(b.duration_months) : null } : {}),
          ...(b.is_perpetual !== undefined ? { is_perpetual: Boolean(b.is_perpetual) } : {}),
        }
        const nextStockMode = b.stock_mode ?? existing.stock_mode
        const [v] = await sql`
          UPDATE commerce.product_variants
          SET sku = COALESCE(${b.sku ? String(b.sku).trim().toUpperCase() : null}, sku),
              name = COALESCE(${b.name !== undefined ? String(b.name).trim() : null}, name),
              price_credits = COALESCE(${b.price_credits !== undefined ? Number(b.price_credits) : null}, price_credits),
              compare_at_credits = ${b.compare_at_credits !== undefined ? (b.compare_at_credits ? Number(b.compare_at_credits) : null) : sql`compare_at_credits`},
              stock_mode = ${nextStockMode},
              is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              sort_order = COALESCE(${b.sort_order !== undefined ? Number(b.sort_order) : null}, sort_order),
              fulfillment_payload = ${sql.json(mergedPayload as any)},
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        return json(req, { variant: v })
      }

      if (method === "DELETE" && /^\/admin\/variants\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const [{ used }] = await sql<{ used: number }[]>`
          SELECT count(*)::int AS used FROM commerce.order_items WHERE variant_id = ${id}
        `
        if (used > 0) {
          await sql`UPDATE commerce.product_variants SET is_active = FALSE WHERE id = ${id}`
          return json(req, { ok: true, archived: true })
        }
        await sql`DELETE FROM commerce.product_variants WHERE id = ${id}`
        return json(req, { ok: true, deleted: true })
      }

      // Admin Payments Management
      if (method === "GET" && route === "/admin/payments") {
        const gateways = await sql`
          SELECT id, name, channel, driver, currency, rate_per_credit, public_config, is_active, sort_order
          FROM billing.payment_gateways ORDER BY sort_order ASC, id ASC
        `
        const bankAccounts = await sql`
          SELECT id, bank_bin, bank_name, account_no, account_name, qr_template,
                 daily_limit_vnd, current_daily_total, priority, is_active, status,
                 (account_no = '0000123456789') AS is_demo
          FROM billing.bank_receiving_accounts
          ORDER BY priority ASC, created_at ASC
        `
        return json(req, {
          gateways,
          bank_accounts: bankAccounts.map((a) => ({
            ...a,
            daily_limit_vnd: Number(a.daily_limit_vnd),
            current_daily_total: Number(a.current_daily_total),
          })),
          sepay_configured: Boolean(SEPAY_WEBHOOK_KEY),
          webhook_url: `${SUPABASE_URL}/functions/v1/store-api/webhooks/sepay`,
        })
      }

      if (method === "PATCH" && /^\/admin\/payments\/gateways\/[a-z0-9_]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [existing] = await sql<{ public_config: Record<string, unknown> }[]>`
          SELECT public_config FROM billing.payment_gateways WHERE id = ${id}
        `
        if (!existing) return errRes(req, "Gateway not found", 404)
        const mergedCfg =
          typeof b.public_config === "object" && b.public_config
            ? { ...(existing.public_config ?? {}), ...b.public_config }
            : existing.public_config
        const [gw] = await sql`
          UPDATE billing.payment_gateways
          SET name = COALESCE(${b.name ?? null}, name),
              is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              sort_order = COALESCE(${b.sort_order !== undefined ? Number(b.sort_order) : null}, sort_order),
              public_config = ${sql.json(mergedCfg as any)},
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        return json(req, { gateway: gw })
      }

      if (method === "POST" && route === "/admin/payments/bank-accounts") {
        const b = await req.json()
        const accId = String(b.id || `bank_${Date.now()}`).trim().toLowerCase().replace(/[^a-z0-9_]/g, "_")
        const [acc] = await sql`
          INSERT INTO billing.bank_receiving_accounts (id, bank_bin, bank_name, account_no, account_name, qr_template, daily_limit_vnd, priority, is_active, status)
          VALUES (
            ${accId}, ${String(b.bank_bin).trim()}, ${String(b.bank_name).trim()},
            ${String(b.account_no).trim()}, ${String(b.account_name).trim().toUpperCase()},
            ${b.qr_template ?? "compact2"}, ${Number(b.daily_limit_vnd ?? 300000000)},
            ${Number(b.priority ?? 1)}, ${b.is_active !== false}, 'active'
          )
          RETURNING *
        `
        return json(req, { bank_account: acc }, 201)
      }

      if (method === "PATCH" && /^\/admin\/payments\/bank-accounts\/[a-z0-9_-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [acc] = await sql`
          UPDATE billing.bank_receiving_accounts
          SET bank_bin = COALESCE(${b.bank_bin ? String(b.bank_bin).trim() : null}, bank_bin),
              bank_name = COALESCE(${b.bank_name ? String(b.bank_name).trim() : null}, bank_name),
              account_no = COALESCE(${b.account_no ? String(b.account_no).trim() : null}, account_no),
              account_name = COALESCE(${b.account_name ? String(b.account_name).trim().toUpperCase() : null}, account_name),
              daily_limit_vnd = COALESCE(${b.daily_limit_vnd !== undefined ? Number(b.daily_limit_vnd) : null}, daily_limit_vnd),
              priority = COALESCE(${b.priority !== undefined ? Number(b.priority) : null}, priority),
              is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              status = COALESCE(${b.status ?? null}, status),
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        return json(req, { bank_account: acc })
      }

      if (method === "DELETE" && /^\/admin\/payments\/bank-accounts\/[a-z0-9_-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        await sql`DELETE FROM billing.bank_receiving_accounts WHERE id = ${id}`
        return json(req, { ok: true })
      }

      // Orders
      if (method === "GET" && route === "/admin/orders") {
        const orders = await sql`
          SELECT o.*, pi.transfer_code, pi.status AS intent_status, pi.pay_amount, pi.pay_currency
          FROM commerce.orders o
          LEFT JOIN billing.payment_intents pi ON pi.id = o.payment_intent_id
          ORDER BY o.created_at DESC LIMIT 100
        `
        const ids = orders.map((o) => o.id)
        const items = ids.length ? await sql`SELECT * FROM commerce.order_items WHERE order_id = ANY(${ids}::uuid[])` : []
        const deliveriesRaw = ids.length ? await sql`SELECT * FROM commerce.order_deliveries WHERE order_id = ANY(${ids}::uuid[])` : []
        const deliveries = await Promise.all(deliveriesRaw.map((d) => decryptDeliveryRecord(d as Record<string, unknown>)))
        return json(req, {
          orders: orders.map((o) => ({
            ...o,
            total_credits: Number(o.total_credits),
            items: items.filter((i) => i.order_id === o.id),
            deliveries: deliveries.filter((d) => d.order_id === o.id),
          })),
        })
      }

      // Confirm payment
      if (method === "POST" && /^\/admin\/orders\/[0-9a-f-]+\/confirm-payment$/i.test(route)) {
        const orderId = route.split("/")[3]
        const [order] = await sql<{ id: string; order_code: string; payment_intent_id: string | null; buyer_email: string | null; total_credits: number }[]>`
          SELECT id, order_code, payment_intent_id, buyer_email, total_credits FROM commerce.orders WHERE id = ${orderId}
        `
        if (!order) return errRes(req, "Order not found", 404)
        if (!order.payment_intent_id) return errRes(req, "Order has no payment_intent", 400)

        const [settled] = await sql<{ res: Record<string, unknown> }[]>`
          SELECT billing.settle_payment_intent(
            ${order.payment_intent_id}::uuid, NULL, ${"manual_admin_" + Date.now()}, NULL,
            ${sql.json({ approved_by: user.email } as any)}, TRUE
          ) AS res
        `
        const subsCreated = await syncSubscriptionsForOrder(order.id)
        const deliveriesRaw = await sql`SELECT * FROM commerce.order_deliveries WHERE order_id = ${order.id}`
        const deliveries = await Promise.all(deliveriesRaw.map((d) => decryptDeliveryRecord(d as Record<string, unknown>)))

        await sendTelegram(
          "notification",
          `<b>✅ Đã duyệt thanh toán: ${escapeHtml(order.order_code)}</b>\n` +
            `Admin: ${escapeHtml(user.email)}\nKhách: ${escapeHtml(order.buyer_email ?? "")} | ${Number(order.total_credits)} Xu\n` +
            `Đã giao: <b>${deliveries.length}</b> mục | Tạo/gia hạn gói: <b>${subsCreated}</b>`,
        )

        const keyLines = deliveries
          .filter((d) => d.delivery_type === "serial_stock")
          .map((d) => (d.delivered_payload as Record<string, unknown>)?.secret_payload)
          .filter(Boolean) as string[]
        if (keyLines.length > 0 && order.buyer_email) {
          await sendEmail(
            order.buyer_email,
            `[Operon Store] Giao hàng đơn ${order.order_code}`,
            `<h3>Cảm ơn bạn đã đặt hàng tại Operon Store!</h3><p>Mã đơn: <strong>${escapeHtml(order.order_code)}</strong></p><pre style="background:#18181b;color:#f4f4f5;padding:12px;border-radius:8px;">${keyLines.map(escapeHtml).join("\n")}</pre>`,
          )
        }
        return json(req, { ok: true, settled: settled.res, subscriptions_synced: subsCreated, deliveries })
      }

      // Warranty replace key
      if (method === "POST" && /^\/admin\/orders\/[0-9a-f-]+\/replace-key$/i.test(route)) {
        const orderId = route.split("/")[3]
        const b = await req.json()
        const deliveryId = String(b.delivery_id ?? "")
        if (!deliveryId) return errRes(req, "Thiếu delivery_id")

        const [delivery] = await sql<{ id: string; order_id: string; order_item_id: string; stock_item_id: string | null }[]>`
          SELECT id, order_id, order_item_id, stock_item_id FROM commerce.order_deliveries
          WHERE id = ${deliveryId} AND order_id = ${orderId}
        `
        if (!delivery) return errRes(req, "Không tìm thấy bản giao hàng.", 404)
        const [item] = await sql<{ variant_id: string }[]>`SELECT variant_id FROM commerce.order_items WHERE id = ${delivery.order_item_id}`
        const [order] = await sql<{ order_code: string; buyer_email: string | null }[]>`SELECT order_code, buyer_email FROM commerce.orders WHERE id = ${orderId}`

        const replacement = await sql.begin(async (tx) => {
          const [nextKey] = await tx<{ id: string; secret_payload: string; public_hint: string }[]>`
            SELECT id, secret_payload, public_hint FROM commerce.stock_items
            WHERE variant_id = ${item.variant_id} AND status = 'available'
            ORDER BY created_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED
          `
          if (!nextKey) throw new Error("Kho key không còn key trống để đổi bảo hành.")
          if (delivery.stock_item_id) {
            await tx`UPDATE commerce.stock_items SET status = 'defective', updated_at = timezone('utc'::text, now()) WHERE id = ${delivery.stock_item_id}`
          }
          await tx`UPDATE commerce.stock_items SET status = 'sold', order_item_id = ${delivery.order_item_id}, sold_at = timezone('utc'::text, now()) WHERE id = ${nextKey.id}`
          await tx`
            UPDATE commerce.order_deliveries
            SET stock_item_id = ${nextKey.id},
                delivered_payload = jsonb_build_object('secret_payload', ${nextKey.secret_payload}::text, 'public_hint', ${nextKey.public_hint}::text, 'warranty_replaced_at', timezone('utc'::text, now()))
            WHERE id = ${delivery.id}
          `
          await tx`
            UPDATE commerce.product_variants
            SET available_stock = (SELECT count(*)::int FROM commerce.stock_items WHERE variant_id = ${item.variant_id} AND status = 'available')
            WHERE id = ${item.variant_id}
          `
          return nextKey
        })

        const plain = await decryptPayload(replacement.secret_payload)
        if (order?.buyer_email) {
          await sendEmail(
            order.buyer_email,
            `[Operon Store] Bảo hành đổi key đơn ${order.order_code}`,
            `<h3>Đơn hàng ${escapeHtml(order.order_code)} đã được cấp key bảo hành mới</h3><pre style="background:#18181b;color:#f4f4f5;padding:12px;border-radius:8px;">${escapeHtml(plain)}</pre>`,
          )
        }
        await sendTelegram("notification", `<b>🔁 Đã đổi key bảo hành</b>\nĐơn: <code>${escapeHtml(order?.order_code ?? "")}</code>\nAdmin: ${escapeHtml(user.email)}`)
        return json(req, { ok: true, new_hint: replacement.public_hint })
      }

      // Vault list & bulk import
      if (method === "GET" && route === "/admin/vault") {
        const summary = await sql`
          SELECT pv.id AS variant_id, pv.sku, pv.name AS variant_name, p.name AS product_name,
                 pv.available_stock, pv.sold_count,
                 (SELECT count(*)::int FROM commerce.stock_items si WHERE si.variant_id = pv.id AND si.status = 'available') AS real_available,
                 (SELECT count(*)::int FROM commerce.stock_items si WHERE si.variant_id = pv.id AND si.status = 'sold') AS real_sold,
                 (SELECT count(*)::int FROM commerce.stock_items si WHERE si.variant_id = pv.id AND si.status = 'reserved') AS real_reserved
          FROM commerce.product_variants pv
          JOIN commerce.products p ON p.id = pv.product_id
          WHERE pv.stock_mode = 'serialized'
          ORDER BY p.name ASC, pv.sort_order ASC
        `
        const items = await sql`
          SELECT si.id, si.variant_id, pv.sku, si.batch_code, si.public_hint, si.status, si.sold_at, si.created_at,
                 (si.secret_payload LIKE 'enc:v1:%') AS is_encrypted
          FROM commerce.stock_items si
          JOIN commerce.product_variants pv ON pv.id = si.variant_id
          ORDER BY si.created_at DESC LIMIT 60
        `
        return json(req, { summary, items })
      }

      if (method === "POST" && route === "/admin/vault/import") {
        const b = await req.json()
        const variantId = String(b.variant_id ?? "").trim()
        const batchCode = b.batch_code ? String(b.batch_code).trim() : `batch-${new Date().toISOString().slice(0, 10)}`
        const lines: string[] = Array.isArray(b.lines)
          ? b.lines.map((l: unknown) => String(l ?? "").trim()).filter(Boolean)
          : String(b.raw_text ?? "").split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
        if (!variantId || lines.length === 0) return errRes(req, "Cần chọn SKU và nhập ít nhất 1 dòng key/account.")

        const [variant] = await sql<{ id: string; sku: string; name: string; product_name: string; price_credits: number }[]>`
          SELECT pv.id, pv.sku, pv.name, p.name AS product_name, pv.price_credits
          FROM commerce.product_variants pv JOIN commerce.products p ON p.id = pv.product_id WHERE pv.id = ${variantId}
        `
        if (!variant) return errRes(req, "Không tìm thấy biến thể sản phẩm.", 404)

        let imported = 0
        for (const line of lines) {
          const hint = line.length > 6 ? `${line.slice(0, 4)}***${line.slice(-2)}` : "***"
          const encrypted = await encryptPayload(line)
          await sql`
            INSERT INTO commerce.stock_items (variant_id, batch_code, secret_payload, public_hint, status, metadata)
            VALUES (${variantId}, ${batchCode}, ${encrypted}, ${hint}, 'available', ${sql.json({ encrypted: encrypted.startsWith("enc:v1:"), imported_by: user.email } as any)})
          `
          imported++
        }
        const [{ cnt }] = await sql<{ cnt: number }[]>`
          SELECT count(*)::int AS cnt FROM commerce.stock_items WHERE variant_id = ${variantId} AND status = 'available'
        `
        await sql`UPDATE commerce.product_variants SET available_stock = ${cnt}, updated_at = timezone('utc'::text, now()) WHERE id = ${variantId}`
        if (b.announce_telegram) {
          await sendTelegram(
            "announcement",
            `<b>📦 Vừa restock hàng mới!</b>\n<b>${escapeHtml(variant.product_name)} — ${escapeHtml(variant.name)}</b>\nSẵn kho: <b>${cnt}</b> | Giá: <b>${formatVnd(Number(variant.price_credits))}</b>\n👉 https://store.tuquet.com`,
          )
        }
        return json(req, { ok: true, imported, available_stock: cnt, batch_code: batchCode })
      }

      // Subscriptions
      if (method === "GET" && route === "/admin/subscriptions") {
        const subs = await sql`
          SELECT * FROM commerce.customer_subscriptions
          ORDER BY CASE status WHEN 'pending_provision' THEN 1 WHEN 'expiring_soon' THEN 2 WHEN 'active' THEN 3 WHEN 'expired' THEN 4 ELSE 5 END, created_at DESC
          LIMIT 150
        `
        return json(req, { subscriptions: subs })
      }

      if (method === "POST" && /^\/admin\/subscriptions\/[0-9a-f-]+\/activate$/i.test(route)) {
        const subId = route.split("/")[3]
        const b = await req.json().catch(() => ({}))
        const [sub] = await sql<{
          id: string; buyer_email: string; product_name: string; variant_name: string; target_account: string;
          duration_months: number; status: string; started_at: string | null; expires_at: string | null;
          last_order_id: string | null; last_order_code: string | null;
        }[]>`SELECT * FROM commerce.customer_subscriptions WHERE id = ${subId}`
        if (!sub) return errRes(req, "Không tìm thấy subscription.", 404)

        const extraMonths = Number(b.add_months ?? 0)
        const now = new Date()
        const startedAt = sub.started_at ? new Date(sub.started_at) : now
        const expiresAt = b.expires_at
          ? new Date(String(b.expires_at))
          : sub.status === "pending_provision" && !sub.expires_at
            ? addMonths(now, sub.duration_months + extraMonths)
            : addMonths(sub.expires_at && new Date(sub.expires_at) > now ? new Date(sub.expires_at) : now, extraMonths > 0 ? extraMonths : sub.duration_months)

        const [updated] = await sql`
          UPDATE commerce.customer_subscriptions
          SET status = 'active'::commerce.subscription_status,
              started_at = ${startedAt.toISOString()},
              expires_at = ${expiresAt.toISOString()},
              admin_note = COALESCE(${b.admin_note ?? null}, admin_note),
              updated_at = timezone('utc'::text, now())
          WHERE id = ${subId}
          RETURNING *
        `
        await sql`
          INSERT INTO commerce.subscription_logs (subscription_id, action, months_added, order_id, order_code, note, actor_id)
          VALUES (${subId}, 'activated', ${extraMonths}, ${sub.last_order_id}, ${sub.last_order_code}, ${b.admin_note ?? "Admin kích hoạt"}, ${user.id})
        `
        await sendTelegram(
          "notification",
          `<b>🟢 Đã kích hoạt: ${escapeHtml(sub.product_name)}</b>\nTK: <code>${escapeHtml(sub.target_account)}</code>\nHết hạn: <b>${expiresAt.toISOString().slice(0, 10)}</b>`,
        )
        if (b.send_email !== false && sub.buyer_email) {
          await sendEmail(
            sub.buyer_email,
            `[Operon Store] Gói ${sub.product_name} đã được kích hoạt`,
            `<h3>Gói dịch vụ của bạn đã sẵn sàng!</h3><p>Gói: <strong>${escapeHtml(sub.product_name)} (${escapeHtml(sub.variant_name)})</strong></p><p>Tài khoản: <code>${escapeHtml(sub.target_account)}</code></p><p>Hết hạn: <strong>${expiresAt.toISOString().slice(0, 10)}</strong></p>`,
          )
        }
        return json(req, { ok: true, subscription: updated })
      }

      // Announcement
      if (method === "POST" && route === "/admin/announce") {
        const b = await req.json()
        const message = String(b.message ?? "").trim()
        if (!message) return errRes(req, "Nội dung thông báo trống.")
        const ok = await sendTelegram("announcement", `<b>📢 Operon Store</b>\n\n${escapeHtml(message)}\n\n👉 https://store.tuquet.com`)
        return json(req, { ok })
      }

      // Users & Roles management (strictly admin only — checked above)
      if (method === "GET" && route === "/admin/users") {
        const rows = await sql`
          SELECT u.id, u.email, u.raw_app_meta_data, u.raw_user_meta_data,
                 u.created_at, u.last_sign_in_at, u.banned_until,
                 p.full_name,
                 COALESCE((
                   SELECT MAX(w.balance_credits)::bigint
                   FROM public.tenant_members tm
                   JOIN billing.wallets w ON w.tenant_id = tm.tenant_id
                   WHERE tm.user_id = u.id AND tm.status = 'active'
                 ), 0)::bigint AS wallet_balance_credits
          FROM auth.users u
          LEFT JOIN public.profiles p ON p.id = u.id
          ORDER BY u.created_at ASC
        `
        return json(req, {
          users: rows.map((r) => {
            const appMeta = (r.raw_app_meta_data ?? {}) as Record<string, unknown>
            const storeRole = parseStoreRole(appMeta)
            const isBanned = Boolean(r.banned_until && new Date(String(r.banned_until)) > new Date())
            return {
              id: r.id,
              email: r.email,
              full_name: r.full_name || (r.raw_user_meta_data as Record<string, unknown> | null)?.full_name || "",
              store_role: storeRole,
              platform_role: appMeta.platform_role ?? null,
              discount_percent: storeRole === "reseller" ? Number(appMeta.discount_percent ?? 0) : 0,
              is_banned: isBanned,
              wallet_balance_credits: Number(r.wallet_balance_credits ?? 0),
              created_at: r.created_at,
              last_sign_in_at: r.last_sign_in_at,
            }
          }),
        })
      }

      if (method === "PATCH" && /^\/admin\/users\/[0-9a-f-]+\/role$/i.test(route)) {
        const targetId = route.split("/")[3]
        const b = await req.json()
        const nextRole = String(b.store_role ?? "").toLowerCase() as StoreRole
        if (!["admin", "merchant", "reseller", "customer"].includes(nextRole)) {
          return errRes(req, "Vai trò không hợp lệ (admin, merchant, reseller, customer).")
        }
        if (targetId === user.id && nextRole !== "admin") {
          return errRes(req, "Không thể tự hạ quyền tài khoản admin đang đăng nhập.")
        }
        const rawDisc = Number(b.discount_percent ?? 0)
        const discountPercent =
          nextRole === "reseller" && Number.isFinite(rawDisc)
            ? Math.max(0, Math.min(50, Math.round(rawDisc)))
            : 0

        const { data: targetUser, error: getErr } = await supabaseAdmin.auth.admin.getUserById(targetId)
        if (getErr || !targetUser?.user) return errRes(req, "Không tìm thấy tài khoản.", 404)

        const prevMeta = (targetUser.user.app_metadata ?? {}) as Record<string, unknown>
        const nextMeta: Record<string, unknown> = {
          ...prevMeta,
          store_role: nextRole,
          platform_role: nextRole === "admin" ? "superadmin" : null,
          discount_percent: discountPercent,
        }
        if (nextRole !== "admin") delete nextMeta.platform_role

        const { error: upErr } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
          app_metadata: nextMeta,
        })
        if (upErr) return errRes(req, `Cập nhật quyền thất bại: ${upErr.message}`, 500)

        // Sync role in public.member_roles for personal tenant (best-effort)
        const roleId = DB_ROLE_IDS[nextRole]
        await sql`
          UPDATE public.member_roles mr
          SET role_id = ${roleId}
          FROM public.tenant_members tm
          WHERE mr.member_id = tm.id
            AND tm.user_id = ${targetId}
            AND tm.tenant_id = (
              SELECT tenant_id FROM public.tenant_members
              WHERE user_id = ${targetId} AND status = 'active'
              ORDER BY joined_at ASC LIMIT 1
            )
            AND mr.role_id IN (
              '00000000-0000-0000-0000-000000000010',
              '00000000-0000-0000-0000-000000000011',
              '00000000-0000-0000-0000-000000000012'
            )
        `.catch(() => {})

        return json(req, { ok: true, id: targetId, store_role: nextRole, discount_percent: discountPercent })
      }

      if (method === "POST" && /^\/admin\/users\/[0-9a-f-]+\/toggle-ban$/i.test(route)) {
        const targetId = route.split("/")[3]
        if (targetId === user.id) return errRes(req, "Không thể tự khóa tài khoản đang đăng nhập.")
        const { data: targetUser, error: getErr } = await supabaseAdmin.auth.admin.getUserById(targetId)
        if (getErr || !targetUser?.user) return errRes(req, "Không tìm thấy tài khoản.", 404)
        const currentlyBanned = Boolean(
          targetUser.user.banned_until && new Date(targetUser.user.banned_until) > new Date(),
        )
        const { error: upErr } = await supabaseAdmin.auth.admin.updateUserById(targetId, {
          ban_duration: currentlyBanned ? "none" : "876000h",
        })
        if (upErr) return errRes(req, `Cập nhật trạng thái thất bại: ${upErr.message}`, 500)
        return json(req, { ok: true, id: targetId, is_banned: !currentlyBanned })
      }

      // Coupons CRUD (admin & merchant)
      if (method === "GET" && route === "/admin/coupons") {
        const coupons = await sql`
          SELECT id, code, discount_type, discount_value, min_order_credits,
                 max_uses, used_count, expires_at, is_active, note, created_at
          FROM commerce.coupons
          ORDER BY created_at DESC
        `
        return json(req, {
          coupons: coupons.map((c) => ({
            ...c,
            discount_value: Number(c.discount_value),
            min_order_credits: Number(c.min_order_credits),
          })),
        })
      }

      if (method === "POST" && route === "/admin/coupons") {
        const b = await req.json()
        const code = String(b.code ?? "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "").slice(0, 40)
        const discountType = b.discount_type === "fixed_credits" ? "fixed_credits" : "percent"
        const rawVal = Math.floor(Number(b.discount_value ?? 0))
        if (!code || rawVal <= 0) return errRes(req, "Cần nhập mã hợp lệ và giá trị giảm > 0.")
        const discountValue = discountType === "percent" ? Math.min(80, rawVal) : rawVal
        const minOrder = Math.max(0, Math.floor(Number(b.min_order_credits ?? 0) || 0))
        const maxUses = b.max_uses ? Math.max(1, Math.floor(Number(b.max_uses))) : null
        const expiresAt = b.expires_at ? new Date(String(b.expires_at)).toISOString() : null
        const [coupon] = await sql`
          INSERT INTO commerce.coupons (code, discount_type, discount_value, min_order_credits, max_uses, expires_at, is_active, note)
          VALUES (${code}, ${discountType}, ${discountValue}, ${minOrder}, ${maxUses}, ${expiresAt}, ${b.is_active !== false}, ${b.note ? String(b.note).slice(0, 200) : null})
          RETURNING *
        `
        return json(req, {
          coupon: {
            ...coupon,
            discount_value: Number(coupon.discount_value),
            min_order_credits: Number(coupon.min_order_credits),
          },
        }, 201)
      }

      if (method === "PATCH" && /^\/admin\/coupons\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [coupon] = await sql`
          UPDATE commerce.coupons
          SET is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              note = ${b.note !== undefined ? (b.note ? String(b.note).slice(0, 200) : null) : sql`note`},
              max_uses = ${b.max_uses !== undefined ? (b.max_uses ? Math.max(1, Math.floor(Number(b.max_uses))) : null) : sql`max_uses`},
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        if (!coupon) return errRes(req, "Không tìm thấy mã giảm giá.", 404)
        return json(req, { coupon })
      }

      if (method === "DELETE" && /^\/admin\/coupons\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        await sql`DELETE FROM commerce.coupons WHERE id = ${id}`
        return json(req, { ok: true })
      }

      // Manual trigger: refresh subscription statuses & send expiring_soon reminders
      if (method === "POST" && route === "/admin/subscriptions/send-reminders") {
        const [ref] = await sql<{ res: { marked_expired: number; marked_expiring: number } }[]>`
          SELECT commerce.refresh_subscription_statuses() AS res
        `
        const expiring = await sql<{ id: string; buyer_email: string; product_name: string; variant_name: string; target_account: string; expires_at: string }[]>`
          SELECT id, buyer_email, product_name, variant_name, target_account, expires_at
          FROM commerce.customer_subscriptions
          WHERE status = 'expiring_soon'::commerce.subscription_status
          ORDER BY expires_at ASC LIMIT 50
        `
        let emailsSent = 0
        for (const s of expiring) {
          if (!s.buyer_email) continue
          const exp = new Date(s.expires_at).toISOString().slice(0, 10)
          const ok = await sendEmail(
            s.buyer_email,
            `[Operon Store] Nhắc gia hạn gói ${s.product_name} (hết hạn ${exp})`,
            `<h3 style="margin:0 0 10px;color:#fafafa;">Gói dịch vụ của bạn sắp hết hạn</h3><p>Gói <strong>${escapeHtml(s.product_name)} (${escapeHtml(s.variant_name)})</strong> cho tài khoản <code style="color:#d4d4d8;">${escapeHtml(s.target_account)}</code> sẽ hết hạn vào ngày <strong>${exp}</strong>.</p><p>Gia hạn 1 chạm ngay tại <a href="https://store.tuquet.com/account" style="color:#10b981;">store.tuquet.com/account</a> để không gián đoạn sử dụng.</p>`,
          )
          if (ok) emailsSent++
        }
        await sendTelegram(
          "notification",
          `<b>⏰ Rà soát hạn thuê bao</b>\nSắp hết hạn (≤ 3 ngày): <b>${expiring.length}</b>\nVừa chuyển hết hạn: <b>${ref?.res?.marked_expired ?? 0}</b>\nĐã gửi email nhắc: <b>${emailsSent}</b>`,
        )
        return json(req, {
          ok: true,
          marked_expired: ref?.res?.marked_expired ?? 0,
          marked_expiring: ref?.res?.marked_expiring ?? 0,
          expiring_count: expiring.length,
          emails_sent: emailsSent,
        })
      }

      return errRes(req, "Admin endpoint not found", 404)
    }

    // -------------------------------------------------------------------------
    // Scheduled Daily Digest (secured by CRON_SECRET header)
    // -------------------------------------------------------------------------
    if (method === "POST" && route === "/cron/daily-digest") {
      if (!CRON_SECRET) return errRes(req, "CRON_SECRET chưa được cấu hình", 503)
      const auth = req.headers.get("authorization") ?? ""
      if (auth !== `Bearer ${CRON_SECRET}`) return errRes(req, "Unauthorized", 401)
      const [released] = await sql<{ cnt: number }[]>`SELECT commerce.release_expired_reservations(NULL) AS cnt`
      const [ref] = await sql<{ res: { marked_expired: number; marked_expiring: number } }[]>`
        SELECT commerce.refresh_subscription_statuses() AS res
      `
      const expiring = await sql<{ buyer_email: string; product_name: string; variant_name: string; target_account: string; expires_at: string }[]>`
        SELECT buyer_email, product_name, variant_name, target_account, expires_at
        FROM commerce.customer_subscriptions
        WHERE status = 'expiring_soon'::commerce.subscription_status
        LIMIT 50
      `
      let emailsSent = 0
      for (const s of expiring) {
        if (!s.buyer_email) continue
        const exp = new Date(s.expires_at).toISOString().slice(0, 10)
        if (
          await sendEmail(
            s.buyer_email,
            `[Operon Store] Nhắc gia hạn gói ${s.product_name} (hết hạn ${exp})`,
            `<h3 style="margin:0 0 10px;color:#fafafa;">Gói dịch vụ của bạn sắp hết hạn</h3><p>Gói <strong>${escapeHtml(s.product_name)} (${escapeHtml(s.variant_name)})</strong> cho tài khoản <code>${escapeHtml(s.target_account)}</code> sẽ hết hạn vào <strong>${exp}</strong>.</p><p>Gia hạn tại <a href="https://store.tuquet.com/account" style="color:#10b981;">store.tuquet.com/account</a>.</p>`,
          )
        ) emailsSent++
      }
      await sendTelegram(
        "notification",
        `<b>🌅 Báo cáo tự động hằng ngày</b>\nKey giữ chỗ đã nhả: <b>${released?.cnt ?? 0}</b>\nGói sắp hết hạn: <b>${expiring.length}</b> (gửi ${emailsSent} mail)\nGói mới hết hạn: <b>${ref?.res?.marked_expired ?? 0}</b>`,
      )
      return json(req, { ok: true, released: released?.cnt ?? 0, expiring_count: expiring.length, emails_sent: emailsSent })
    }

    // -------------------------------------------------------------------------
    // SePay Webhook
    // -------------------------------------------------------------------------
    if (method === "POST" && route === "/webhooks/sepay") {
      if (!SEPAY_WEBHOOK_KEY) return errRes(req, "Webhook chưa cấu hình SEPAY_WEBHOOK_KEY", 503)
      const auth = req.headers.get("authorization") ?? ""
      if (auth !== `Apikey ${SEPAY_WEBHOOK_KEY}`) return errRes(req, "Invalid webhook key", 401)
      const payload = await req.json()
      const txId = String(payload.id ?? payload.referenceCode ?? "")
      const content = String(payload.content ?? payload.description ?? "")
      const amount = Number(payload.transferAmount ?? payload.amount ?? 0)
      const match = content.toUpperCase().match(/\bTQ[0-9A-F]{6}\b/)
      if (!txId || !match) return json(req, { ok: true, ignored: true })
      const transferCode = match[0]
      const inserted = await sql`
        INSERT INTO commerce.webhook_events (provider, external_tx_id, transfer_code, amount, payload)
        VALUES ('sepay', ${txId}, ${transferCode}, ${amount}, ${sql.json(payload as any)})
        ON CONFLICT (provider, external_tx_id) DO NOTHING RETURNING id
      `
      if (inserted.length === 0) return json(req, { ok: true, duplicate: true })
      const [settled] = await sql<{ res: { intent_id?: string; target_id?: string } }[]>`
        SELECT billing.settle_payment_intent(NULL, ${transferCode}, ${txId}, ${amount}, ${sql.json(payload as any)}, FALSE) AS res
      `
      if (settled?.res?.target_id) await syncSubscriptionsForOrder(settled.res.target_id)
      await sendTelegram("notification", `<b>💸 VietQR tự động khớp: <code>${transferCode}</code></b>\nSố tiền: ${new Intl.NumberFormat("vi-VN").format(amount)}đ`)
      return json(req, { ok: true, settled: settled?.res })
    }

    return errRes(req, `Route not found: ${method} ${route}`, 404)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error("[store-api error]", method, route, msg)
    return errRes(req, msg, 400)
  }
})
