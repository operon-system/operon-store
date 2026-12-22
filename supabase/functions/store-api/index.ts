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
  for (let i = 0; i < 32; i++) {
    bytes[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16)
  }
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
    const iv = fromB64(parts[2])
    const ct = fromB64(parts[3])
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct)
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
  try {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: RESEND_FROM_EMAIL,
        to: [to],
        subject,
        html,
      }),
    })
    return r.ok
  } catch {
    return false
  }
}

// -----------------------------------------------------------------------------
// Auth Helpers
// -----------------------------------------------------------------------------
interface AuthUser {
  id: string
  email: string
  isAdmin: boolean
  defaultTenantId: string | null
}

async function getAuthUser(req: Request): Promise<AuthUser | null> {
  const authHeader = req.headers.get("authorization") ?? ""
  if (!authHeader.startsWith("Bearer ")) return null
  const token = authHeader.slice(7).trim()
  if (!token || token === SUPABASE_ANON_KEY) return null
  const { data, error } = await supabaseAdmin.auth.getUser(token)
  if (error || !data?.user) return null
  const u = data.user
  const isAdmin = (u.app_metadata as Record<string, unknown> | undefined)?.platform_role === "superadmin"
  const memberships = await sql<{ tenant_id: string }[]>`
    SELECT tenant_id FROM public.tenant_members
    WHERE user_id = ${u.id} AND status = 'active'
    ORDER BY joined_at ASC
    LIMIT 1
  `
  return {
    id: u.id,
    email: u.email ?? "",
    isAdmin,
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
// Helper: Sync subscriptions after an order is paid/completed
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
  >`
    SELECT id, order_code, buyer_user_id, buyer_tenant_id, buyer_email, metadata, status
    FROM commerce.orders WHERE id = ${orderId}
  `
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
    SELECT
      oi.id, oi.product_id, oi.variant_id, oi.product_name, oi.variant_name, oi.quantity,
      pv.fulfillment_payload,
      p.fulfillment_config as product_config
    FROM commerce.order_items oi
    JOIN commerce.product_variants pv ON pv.id = oi.variant_id
    JOIN commerce.products p ON p.id = oi.product_id
    WHERE oi.order_id = ${orderId}
  `

  const itemInputs = ((order.metadata?.item_inputs as Record<string, { target_account?: string; renew_subscription_id?: string }>) ?? {})
  let createdOrUpdated = 0

  for (const item of items) {
    const mode = item.fulfillment_payload?.delivery_mode ?? item.product_config?.delivery_mode
    if (mode !== "subscription_months") continue

    const existingLog = await sql`
      SELECT id FROM commerce.subscription_logs WHERE order_id = ${order.id} AND note = ${"order_item:" + item.id} LIMIT 1
    `
    if (existingLog.length > 0) continue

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
              last_order_id = ${order.id},
              last_order_code = ${order.order_code},
              updated_at = timezone('utc'::text, now())
          WHERE id = ${sub.id}
        `
        await sql`
          INSERT INTO commerce.subscription_logs (subscription_id, action, months_added, order_id, order_code, note)
          VALUES (${sub.id}, 'renewed', ${durationMonths}, ${order.id}, ${order.order_code}, ${"order_item:" + item.id})
        `
        createdOrUpdated++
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
    createdOrUpdated++
  }

  return createdOrUpdated
}

