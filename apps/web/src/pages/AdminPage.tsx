import { useEffect, useState } from "react"
import {
  Shield,
  LayoutDashboard,
  ShoppingCart,
  CalendarClock,
  KeyRound,
  Package,
  Megaphone,
  CheckCircle2,
  RefreshCw,
  Upload,
  Send,
  AlertCircle,
  Lock,
} from "lucide-react"
import { apiFetch } from "../lib/api"
import {
  formatDate,
  formatDateTime,
  formatVndFromXu,
  formatXu,
  orderStatusMeta,
  subStatusMeta,
} from "../lib/format"
import type { Category, MeResponse, OrderRecord, Product, SubscriptionRecord } from "../lib/types"

interface AdminPageProps {
  me: MeResponse | null
  navigate: (path: string) => void
  onCatalogChanged: () => void
}

type AdminTab = "overview" | "orders" | "subs" | "vault" | "catalog" | "announce"

export function AdminPage({ me, navigate, onCatalogChanged }: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>("overview")
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")

  const [overview, setOverview] = useState<{
    total_orders: number
    pending_orders: number
    revenue_credits: number
    estimated_profit_credits: number
    pending_subscriptions: number
    expiring_subscriptions: number
    low_stock_variants: number
    available_keys: number
    vault_encrypted: boolean
    telegram_configured: boolean
    resend_configured: boolean
  } | null>(null)
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [subs, setSubs] = useState<SubscriptionRecord[]>([])
  const [vault, setVault] = useState<{
    summary: Array<{
      variant_id: string
      sku: string
      product_name: string
      variant_name: string
      real_available: number
      real_sold: number
      real_reserved: number
    }>
    items: Array<{
      id: string
      sku?: string
      batch_code: string
      public_hint: string
      status: string
      is_encrypted: boolean
      created_at: string
    }>
  } | null>(null)
  const [catalog, setCatalog] = useState<{ categories: Category[]; products: Product[] } | null>(null)

  // Vault import form
  const [importVariantId, setImportVariantId] = useState("")
  const [importBatch, setImportBatch] = useState("")
  const [importText, setImportText] = useState("")
  const [importAnnounce, setImportAnnounce] = useState(false)

  // Announcement form
  const [announceMsg, setAnnounceMsg] = useState("")

  // New product form
  const [newProdName, setNewProdName] = useState("")
  const [newProdSlug, setNewProdSlug] = useState("")
  const [newProdCat, setNewProdCat] = useState("")
  const [newProdMode, setNewProdMode] = useState<"subscription_months" | "license_key">("subscription_months")
  const [newProdPrice, setNewProdPrice] = useState(199)
  const [newProdCost, setNewProdCost] = useState(150)

  const flash = (msg: string) => {
    setNotice(msg)
    setError("")
    setTimeout(() => setNotice(""), 4000)
  }

  const loadAll = async () => {
    if (!me?.is_admin) return
    setLoading(true)
    setError("")
    try {
      const [ov, ord, sb, vt, cat] = await Promise.all([
        apiFetch<typeof overview>("/admin/overview"),
        apiFetch<{ orders: OrderRecord[] }>("/admin/orders"),
        apiFetch<{ subscriptions: SubscriptionRecord[] }>("/admin/subscriptions"),
        apiFetch<typeof vault>("/admin/vault"),
        apiFetch<{ categories: Category[]; products: Product[] }>("/admin/catalog"),
      ])
      setOverview(ov)
      setOrders(ord.orders ?? [])
      setSubs(sb.subscriptions ?? [])
      setVault(vt)
      setCatalog(cat)
      if (!importVariantId && vt?.summary?.[0]?.variant_id) {
        setImportVariantId(vt.summary[0].variant_id)
      }
      if (!newProdCat && cat?.categories?.[0]?.id) {
        setNewProdCat(cat.categories[0].id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được dữ liệu quản trị.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (me?.is_admin) loadAll()
  }, [me?.is_admin])

  if (!me) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-10 text-center">
        <Lock className="mx-auto h-8 w-8 text-zinc-400" />
        <h2 className="mt-3 text-base font-bold text-zinc-950">Yêu cầu đăng nhập Superadmin</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Vui lòng đăng nhập tài khoản quản trị Operon để truy cập trang Quản trị.
        </p>
        <button
          onClick={() => navigate("/account")}
          className="mt-5 rounded-xl bg-zinc-950 px-5 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Đến trang đăng nhập
        </button>
      </div>
    )
  }

  if (!me.is_admin) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-10 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-500" />
        <h2 className="mt-3 text-base font-bold text-rose-900">Không có quyền truy cập</h2>
        <p className="mt-1 text-xs text-rose-700">
          Tài khoản {me.user.email} không có quyền <code className="mono">platform_role=superadmin</code>.
        </p>
      </div>
    )
  }

  const handleConfirmPayment = async (orderId: string) => {
    try {
      await apiFetch(`/admin/orders/${orderId}/confirm-payment`, { method: "POST" })
      flash("Đã xác nhận thanh toán, giao key / tạo gói thuê bao và gửi Telegram!")
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duyệt thanh toán thất bại.")
    }
  }

  const handleActivateSub = async (subId: string) => {
    const adminNote = window.prompt("Ghi chú nội bộ (nguồn cấp, team, slot...):", "") ?? ""
    try {
      await apiFetch(`/admin/subscriptions/${subId}/activate`, {
        method: "POST",
        body: JSON.stringify({ admin_note: adminNote, send_email: true }),
      })
      flash("Đã kích hoạt gói thuê bao và gửi thông báo cho khách + Telegram!")
      loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Kích hoạt thất bại.")
    }
  }

  const handleImportVault = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await apiFetch<{ imported: number; available_stock: number }>("/admin/vault/import", {
        method: "POST",
        body: JSON.stringify({
          variant_id: importVariantId,
          batch_code: importBatch.trim() || undefined,
          raw_text: importText,
          announce_telegram: importAnnounce,
        }),
      })
      setImportText("")
      flash(`Đã mã hóa AES-256-GCM và nhập ${res.imported} key vào kho (tồn hiện tại: ${res.available_stock}).`)
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import kho thất bại.")
    }
  }

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await apiFetch<{ product: { id: string } }>("/admin/products", {
        method: "POST",
        body: JSON.stringify({
          category_id: newProdCat,
          name: newProdName,
          slug: newProdSlug,
          delivery_mode: newProdMode,
          requires_input: newProdMode === "subscription_months",
          input_label: newProdMode === "subscription_months" ? "Email / ID cần nâng cấp" : null,
          is_perpetual: newProdMode === "license_key",
        }),
      })
      await apiFetch("/admin/variants", {
        method: "POST",
        body: JSON.stringify({
          product_id: res.product.id,
          sku: newProdSlug.toUpperCase().replace(/[^A-Z0-9]+/g, "-") + "-STD",
          name: newProdMode === "subscription_months" ? "1 Tháng" : "Vĩnh viễn · 1 PC",
          delivery_mode: newProdMode,
          duration_months: newProdMode === "subscription_months" ? 1 : null,
          is_perpetual: newProdMode === "license_key",
          price_credits: newProdPrice,
          cost_credits: newProdCost,
        }),
      })
      setNewProdName("")
      setNewProdSlug("")
      flash("Đã tạo sản phẩm và biến thể mặc định!")
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Tạo sản phẩm thất bại.")
    }
  }

  const handleAnnounce = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const res = await apiFetch<{ ok: boolean }>("/admin/announce", {
        method: "POST",
        body: JSON.stringify({ message: announceMsg }),
      })
      if (res.ok) {
        setAnnounceMsg("")
        flash("Đã gửi thông báo vào Group Announcement!")
      } else {
        setError("Telegram trả về lỗi khi gửi thông báo.")
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gửi thông báo thất bại.")
    }
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: "overview", label: "Tổng quan", icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
    { id: "orders", label: `Đơn hàng (${orders.length})`, icon: <ShoppingCart className="h-3.5 w-3.5" /> },
    { id: "subs", label: `Gia hạn (${subs.length})`, icon: <CalendarClock className="h-3.5 w-3.5" /> },
    { id: "vault", label: "Kho Key", icon: <KeyRound className="h-3.5 w-3.5" /> },
    { id: "catalog", label: "Sản phẩm & Giá vốn", icon: <Package className="h-3.5 w-3.5" /> },
    { id: "announce", label: "Thông báo TG", icon: <Megaphone className="h-3.5 w-3.5" /> },
  ]

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-emerald-600" />
            <h1 className="text-xl font-bold text-zinc-950">Quản trị Operon Store</h1>
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">
            Vận hành đơn hàng, kho key mã hóa AES-256-GCM, theo dõi gia hạn và thông báo Telegram.
          </p>
        </div>
        <button
          onClick={loadAll}
          className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold hover:bg-zinc-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          Tải lại
        </button>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === t.id
                ? "bg-zinc-950 text-white"
                : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50"
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {tab === "overview" && overview && (
        <div className="space-y-5">
          <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { label: "Doanh thu hoàn thành", val: formatVndFromXu(overview.revenue_credits), sub: formatXu(overview.revenue_credits) },
              { label: "Lãi gộp ước tính", val: formatVndFromXu(overview.estimated_profit_credits), sub: "Trừ giá vốn SKU" },
              { label: "Đơn chờ duyệt / thanh toán", val: String(overview.pending_orders), sub: `Tổng ${overview.total_orders} đơn` },
              { label: "Gói chờ kích hoạt", val: String(overview.pending_subscriptions), sub: `${overview.expiring_subscriptions} sắp hết hạn` },
              { label: "Key sẵn trong kho", val: String(overview.available_keys), sub: `${overview.low_stock_variants} SKU dưới ngưỡng 5` },
              {
                label: "Trạng thái tích hợp",
                val: `${overview.vault_encrypted ? "AES✓" : "AES✗"} · ${overview.telegram_configured ? "TG✓" : "TG✗"} · ${overview.resend_configured ? "Mail✓" : "Mail✗"}`,
                sub: "Vault · Telegram 2 kênh · Resend",
              },
            ].map((k) => (
              <div key={k.label} className="rounded-2xl border border-zinc-200 bg-white p-5">
                <div className="text-xs font-medium text-zinc-500">{k.label}</div>
                <div className="mt-2 text-2xl font-bold tracking-tight text-zinc-950">{k.val}</div>
                <div className="mt-1 text-[11px] text-zinc-400">{k.sub}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "orders" && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              Chưa có đơn hàng nào.
            </div>
          ) : (
            orders.map((o) => {
              const st = orderStatusMeta(o.status)
              const canApprove = o.status === "pending_payment" || o.status === "manual_review"
              return (
                <div key={o.id} className="rounded-2xl border border-zinc-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="mono text-sm font-bold text-zinc-950">{o.order_code}</span>
                      <span className="ml-2 text-xs text-zinc-500">{o.buyer_email}</span>
                      <div className="mt-0.5 text-[11px] text-zinc-400">
                        {formatDateTime(o.created_at)} · Cổng: <code className="mono">{o.payment_method}</code>
                        {o.transfer_code ? <> · Mã CK: <code className="mono font-semibold text-zinc-700">{o.transfer_code}</code></> : null}
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-bold text-zinc-950">{formatVndFromXu(o.total_credits)}</span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}>
                        {st.label}
                      </span>
                      {canApprove && (
                        <button
                          onClick={() => handleConfirmPayment(o.id)}
                          className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                        >
                          Xác nhận đã nhận tiền
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs text-zinc-600">
                    {(o.items ?? []).map((it) => (
                      <div key={it.id}>
                        • {it.product_name} — {it.variant_name} × {it.quantity}
                      </div>
                    ))}
                  </div>
                </div>
              )
            })
          )}
        </div>
      )}

      {tab === "subs" && (
        <div className="space-y-3">
          {subs.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              Chưa có gói thuê bao nào cần theo dõi.
            </div>
          ) : (
            subs.map((s) => {
              const st = subStatusMeta(s.status)
              return (
                <div key={s.id} className="flex flex-col justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center">
                  <div className="text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-zinc-950">{s.product_name}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${st.className}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="mt-1 text-zinc-600">
                      {s.variant_name} · {s.duration_months} tháng · TK nhận: <code className="mono font-semibold">{s.target_account}</code>
                    </div>
                    <div className="mt-0.5 text-zinc-400">
                      Khách: {s.buyer_email} · Hết hạn: {formatDate(s.expires_at)}
                      {s.admin_note ? ` · Note: ${s.admin_note}` : ""}
                    </div>
                  </div>
                  <button
                    onClick={() => handleActivateSub(s.id)}
                    className="shrink-0 rounded-xl bg-zinc-950 px-3.5 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
                  >
                    {s.status === "pending_provision" ? "Kích hoạt ngay" : "Gia hạn / Cập nhật"}
                  </button>
                </div>
              )
            })
          )}
        </div>
      )}

      {tab === "vault" && vault && (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-4">
            <div className="overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-zinc-100 bg-zinc-50 text-zinc-500">
                  <tr>
                    <th className="px-4 py-3 font-semibold">SKU</th>
                    <th className="px-4 py-3 font-semibold">Sản phẩm</th>
                    <th className="px-4 py-3 font-semibold text-right">Sẵn kho</th>
                    <th className="px-4 py-3 font-semibold text-right">Đang giữ</th>
                    <th className="px-4 py-3 font-semibold text-right">Đã bán</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100">
                  {vault.summary.map((row) => (
                    <tr key={row.variant_id}>
                      <td className="mono px-4 py-3 font-semibold text-zinc-900">{row.sku}</td>
                      <td className="px-4 py-3 text-zinc-600">{row.product_name} — {row.variant_name}</td>
                      <td className={`px-4 py-3 text-right font-bold ${row.real_available < 5 ? "text-rose-600" : "text-emerald-600"}`}>
                        {row.real_available}
                      </td>
                      <td className="px-4 py-3 text-right text-amber-600">{row.real_reserved}</td>
                      <td className="px-4 py-3 text-right text-zinc-500">{row.real_sold}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-white p-4">
              <div className="mb-2 text-xs font-bold text-zinc-700">Key nhập gần đây (đã che)</div>
              <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
                {vault.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between rounded-lg bg-zinc-50 px-3 py-2">
                    <div>
                      <span className="mono font-semibold text-zinc-900">{it.public_hint}</span>
                      <span className="ml-2 text-zinc-400">{it.sku} · {it.batch_code}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {it.is_encrypted && <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">AES-256</span>}
                      <span className="text-[11px] font-medium text-zinc-500">{it.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <form onSubmit={handleImportVault} className="h-fit space-y-3.5 rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-zinc-950">
              <Upload className="h-4 w-4 text-emerald-600" />
              Import hàng loạt vào kho
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-700">Chọn SKU</label>
              <select
                value={importVariantId}
                onChange={(e) => setImportVariantId(e.target.value)}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-zinc-950"
              >
                {vault.summary.map((row) => (
                  <option key={row.variant_id} value={row.variant_id}>
                    {row.sku} — {row.product_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-700">Mã lô (batch_code)</label>
              <input
                type="text"
                value={importBatch}
                onChange={(e) => setImportBatch(e.target.value)}
                placeholder="vd: lo-thang-12-ncc1"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs outline-none focus:border-zinc-950"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-zinc-700">Danh sách key/account (mỗi dòng 1 mục)</label>
              <textarea
                rows={7}
                required
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder={"XXXXX-XXXXX-XXXXX-XXXXX\nuser|pass|2fa"}
                className="mono w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-xs outline-none focus:border-zinc-950 focus:bg-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-zinc-600">
              <input
                type="checkbox"
                checked={importAnnounce}
                onChange={(e) => setImportAnnounce(e.target.checked)}
                className="rounded border-zinc-300"
              />
              Đăng thông báo restock lên Group Announcement
            </label>
            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
            >
              Mã hóa &amp; Nhập kho
            </button>
          </form>
        </div>
      )}

      {tab === "catalog" && catalog && (
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="space-y-3">
            {catalog.products.map((p) => (
              <div key={p.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-bold text-zinc-950">{p.name}</span>
                    <span className="ml-2 text-xs text-zinc-400">{p.category_name}</span>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${p.visibility === "public" ? "bg-emerald-50 text-emerald-700" : "bg-zinc-100 text-zinc-600"}`}>
                    {p.visibility}
                  </span>
                </div>
                <div className="mt-2 divide-y divide-zinc-100 text-xs">
                  {p.variants.map((v) => {
                    const cost = Number(v.fulfillment_payload?.cost_credits ?? 0)
                    const profit = v.price_credits - cost
                    return (
                      <div key={v.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                        <div>
                          <span className="mono font-semibold text-zinc-800">{v.sku}</span>
                          <span className="ml-2 text-zinc-500">{v.name}</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-zinc-500">Vốn: {formatXu(cost)}</span>
                          <span className="font-bold text-zinc-950">Bán: {formatVndFromXu(v.price_credits)}</span>
                          <span className="font-semibold text-emerald-600">Lãi: {formatVndFromXu(profit)}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleCreateProduct} className="h-fit space-y-3 rounded-2xl border border-zinc-200 bg-white p-5">
            <div className="text-sm font-bold text-zinc-950">Thêm sản phẩm nhanh</div>
            <input
              required
              value={newProdName}
              onChange={(e) => {
                setNewProdName(e.target.value)
                if (!newProdSlug) {
                  setNewProdSlug(
                    e.target.value
                      .toLowerCase()
                      .normalize("NFD")
                      .replace(/[\u0300-\u036f]/g, "")
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, ""),
                  )
                }
              }}
              placeholder="Tên sản phẩm"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
            />
            <input
              required
              value={newProdSlug}
              onChange={(e) => setNewProdSlug(e.target.value)}
              placeholder="slug-san-pham"
              className="mono w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
            />
            <select
              value={newProdCat}
              onChange={(e) => setNewProdCat(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
            >
              {catalog.categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            <select
              value={newProdMode}
              onChange={(e) => setNewProdMode(e.target.value as "subscription_months" | "license_key")}
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
            >
              <option value="subscription_months">Thuê bao theo tháng</option>
              <option value="license_key">License Key vĩnh viễn (kho tự động)</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">Giá bán (Xu = nghìn đ)</label>
                <input
                  type="number"
                  min={1}
                  value={newProdPrice}
                  onChange={(e) => setNewProdPrice(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-zinc-500">Giá vốn (Xu)</label>
                <input
                  type="number"
                  min={0}
                  value={newProdCost}
                  onChange={(e) => setNewProdCost(Number(e.target.value))}
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-xs"
                />
              </div>
            </div>
            <button type="submit" className="w-full rounded-xl bg-zinc-950 py-2.5 text-xs font-bold text-white hover:bg-zinc-800">
              Tạo sản phẩm
            </button>
          </form>
        </div>
      )}

      {tab === "announce" && (
        <form onSubmit={handleAnnounce} className="max-w-xl space-y-4 rounded-2xl border border-zinc-200 bg-white p-6">
          <div>
            <h2 className="text-sm font-bold text-zinc-950">Gửi bản tin tới Tu Quet - Announcement</h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              Tin nhắn được bắn qua bot <code className="mono">@FlowupAI_bot</code> vào kênh thông báo chung.
            </p>
          </div>
          <textarea
            rows={5}
            required
            value={announceMsg}
            onChange={(e) => setAnnounceMsg(e.target.value)}
            placeholder="vd: Đã về thêm lô Office LTSC 2024 và ưu đãi gia hạn Workspace + Gemini 12 tháng..."
            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 p-3 text-sm outline-none focus:border-zinc-950 focus:bg-white"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-5 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
          >
            <Send className="h-3.5 w-3.5" />
            Gửi thông báo ngay
          </button>
        </form>
      )}
    </div>
  )
}