// -----------------------------------------------------------------------------
// Route Handler
// -----------------------------------------------------------------------------
function getRoute(req: Request): string {
  const url = new URL(req.url)
  const parts = url.pathname.split("/").filter(Boolean)
  const idx = parts.indexOf("store-api")
  const sub = idx >= 0 ? parts.slice(idx + 1) : parts
  return "/" + sub.join("/")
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
      return json(req, { ok: true, service: "operon-store-api", ts: new Date().toISOString() })
    }

    // -------------------------------------------------------------------------
    // Public Catalog
    // -------------------------------------------------------------------------
    if (method === "GET" && route === "/catalog") {
      const user = await getAuthUser(req)
      const categories = await sql`
        SELECT id, slug, name, description, icon, sort_order
        FROM commerce.categories
        WHERE is_active = TRUE
        ORDER BY sort_order ASC, name ASC
      `
      const products = await sql`
        SELECT
          p.id, p.category_id, p.slug, p.name, p.short_description, p.description,
          p.product_type, p.visibility, p.thumbnail_url, p.tags, p.fulfillment_config, p.sort_order,
          c.slug AS category_slug, c.name AS category_name
        FROM commerce.products p
        LEFT JOIN commerce.categories c ON c.id = p.category_id
        WHERE p.is_active = TRUE
          AND (${Boolean(user?.defaultTenantId)} OR p.visibility = 'public')
        ORDER BY c.sort_order ASC NULLS LAST, p.sort_order ASC, p.created_at DESC
      `
      const variants = await sql`
        SELECT
          id, product_id, sku, name, price_credits, compare_at_credits,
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
          AND id IN ('bank_vietqr', 'internal_wallet', 'momo_ewallet', 'crypto_usdt')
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

      const enrichedProducts = products.map((p) => ({
        ...p,
        variants: variantsByProd.get(p.id) ?? [],
      }))

      return json(req, { categories, products: enrichedProducts, gateways })
    }

    // -------------------------------------------------------------------------
    // Checkout (supports Guest + Authenticated Supabase User + internal_wallet)
    // -------------------------------------------------------------------------
    if (method === "POST" && route === "/checkout") {
      const user = await getAuthUser(req)
      const body = await req.json()
      const items = Array.isArray(body.items) ? body.items : []
      if (items.length === 0) return errRes(req, "Giỏ hàng trống.")

      const paymentMethod = String(body.payment_method ?? "bank_transfer")
      const gatewayCode = body.gateway_code ? String(body.gateway_code) : null
      const buyerEmail = String(body.buyer_email ?? user?.email ?? "").trim()
      if (!buyerEmail || !buyerEmail.includes("@")) {
        return errRes(req, "Vui lòng nhập email hợp lệ để nhận đơn hàng.")
      }
      if (paymentMethod === "internal_wallet" && !user?.defaultTenantId) {
        return errRes(req, "Cần đăng nhập tài khoản Operon có Ví Xu để thanh toán bằng Xu.", 401)
      }

      const rpcItems = items.map((i: { variant_id: string; quantity?: number }) => ({
        variant_id: i.variant_id,
        quantity: Math.max(1, Number(i.quantity ?? 1)),
      }))
      const itemInputs: Record<string, { target_account?: string; renew_subscription_id?: string }> = {}
      for (const i of items) {
        if (i.target_account || i.renew_subscription_id) {
          itemInputs[String(i.variant_id)] = {
            target_account: i.target_account ? String(i.target_account).trim() : undefined,
            renew_subscription_id: i.renew_subscription_id ? String(i.renew_subscription_id).trim() : undefined,
          }
        }
      }

      const idempotencyKey = body.idempotency_key ? String(body.idempotency_key) : null

      // Call existing commerce.create_checkout_order with auth context if signed in
      const result = await sql.begin(async (tx) => {
        if (user) {
          await tx`SELECT set_config('request.jwt.claim.sub', ${user.id}, true)`
          await tx`SELECT set_config('request.jwt.claim.role', 'authenticated', true)`
        }
        const [row] = await tx<{ res: Record<string, unknown> }[]>`
          SELECT commerce.create_checkout_order(
            ${JSON.stringify(rpcItems)}::jsonb,
            ${paymentMethod}::varchar,
            ${user?.defaultTenantId ?? null}::uuid,
            ${gatewayCode}::varchar,
            ${buyerEmail}::varchar,
            ${idempotencyKey}::varchar
          ) AS res
        `
        const resObj = row.res
        const orderObj = resObj.order as { id: string; order_code: string; status: string; total_credits: number; metadata?: Record<string, unknown> }
        if (Object.keys(itemInputs).length > 0 || body.notes) {
          const mergedMeta = {
            ...(orderObj.metadata ?? {}),
            ...(Object.keys(itemInputs).length > 0 ? { item_inputs: itemInputs } : {}),
          }
          await tx`
            UPDATE commerce.orders
            SET metadata = ${JSON.stringify(mergedMeta)}::jsonb,
                notes = ${body.notes ? String(body.notes).slice(0, 500) : null},
                buyer_user_id = COALESCE(buyer_user_id, ${user?.id ?? null}::uuid)
            WHERE id = ${orderObj.id}
          `
        } else if (user) {
          await tx`
            UPDATE commerce.orders
            SET buyer_user_id = COALESCE(buyer_user_id, ${user.id}::uuid)
            WHERE id = ${orderObj.id}
          `
        }
        return resObj
      })

      const orderObj = result.order as { id: string; order_code: string; status: string; total_credits: number }
      const intentObj = result.payment_intent as { transfer_code?: string; status?: string; pay_amount?: number; pay_currency?: string } | null

      // If instant wallet payment succeeded -> sync subscription rows & decrypt deliveries
      let subsCreated = 0
      if (orderObj.status === "completed") {
        subsCreated = await syncSubscriptionsForOrder(orderObj.id)
      }

      const fulfillment = result.fulfillment as { deliveries?: Record<string, unknown>[] } | null
      if (fulfillment?.deliveries && Array.isArray(fulfillment.deliveries)) {
        fulfillment.deliveries = await Promise.all(fulfillment.deliveries.map(decryptDeliveryRecord))
      }

      // Telegram alert to Notification Group
      const targetSummary = Object.values(itemInputs)
        .map((x) => x.target_account)
        .filter(Boolean)
        .join(", ")
      await sendTelegram(
        "notification",
        `<b>🛒 Đơn hàng mới: ${escapeHtml(orderObj.order_code)}</b>\n` +
          `Khách: ${escapeHtml(buyerEmail)}\n` +
          `Tổng: <b>${Number(orderObj.total_credits)} Xu (${formatVnd(Number(orderObj.total_credits))})</b>\n` +
          `Cổng: <code>${escapeHtml(paymentMethod)}</code> | Trạng thái: <b>${escapeHtml(orderObj.status)}</b>\n` +
          (intentObj?.transfer_code ? `Mã CK: <code>${escapeHtml(intentObj.transfer_code)}</code>\n` : "") +
          (targetSummary ? `Tài khoản cần nâng cấp: <code>${escapeHtml(targetSummary)}</code>\n` : "") +
          (subsCreated > 0 ? `⏳ Đã tạo <b>${subsCreated}</b> gói chờ kích hoạt tại /admin\n` : "") +
          `Xem tại: https://store.tuquet.com/admin`,
      )

      return json(req, result, 201)
    }

    // -------------------------------------------------------------------------
    // Guest Order Lookup (code + claim_token)
    // -------------------------------------------------------------------------
    if (method === "POST" && route === "/orders/lookup") {
      const body = await req.json()
      const orderCode = String(body.order_code ?? "").trim().toUpperCase()
      const claimToken = String(body.claim_token ?? "").trim()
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
        FROM commerce.customer_subscriptions
        WHERE last_order_id = ${String(data.order.id)}
      `
      return json(req, { ...data, payment_intent: paymentIntent, subscriptions: subs })
    }

    // -------------------------------------------------------------------------
    // Authenticated Customer Routes
    // -------------------------------------------------------------------------
    if (method === "GET" && route === "/me") {
      const user = await getAuthUser(req)
      if (!user) return errRes(req, "Unauthorized", 401)
      const [profile] = await sql`
        SELECT id, email, full_name, avatar_url FROM public.profiles WHERE id = ${user.id}
      `
      const wallets = user.defaultTenantId
        ? await sql`
            SELECT w.tenant_id, t.name AS tenant_name, w.balance_credits, w.total_topped_up_credits, w.total_spent_credits
            FROM billing.wallets w
            JOIN public.tenants t ON t.id = w.tenant_id
            WHERE w.tenant_id IN (
              SELECT tenant_id FROM public.tenant_members WHERE user_id = ${user.id} AND status = 'active'
            )
          `
        : []
      return json(req, {
        user: { id: user.id, email: user.email },
        profile: profile ?? null,
        is_admin: user.isAdmin,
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
        ORDER BY o.created_at DESC
        LIMIT 50
      `
      const orderIds = orders.map((o) => o.id)
      const items = orderIds.length
        ? await sql`SELECT * FROM commerce.order_items WHERE order_id = ANY(${orderIds}::uuid[]) ORDER BY created_at ASC`
        : []
      const deliveriesRaw = orderIds.length
        ? await sql`SELECT * FROM commerce.order_deliveries WHERE order_id = ANY(${orderIds}::uuid[]) ORDER BY created_at ASC`
        : []
      const deliveries = await Promise.all(
        deliveriesRaw.map((d) => decryptDeliveryRecord(d as Record<string, unknown>)),
      )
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
    // Admin Routes (Strict superadmin enforcement)
    // -------------------------------------------------------------------------
    if (route.startsWith("/admin/")) {
      const user = await getAuthUser(req)
      if (!user) return errRes(req, "Unauthorized", 401)
      if (!user.isAdmin) return errRes(req, "Forbidden: Platform superadmin required", 403)

      // Overview stats
      if (method === "GET" && route === "/admin/overview") {
        const [stats] = await sql`
          SELECT
            (SELECT count(*)::int FROM commerce.orders) AS total_orders,
            (SELECT count(*)::int FROM commerce.orders WHERE status IN ('pending_payment', 'manual_review')) AS pending_orders,
            (SELECT COALESCE(sum(total_credits), 0)::bigint FROM commerce.orders WHERE status = 'completed') AS revenue_credits,
            (SELECT count(*)::int FROM commerce.customer_subscriptions WHERE status = 'pending_provision') AS pending_subscriptions,
            (SELECT count(*)::int FROM commerce.customer_subscriptions WHERE status = 'expiring_soon') AS expiring_subscriptions,
            (SELECT count(*)::int FROM commerce.product_variants WHERE stock_mode = 'serialized' AND is_active = TRUE AND available_stock < 5) AS low_stock_variants,
            (SELECT count(*)::int FROM commerce.stock_items WHERE status = 'available') AS available_keys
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
        })
      }

      // Admin Catalog (includes cost_credits)
      if (method === "GET" && route === "/admin/catalog") {
        const categories = await sql`SELECT * FROM commerce.categories ORDER BY sort_order ASC`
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

      // Create product
      if (method === "POST" && route === "/admin/products") {
        const b = await req.json()
        const [p] = await sql`
          INSERT INTO commerce.products (category_id, slug, name, short_description, description, product_type, visibility, is_active, tags, fulfillment_config)
          VALUES (
            ${b.category_id}, ${String(b.slug).trim().toLowerCase()}, ${String(b.name).trim()},
            ${b.short_description ?? null}, ${b.description ?? null},
            ${b.delivery_mode === "license_key" ? "serial_stock" : "digital_file"},
            'public', ${b.is_active !== false},
            ${Array.isArray(b.tags) ? b.tags : []},
            ${JSON.stringify({
              delivery_mode: b.delivery_mode ?? "subscription_months",
              requires_input: Boolean(b.requires_input),
              input_label: b.input_label ?? null,
              is_perpetual: Boolean(b.is_perpetual),
              badge: b.badge ?? null,
            })}::jsonb
          )
          RETURNING *
        `
        return json(req, { product: p }, 201)
      }

      // Update product
      if (method === "PATCH" && /^\/admin\/products\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [p] = await sql`
          UPDATE commerce.products
          SET name = COALESCE(${b.name ?? null}, name),
              short_description = COALESCE(${b.short_description ?? null}, short_description),
              is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        return json(req, { product: p })
      }

      // Create variant
      if (method === "POST" && route === "/admin/variants") {
        const b = await req.json()
        const payload = {
          delivery_mode: b.delivery_mode ?? "subscription_months",
          duration_months: b.duration_months ? Number(b.duration_months) : null,
          is_perpetual: Boolean(b.is_perpetual),
          cost_credits: Number(b.cost_credits ?? 0),
          warranty_days: Number(b.warranty_days ?? 0),
        }
        const [v] = await sql`
          INSERT INTO commerce.product_variants (product_id, sku, name, price_credits, compare_at_credits, stock_mode, min_qty, max_qty, fulfillment_payload, is_active)
          VALUES (
            ${b.product_id}, ${String(b.sku).trim().toUpperCase()}, ${String(b.name).trim()},
            ${Number(b.price_credits)}, ${b.compare_at_credits ? Number(b.compare_at_credits) : null},
            ${b.delivery_mode === "license_key" ? "serialized" : "unlimited"},
            1, ${Number(b.max_qty ?? 20)},
            ${JSON.stringify(payload)}::jsonb, TRUE
          )
          RETURNING *
        `
        return json(req, { variant: v }, 201)
      }

      // Update variant price / cost / active
      if (method === "PATCH" && /^\/admin\/variants\/[0-9a-f-]+$/i.test(route)) {
        const id = route.split("/").pop()!
        const b = await req.json()
        const [existing] = await sql<{ fulfillment_payload: Record<string, unknown> }[]>`
          SELECT fulfillment_payload FROM commerce.product_variants WHERE id = ${id}
        `
        if (!existing) return errRes(req, "Variant not found", 404)
        const mergedPayload = {
          ...(existing.fulfillment_payload ?? {}),
          ...(b.cost_credits !== undefined ? { cost_credits: Number(b.cost_credits) } : {}),
          ...(b.warranty_days !== undefined ? { warranty_days: Number(b.warranty_days) } : {}),
          ...(b.duration_months !== undefined ? { duration_months: b.duration_months ? Number(b.duration_months) : null } : {}),
        }
        const [v] = await sql`
          UPDATE commerce.product_variants
          SET name = COALESCE(${b.name ?? null}, name),
              price_credits = COALESCE(${b.price_credits !== undefined ? Number(b.price_credits) : null}, price_credits),
              compare_at_credits = COALESCE(${b.compare_at_credits !== undefined ? (b.compare_at_credits ? Number(b.compare_at_credits) : null) : null}, compare_at_credits),
              is_active = COALESCE(${typeof b.is_active === "boolean" ? b.is_active : null}, is_active),
              fulfillment_payload = ${JSON.stringify(mergedPayload)}::jsonb,
              updated_at = timezone('utc'::text, now())
          WHERE id = ${id}
          RETURNING *
        `
        return json(req, { variant: v })
      }

      // Admin Orders
      if (method === "GET" && route === "/admin/orders") {
        const statusFilter = new URL(req.url).searchParams.get("status")
        const orders = statusFilter && statusFilter !== "all"
          ? await sql`
              SELECT o.*, pi.transfer_code, pi.status AS intent_status, pi.pay_amount, pi.pay_currency
              FROM commerce.orders o
              LEFT JOIN billing.payment_intents pi ON pi.id = o.payment_intent_id
              WHERE o.status::text = ${statusFilter}
              ORDER BY o.created_at DESC LIMIT 100
            `
          : await sql`
              SELECT o.*, pi.transfer_code, pi.status AS intent_status, pi.pay_amount, pi.pay_currency
              FROM commerce.orders o
              LEFT JOIN billing.payment_intents pi ON pi.id = o.payment_intent_id
              ORDER BY o.created_at DESC LIMIT 100
            `
        const ids = orders.map((o) => o.id)
        const items = ids.length
          ? await sql`SELECT * FROM commerce.order_items WHERE order_id = ANY(${ids}::uuid[])`
          : []
        const deliveriesRaw = ids.length
          ? await sql`SELECT * FROM commerce.order_deliveries WHERE order_id = ANY(${ids}::uuid[])`
          : []
        const deliveries = await Promise.all(
          deliveriesRaw.map((d) => decryptDeliveryRecord(d as Record<string, unknown>)),
        )
        return json(req, {
          orders: orders.map((o) => ({
            ...o,
            total_credits: Number(o.total_credits),
            items: items.filter((i) => i.order_id === o.id),
            deliveries: deliveries.filter((d) => d.order_id === o.id),
          })),
        })
      }

      // Admin Confirm Payment (manual approve -> settle_payment_intent -> auto fulfill -> sync subscriptions)
      if (method === "POST" && /^\/admin\/orders\/[0-9a-f-]+\/confirm-payment$/i.test(route)) {
        const orderId = route.split("/")[3]
        const [order] = await sql<{ id: string; order_code: string; payment_intent_id: string | null; buyer_email: string | null; total_credits: number; status: string }[]>`
          SELECT id, order_code, payment_intent_id, buyer_email, total_credits, status
          FROM commerce.orders WHERE id = ${orderId}
        `
        if (!order) return errRes(req, "Order not found", 404)
        if (!order.payment_intent_id) return errRes(req, "Order has no payment_intent", 400)

        const [settled] = await sql<{ res: Record<string, unknown> }[]>`
          SELECT billing.settle_payment_intent(
            ${order.payment_intent_id}::uuid,
            NULL,
            ${"manual_admin_" + Date.now()},
            NULL,
            ${JSON.stringify({ approved_by: user.email })}::jsonb,
            TRUE
          ) AS res
        `
        const subsCreated = await syncSubscriptionsForOrder(order.id)
        const deliveriesRaw = await sql`SELECT * FROM commerce.order_deliveries WHERE order_id = ${order.id}`
        const deliveries = await Promise.all(
          deliveriesRaw.map((d) => decryptDeliveryRecord(d as Record<string, unknown>)),
        )

        await sendTelegram(
          "notification",
          `<b>✅ Đã duyệt thanh toán: ${escapeHtml(order.order_code)}</b>\n` +
            `Admin: ${escapeHtml(user.email)}\n` +
            `Khách: ${escapeHtml(order.buyer_email ?? "")} | ${Number(order.total_credits)} Xu\n` +
            `Đã giao: <b>${deliveries.length}</b> mục | Tạo/gia hạn gói: <b>${subsCreated}</b>`,
        )

        // Email key delivery to buyer if serial_stock keys delivered
        const keyLines = deliveries
          .filter((d) => d.delivery_type === "serial_stock")
          .map((d) => (d.delivered_payload as Record<string, unknown>)?.secret_payload)
          .filter(Boolean) as string[]
        if (keyLines.length > 0 && order.buyer_email) {
          await sendEmail(
            order.buyer_email,
            `[Operon Store] Giao hàng đơn ${order.order_code}`,
            `<h3>Cảm ơn bạn đã đặt hàng tại Operon Store!</h3>` +
              `<p>Mã đơn hàng: <strong>${escapeHtml(order.order_code)}</strong></p>` +
              `<p>Danh sách key / tài khoản của bạn:</p>` +
              `<pre style="background:#f4f4f5;padding:12px;border-radius:8px;">${keyLines.map(escapeHtml).join("\n")}</pre>` +
              `<p>Tra cứu tại: <a href="https://store.tuquet.com">store.tuquet.com</a></p>`,
          )
        }

        return json(req, { ok: true, settled: settled.res, subscriptions_synced: subsCreated, deliveries })
      }

      // Admin Vault list
      if (method === "GET" && route === "/admin/vault") {
        const variantId = new URL(req.url).searchParams.get("variant_id")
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
        const items = variantId
          ? await sql`
              SELECT id, variant_id, batch_code, public_hint, status, order_item_id, sold_at, created_at,
                     (secret_payload LIKE 'enc:v1:%') AS is_encrypted
              FROM commerce.stock_items
              WHERE variant_id = ${variantId}
              ORDER BY created_at DESC LIMIT 100
            `
          : await sql`
              SELECT si.id, si.variant_id, pv.sku, si.batch_code, si.public_hint, si.status, si.sold_at, si.created_at,
                     (si.secret_payload LIKE 'enc:v1:%') AS is_encrypted
              FROM commerce.stock_items si
              JOIN commerce.product_variants pv ON pv.id = si.variant_id
              ORDER BY si.created_at DESC LIMIT 50
            `
        return json(req, { summary, items })
      }

      // Admin Vault Bulk Import (AES-256-GCM encrypted at rest!)
      if (method === "POST" && route === "/admin/vault/import") {
        const b = await req.json()
        const variantId = String(b.variant_id ?? "").trim()
        const batchCode = b.batch_code ? String(b.batch_code).trim() : `batch-${new Date().toISOString().slice(0, 10)}`
        const lines: string[] = Array.isArray(b.lines)
          ? b.lines.map((l: unknown) => String(l ?? "").trim()).filter(Boolean)
          : String(b.raw_text ?? "")
              .split(/\r?\n/)
              .map((l) => l.trim())
              .filter(Boolean)

        if (!variantId || lines.length === 0) {
          return errRes(req, "Cần chọn SKU và nhập ít nhất 1 dòng key/account.")
        }

        const [variant] = await sql<{ id: string; sku: string; name: string; product_name: string; price_credits: number }[]>`
          SELECT pv.id, pv.sku, pv.name, p.name AS product_name, pv.price_credits
          FROM commerce.product_variants pv
          JOIN commerce.products p ON p.id = pv.product_id
          WHERE pv.id = ${variantId}
        `
        if (!variant) return errRes(req, "Không tìm thấy biến thể sản phẩm.", 404)

        let imported = 0
        for (const line of lines) {
          const hint = line.length > 6 ? `${line.slice(0, 4)}***${line.slice(-2)}` : "***"
          const encrypted = await encryptPayload(line)
          await sql`
            INSERT INTO commerce.stock_items (variant_id, batch_code, secret_payload, public_hint, status, metadata)
            VALUES (${variantId}, ${batchCode}, ${encrypted}, ${hint}, 'available', ${JSON.stringify({ encrypted: encrypted.startsWith("enc:v1:"), imported_by: user.email })}::jsonb)
          `
          imported++
        }

        const [{ cnt }] = await sql<{ cnt: number }[]>`
          SELECT count(*)::int AS cnt FROM commerce.stock_items WHERE variant_id = ${variantId} AND status = 'available'
        `
        await sql`
          UPDATE commerce.product_variants SET available_stock = ${cnt}, updated_at = timezone('utc'::text, now())
          WHERE id = ${variantId}
        `

        if (b.announce_telegram) {
          await sendTelegram(
            "announcement",
            `<b>📦 Vừa restock hàng mới!</b>\n` +
              `Sản phẩm: <b>${escapeHtml(variant.product_name)} — ${escapeHtml(variant.name)}</b>\n` +
              `Số lượng sẵn kho: <b>${cnt}</b> | Giá: <b>${formatVnd(Number(variant.price_credits))}</b>\n` +
              `Mua ngay tại: https://store.tuquet.com`,
          )
        }

        return json(req, { ok: true, imported, available_stock: cnt, batch_code: batchCode })
      }

      // Admin Subscriptions list
      if (method === "GET" && route === "/admin/subscriptions") {
        const subs = await sql`
          SELECT * FROM commerce.customer_subscriptions
          ORDER BY
            CASE status
              WHEN 'pending_provision' THEN 1
              WHEN 'expiring_soon' THEN 2
              WHEN 'active' THEN 3
              WHEN 'expired' THEN 4
              ELSE 5
            END,
            created_at DESC
          LIMIT 150
        `
        return json(req, { subscriptions: subs })
      }

      // Admin Activate / Extend subscription
      if (method === "POST" && /^\/admin\/subscriptions\/[0-9a-f-]+\/activate$/i.test(route)) {
        const subId = route.split("/")[3]
        const b = await req.json().catch(() => ({}))
        const [sub] = await sql<{
          id: string
          buyer_email: string
          product_name: string
          variant_name: string
          target_account: string
          duration_months: number
          status: string
          started_at: string | null
          expires_at: string | null
          last_order_id: string | null
          last_order_code: string | null
        }[]>`SELECT * FROM commerce.customer_subscriptions WHERE id = ${subId}`
        if (!sub) return errRes(req, "Không tìm thấy subscription.", 404)

        const extraMonths = Number(b.add_months ?? 0)
        const now = new Date()
        let startedAt = sub.started_at ? new Date(sub.started_at) : now
        let expiresAt: Date
        if (b.expires_at) {
          expiresAt = new Date(String(b.expires_at))
        } else if (sub.status === "pending_provision" && !sub.expires_at) {
          expiresAt = addMonths(now, sub.duration_months + extraMonths)
        } else {
          const base = sub.expires_at && new Date(sub.expires_at) > now ? new Date(sub.expires_at) : now
          expiresAt = addMonths(base, extraMonths > 0 ? extraMonths : sub.duration_months)
        }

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
          `<b>🟢 Đã kích hoạt gói: ${escapeHtml(sub.product_name)}</b>\n` +
            `Tài khoản: <code>${escapeHtml(sub.target_account)}</code>\n` +
            `Hết hạn: <b>${expiresAt.toISOString().slice(0, 10)}</b>\n` +
            `Admin: ${escapeHtml(user.email)}`,
        )

        if (b.send_email !== false && sub.buyer_email) {
          await sendEmail(
            sub.buyer_email,
            `[Operon Store] Gói ${sub.product_name} đã được kích hoạt`,
            `<h3>Gói dịch vụ của bạn đã sẵn sàng!</h3>` +
              `<p>Gói: <strong>${escapeHtml(sub.product_name)} (${escapeHtml(sub.variant_name)})</strong></p>` +
              `<p>Tài khoản áp dụng: <code>${escapeHtml(sub.target_account)}</code></p>` +
              `<p>Ngày hết hạn: <strong>${expiresAt.toISOString().slice(0, 10)}</strong></p>` +
              `<p>Quản lý & gia hạn tại: <a href="https://store.tuquet.com/account">store.tuquet.com/account</a></p>`,
          )
        }

        return json(req, { ok: true, subscription: updated })
      }

      // Admin Send Announcement to Group Announcement
      if (method === "POST" && route === "/admin/announce") {
        const b = await req.json()
        const message = String(b.message ?? "").trim()
        if (!message) return errRes(req, "Nội dung thông báo trống.")
        const ok = await sendTelegram(
          "announcement",
          `<b>📢 Operon Store</b>\n\n${escapeHtml(message)}\n\n👉 https://store.tuquet.com`,
        )
        return json(req, { ok })
      }

      return errRes(req, "Admin endpoint not found", 404)
    }

    // -------------------------------------------------------------------------
    // SePay / Bank Auto-Confirm Webhook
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
        VALUES ('sepay', ${txId}, ${transferCode}, ${amount}, ${JSON.stringify(payload)}::jsonb)
        ON CONFLICT (provider, external_tx_id) DO NOTHING
        RETURNING id
      `
      if (inserted.length === 0) return json(req, { ok: true, duplicate: true })

      const [settled] = await sql<{ res: { intent_id?: string; target_id?: string } }[]>`
        SELECT billing.settle_payment_intent(NULL, ${transferCode}, ${txId}, ${amount}, ${JSON.stringify(payload)}::jsonb, FALSE) AS res
      `
      if (settled?.res?.target_id) {
        await syncSubscriptionsForOrder(settled.res.target_id)
      }
      await sendTelegram(
        "notification",
        `<b>💸 VietQR tự động khớp: <code>${transferCode}</code></b>\nSố tiền: ${new Intl.NumberFormat("vi-VN").format(amount)}đ`,
      )
      return json(req, { ok: true, settled: settled?.res })
    }

    return errRes(req, `Route not found: ${method} ${route}`, 404)
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    console.error("[store-api error]", method, route, msg)
    return errRes(req, msg, 400)
  }
})
