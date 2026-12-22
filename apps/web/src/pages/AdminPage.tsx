import { useEffect, useState } from "react"
import {
  Shield,
  Sparkles,
  LayoutDashboard,
  ShoppingCart,
  CalendarClock,
  KeyRound,
  Package,
  CreditCard,
  Megaphone,
  CheckCircle2,
  RefreshCw,
  Upload,
  Send,
  AlertCircle,
  Lock,
  Plus,
  Edit3,
  Eye,
  EyeOff,
  Trash2,
  ExternalLink,
  RotateCcw,
  Image as ImageIcon,
  Users,
  Tag,
  Download,
  Bell,
} from "lucide-react"
import { apiFetch } from "../lib/api"
import {
  downloadCsv,
  formatDate,
  formatDateTime,
  formatVndFromXu,
  formatXu,
  orderStatusMeta,
  subStatusMeta,
} from "../lib/format"
import type { Category, MeResponse, OrderRecord, Product, SubscriptionRecord } from "../lib/types"
import { AdminGuideTab, type AdminOverviewStats } from "../components/admin/AdminGuideTab"
import { AdminProductEditor } from "../components/admin/AdminProductEditor"
import { AdminPaymentsTab } from "../components/admin/AdminPaymentsTab"
import { AdminUsersTab } from "../components/admin/AdminUsersTab"
import { AdminCouponsTab } from "../components/admin/AdminCouponsTab"

interface AdminPageProps {
  me: MeResponse | null
  navigate: (path: string) => void
  onCatalogChanged: () => void
}

type AdminTab =
  | "guide"
  | "overview"
  | "orders"
  | "subs"
  | "vault"
  | "catalog"
  | "coupons"
  | "payments"
  | "users"
  | "announce"

export function AdminPage({ me, navigate, onCatalogChanged }: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>("guide")
  const [loading, setLoading] = useState(false)
  const [notice, setNotice] = useState("")
  const [error, setError] = useState("")

  const [overview, setOverview] = useState<AdminOverviewStats | null>(null)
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

  // Editor modal
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)

  // Category quick add
  const [catName, setCatName] = useState("")
  const [catSlug, setCatSlug] = useState("")

  // Vault import form
  const [importVariantId, setImportVariantId] = useState("")
  const [importBatch, setImportBatch] = useState("")
  const [importText, setImportText] = useState("")
  const [importAnnounce, setImportAnnounce] = useState(false)

  // Subscription activate modal
  const [activatingSub, setActivatingSub] = useState<SubscriptionRecord | null>(null)
  const [subNote, setSubNote] = useState("")
  const [subExtraMonths, setSubExtraMonths] = useState(0)

  // Announcement form
  const [announceMsg, setAnnounceMsg] = useState("")

  const flash = (msg: string) => {
    setNotice(msg)
    setError("")
    setTimeout(() => setNotice(""), 4500)
  }

  const isStaff = Boolean(me?.is_staff || me?.is_admin)

  const loadAll = async () => {
    if (!isStaff) return
    setLoading(true)
    setError("")
    try {
      const [ov, ord, sb, vt, cat] = await Promise.all([
        apiFetch<AdminOverviewStats>("/admin/overview"),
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
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được dữ liệu quản trị.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isStaff) loadAll()
  }, [isStaff])

  if (!me) {
    return (
      <div className="surface-card mx-auto max-w-md rounded-2xl p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03]">
          <Lock className="h-5 w-5 text-zinc-400" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-zinc-100">Yêu cầu đăng nhập Admin / Merchant</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
          Vui lòng đăng nhập tài khoản quản trị hoặc vận hành cửa hàng để truy cập Merchant Studio.
        </p>
        <button onClick={() => navigate("/account")} className="btn-primary mt-5">
          Đến trang đăng nhập
        </button>
      </div>
    )
  }

  if (!isStaff) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-rose-500/20 bg-rose-500/10 p-10 text-center">
        <AlertCircle className="mx-auto h-8 w-8 text-rose-400" />
        <h2 className="mt-3 text-base font-semibold text-rose-200">Không có quyền truy cập</h2>
        <p className="mt-1.5 text-xs text-rose-300/90">
          Tài khoản {me.user.email} ({me.store_role ?? "customer"}) không có quyền <code className="mono">admin</code> hoặc <code className="mono">merchant</code>.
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

  const handleReplaceKey = async (orderId: string, deliveryId: string) => {
    if (!window.confirm("Đánh dấu key cũ là lỗi và xuất key mới từ kho gửi cho khách?")) return
    try {
      const res = await apiFetch<{ new_hint: string }>(`/admin/orders/${orderId}/replace-key`, {
        method: "POST",
        body: JSON.stringify({ delivery_id: deliveryId }),
      })
      flash(`Đã đổi key bảo hành thành công (key mới: ${res.new_hint}) và gửi email cho khách!`)
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Đổi key bảo hành thất bại.")
    }
  }

  const handleActivateSubSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!activatingSub) return
    try {
      await apiFetch(`/admin/subscriptions/${activatingSub.id}/activate`, {
        method: "POST",
        body: JSON.stringify({
          admin_note: subNote.trim() || undefined,
          add_months: Number(subExtraMonths) || 0,
          send_email: true,
        }),
      })
      setActivatingSub(null)
      setSubNote("")
      setSubExtraMonths(0)
      flash("Đã kích hoạt / gia hạn gói thuê bao và gửi email xác nhận!")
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
      flash(
        `Đã mã hóa AES-256-GCM và nhập ${res.imported} key vào kho (tồn hiện tại: ${res.available_stock}).`,
      )
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Import kho thất bại.")
    }
  }

  const handleToggleProductActive = async (p: Product) => {
    try {
      await apiFetch(`/admin/products/${p.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: p.is_active === false }),
      })
      flash(`Đã ${p.is_active === false ? "hiện" : "ẩn"} "${p.name}".`)
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái.")
    }
  }

  const handleDeleteProduct = async (p: Product) => {
    if (!window.confirm(`Xóa sản phẩm "${p.name}"? (Nếu đã có đơn hàng, hệ thống sẽ tự chuyển sang Ẩn an toàn.)`))
      return
    try {
      const res = await apiFetch<{ archived?: boolean; message?: string }>(`/admin/products/${p.id}`, {
        method: "DELETE",
      })
      flash(res.archived ? res.message || "Đã ẩn sản phẩm an toàn." : `Đã xóa "${p.name}".`)
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Xóa sản phẩm thất bại.")
    }
  }

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!catName.trim()) return
    const cleanSlug =
      catSlug.trim() ||
      catName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/đ/g, "d")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "")
    try {
      await apiFetch("/admin/categories", {
        method: "POST",
        body: JSON.stringify({ name: catName.trim(), slug: cleanSlug }),
      })
      setCatName("")
      setCatSlug("")
      flash(`Đã thêm danh mục "${catName.trim()}".`)
      loadAll()
      onCatalogChanged()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thêm được danh mục.")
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

  const handleExportOrdersCsv = () => {
    downloadCsv(
      `operon-orders-${new Date().toISOString().slice(0, 10)}.csv`,
      ["Mã đơn", "Email", "Trạng thái", "Cổng TT", "Mã CK", "Tổng (VND)", "Xu", "Ngày tạo"],
      orders.map((o) => [
        o.order_code,
        o.buyer_email ?? "",
        o.status,
        o.payment_method,
        o.transfer_code ?? "",
        o.total_credits * 1000,
        o.total_credits,
        o.created_at,
      ]),
    )
    flash("Đã xuất file CSV đơn hàng!")
  }

  const handleExportVaultCsv = () => {
    if (!vault) return
    downloadCsv(
      `operon-vault-${new Date().toISOString().slice(0, 10)}.csv`,
      ["SKU", "Sản phẩm", "Biến thể", "Sẵn kho", "Đang giữ", "Đã bán"],
      vault.summary.map((r) => [
        r.sku,
        r.product_name,
        r.variant_name,
        r.real_available,
        r.real_reserved,
        r.real_sold,
      ]),
    )
    flash("Đã xuất file CSV tồn kho!")
  }

  const handleSendReminders = async () => {
    try {
      const res = await apiFetch<{ expiring_count: number; emails_sent: number; marked_expired: number }>(
        "/admin/subscriptions/send-reminders",
        { method: "POST" },
      )
      flash(
        `Đã rà soát hạn: ${res.expiring_count} sắp hết hạn (${res.emails_sent} email nhắc), ${res.marked_expired} vừa hết hạn.`,
      )
      loadAll()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rà soát hạn thất bại.")
    }
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: React.ReactNode; badge?: number }> = [
    { id: "guide", label: "Bắt đầu", icon: <Sparkles className="h-4 w-4" /> },
    { id: "overview", label: "Tổng quan", icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      id: "orders",
      label: "Đơn hàng",
      icon: <ShoppingCart className="h-4 w-4" />,
      badge: overview?.pending_orders || undefined,
    },
    {
      id: "subs",
      label: "Gia hạn",
      icon: <CalendarClock className="h-4 w-4" />,
      badge: overview?.pending_subscriptions || undefined,
    },
    { id: "vault", label: "Kho Key", icon: <KeyRound className="h-4 w-4" /> },
    { id: "catalog", label: "Sản phẩm", icon: <Package className="h-4 w-4" /> },
    { id: "coupons", label: "Khuyến mãi", icon: <Tag className="h-4 w-4" /> },
    ...(me.is_admin
      ? [
          { id: "payments" as AdminTab, label: "Thanh toán", icon: <CreditCard className="h-4 w-4" /> },
          { id: "users" as AdminTab, label: "Phân quyền", icon: <Users className="h-4 w-4" /> },
        ]
      : []),
    { id: "announce", label: "Thông báo TG", icon: <Megaphone className="h-4 w-4" /> },
  ]

  return (
    <div className="space-y-6 pb-20">
      {/* Studio Topbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-5">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/10">
              <Shield className="h-4 w-4 text-emerald-400" />
            </div>
            <h1 className="text-xl font-semibold tracking-tight text-zinc-50">
              Merchant Studio
            </h1>
          </div>
          <p className="mt-1 text-xs text-zinc-400">
            Quản lý sản phẩm, ảnh bìa, kho key AES-256-GCM, cổng thanh toán và đơn hàng Operon Store.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => {
              setEditingProduct(null)
              setEditorOpen(true)
            }}
            className="btn-accent !px-3.5 !py-2 !text-xs"
          >
            <Plus className="h-3.5 w-3.5" />
            Thêm sản phẩm
          </button>
          <button onClick={loadAll} className="btn-secondary !px-3 !py-2 !text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Tải lại
          </button>
        </div>
      </div>

      {/* Notices */}
      {notice && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-300">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {notice}
        </div>
      )}
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {/* Main Layout: Sidebar (desktop) + Horizontal tabs (mobile) */}
      <div className="grid gap-6 lg:grid-cols-[215px_1fr]">
        <nav className="no-scrollbar flex gap-1.5 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {navItems.map((item) => {
            const active = tab === item.id
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`flex shrink-0 items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                  active
                    ? "border border-white/[0.1] bg-white/[0.08] text-zinc-50"
                    : "border border-transparent text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-200"
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  {item.label}
                </span>
                {item.badge ? (
                  <span className="mono rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                    {item.badge}
                  </span>
                ) : null}
              </button>
            )
          })}
        </nav>

        {/* Active Tab Content */}
        <div className="min-w-0">
          {tab === "guide" && (
            <AdminGuideTab
              overview={overview}
              onJump={(nextTab) => {
                if (nextTab === "payments" && !me.is_admin) {
                  setError("Mục Thanh toán chỉ dành cho Quản trị viên (admin).")
                  return
                }
                setTab(nextTab)
              }}
            />
          )}

          {tab === "overview" && overview && (
            <div className="space-y-5">
              <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  {
                    label: "Doanh thu hoàn thành",
                    val: formatVndFromXu(overview.revenue_credits),
                    sub: formatXu(overview.revenue_credits),
                  },
                  {
                    label: "Lãi gộp ước tính",
                    val: formatVndFromXu(overview.estimated_profit_credits),
                    sub: "Đã trừ giá vốn theo SKU",
                  },
                  {
                    label: "Đơn chờ thanh toán / duyệt",
                    val: String(overview.pending_orders),
                    sub: `Tổng ${overview.total_orders} đơn hàng`,
                  },
                  {
                    label: "Gói chờ kích hoạt",
                    val: String(overview.pending_subscriptions),
                    sub: `${overview.expiring_subscriptions} gói sắp hết hạn`,
                  },
                  {
                    label: "Key sẵn trong kho",
                    val: String(overview.available_keys),
                    sub: `${overview.low_stock_variants} SKU dưới ngưỡng 5`,
                  },
                  {
                    label: "Sức khỏe tích hợp",
                    val: `${overview.vault_encrypted ? "AES" : "!"} · ${overview.telegram_configured ? "TG" : "!"} · ${overview.resend_configured ? "Mail" : "!"}`,
                    sub: `SePay: ${overview.sepay_configured ? "Đã gắn" : "Chưa gắn"}`,
                  },
                ].map((k) => (
                  <div key={k.label} className="surface-card rounded-2xl p-5">
                    <div className="text-xs text-zinc-400">{k.label}</div>
                    <div className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
                      {k.val}
                    </div>
                    <div className="mt-1 text-[11px] text-zinc-500">{k.sub}</div>
                  </div>
                ))}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <button
                  onClick={() => setTab("orders")}
                  className="surface-card surface-card-hover rounded-xl p-4 text-left"
                >
                  <div className="text-xs font-medium text-zinc-200">Xử lý đơn hàng</div>
                  <div className="mt-1 text-[11px] text-zinc-400">
                    {overview.pending_orders} đơn cần kiểm tra →
                  </div>
                </button>
                <button
                  onClick={() => setTab("subs")}
                  className="surface-card surface-card-hover rounded-xl p-4 text-left"
                >
                  <div className="text-xs font-medium text-zinc-200">Kích hoạt thuê bao</div>
                  <div className="mt-1 text-[11px] text-zinc-400">
                    {overview.pending_subscriptions} gói đang chờ →
                  </div>
                </button>
                <button
                  onClick={() => setTab("payments")}
                  className="surface-card surface-card-hover rounded-xl p-4 text-left"
                >
                  <div className="text-xs font-medium text-zinc-200">Tài khoản VietQR</div>
                  <div className="mt-1 text-[11px] text-amber-300">
                    {overview.has_demo_bank_account
                      ? "Đang dùng STK demo — bấm cập nhật →"
                      : "Đã cấu hình STK nhận tiền →"}
                  </div>
                </button>
              </div>
            </div>
          )}

          {tab === "orders" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-400">Tổng {orders.length} đơn hàng gần nhất</span>
                <button
                  type="button"
                  disabled={orders.length === 0}
                  onClick={handleExportOrdersCsv}
                  className="btn-secondary !px-3 !py-1.5 !text-xs disabled:opacity-40"
                >
                  <Download className="h-3.5 w-3.5" />
                  Xuất CSV đơn hàng
                </button>
              </div>
              {orders.length === 0 ? (
                <div className="surface-card rounded-2xl p-10 text-center text-sm text-zinc-400">
                  Chưa có đơn hàng nào.
                </div>
              ) : (
                orders.map((o) => {
                  const st = orderStatusMeta(o.status)
                  const canApprove = o.status === "pending_payment" || o.status === "manual_review"
                  const serialDeliveries = (o.deliveries ?? []).filter(
                    (d) =>
                      d.delivery_type === "serial_stock" &&
                      typeof d.delivered_payload?.secret_payload === "string",
                  )
                  return (
                    <div key={o.id} className="surface-card rounded-2xl p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="mono text-sm font-semibold text-zinc-50">
                              {o.order_code}
                            </span>
                            <span className="text-xs text-zinc-400">{o.buyer_email}</span>
                          </div>
                          <div className="mt-1 text-[11px] text-zinc-500">
                            {formatDateTime(o.created_at)} · Cổng:{" "}
                            <code className="mono text-zinc-300">{o.payment_method}</code>
                            {o.transfer_code ? (
                              <>
                                {" "}
                                · Mã CK:{" "}
                                <code className="mono font-semibold text-emerald-400">
                                  {o.transfer_code}
                                </code>
                              </>
                            ) : null}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-sm font-semibold text-zinc-50">
                            {formatVndFromXu(o.total_credits)}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${st.className}`}
                          >
                            {st.label}
                          </span>
                          {canApprove && (
                            <button
                              onClick={() => handleConfirmPayment(o.id)}
                              className="btn-accent !px-3 !py-1.5 !text-xs"
                            >
                              Xác nhận đã nhận tiền
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="mt-3 space-y-1 text-xs text-zinc-400">
                        {(o.items ?? []).map((it) => (
                          <div key={it.id}>
                            • {it.product_name} — {it.variant_name} × {it.quantity}
                          </div>
                        ))}
                      </div>
                      {serialDeliveries.length > 0 && (
                        <div className="mt-3.5 space-y-2 border-t border-white/[0.06] pt-3">
                          {serialDeliveries.map((d) => (
                            <div
                              key={d.id}
                              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/[0.06] bg-[#0D0D10] px-3 py-2 text-xs"
                            >
                              <code className="mono text-zinc-200">
                                {String(d.delivered_payload?.public_hint ?? "***")}
                              </code>
                              <button
                                onClick={() => handleReplaceKey(o.id, d.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-medium text-amber-300 transition-colors hover:bg-amber-500/20"
                              >
                                <RotateCcw className="h-3 w-3" />
                                Đổi key bảo hành
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          )}

          {tab === "subs" && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs text-zinc-400">
                  Cron tự động cập nhật trạng thái 09:00 hằng ngày (UTC+7)
                </span>
                <button
                  type="button"
                  onClick={handleSendReminders}
                  className="btn-secondary !px-3 !py-1.5 !text-xs"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Rà soát &amp; Gửi nhắc gia hạn
                </button>
              </div>
              {subs.length === 0 ? (
                <div className="surface-card rounded-2xl p-10 text-center text-sm text-zinc-400">
                  Chưa có gói thuê bao nào cần theo dõi.
                </div>
              ) : (
                subs.map((s) => {
                  const st = subStatusMeta(s.status)
                  return (
                    <div
                      key={s.id}
                      className="surface-card flex flex-col justify-between gap-3 rounded-2xl p-5 sm:flex-row sm:items-center"
                    >
                      <div className="text-xs">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-100">
                            {s.product_name}
                          </span>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${st.className}`}
                          >
                            {st.label}
                          </span>
                        </div>
                        <div className="mt-1.5 text-zinc-400">
                          {s.variant_name} · {s.duration_months} tháng · TK nhận:{" "}
                          <code className="mono font-medium text-zinc-200">{s.target_account}</code>
                        </div>
                        <div className="mt-0.5 text-zinc-500">
                          Khách: {s.buyer_email} · Hết hạn:{" "}
                          <span className="text-zinc-300">{formatDate(s.expires_at)}</span>
                          {s.admin_note ? ` · Note: ${s.admin_note}` : ""}
                        </div>
                      </div>
                      <button
                        onClick={() => {
                          setActivatingSub(s)
                          setSubNote(s.admin_note ?? "")
                          setSubExtraMonths(0)
                        }}
                        className="btn-primary shrink-0 !px-3.5 !py-2 !text-xs"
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
            <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-400">
                    Tự động nhả key giữ chỗ quá 15 phút mỗi 10 phút
                  </span>
                  <button
                    type="button"
                    onClick={handleExportVaultCsv}
                    className="btn-secondary !px-3 !py-1.5 !text-xs"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Xuất CSV tồn kho
                  </button>
                </div>
                <div className="surface-card overflow-x-auto rounded-2xl">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-white/[0.08] bg-white/[0.02] text-zinc-400">
                      <tr>
                        <th className="px-4 py-3 font-medium">SKU</th>
                        <th className="px-4 py-3 font-medium">Sản phẩm</th>
                        <th className="px-4 py-3 text-right font-medium">Sẵn</th>
                        <th className="px-4 py-3 text-right font-medium">Giữ</th>
                        <th className="px-4 py-3 text-right font-medium">Đã bán</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/[0.06]">
                      {vault.summary.map((row) => (
                        <tr key={row.variant_id}>
                          <td className="mono px-4 py-3 font-medium text-zinc-100">{row.sku}</td>
                          <td className="px-4 py-3 text-zinc-400">
                            {row.product_name} — {row.variant_name}
                          </td>
                          <td
                            className={`px-4 py-3 text-right font-semibold ${
                              row.real_available < 5 ? "text-rose-400" : "text-emerald-400"
                            }`}
                          >
                            {row.real_available}
                          </td>
                          <td className="px-4 py-3 text-right text-amber-400">{row.real_reserved}</td>
                          <td className="px-4 py-3 text-right text-zinc-500">{row.real_sold}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="surface-card rounded-2xl p-4">
                  <div className="mb-3 text-xs font-semibold text-zinc-300">
                    Key nhập gần đây (đã che)
                  </div>
                  <div className="max-h-64 space-y-1.5 overflow-y-auto text-xs">
                    {vault.items.map((it) => (
                      <div
                        key={it.id}
                        className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-[#0D0D10] px-3 py-2"
                      >
                        <div>
                          <span className="mono font-medium text-zinc-100">{it.public_hint}</span>
                          <span className="ml-2 text-zinc-500">
                            {it.sku} · {it.batch_code}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {it.is_encrypted && (
                            <span className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                              AES-256
                            </span>
                          )}
                          <span className="text-[11px] text-zinc-400">{it.status}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <form onSubmit={handleImportVault} className="surface-card h-fit space-y-3.5 rounded-2xl p-5">
                <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                  <Upload className="h-4 w-4 text-emerald-400" />
                  Import hàng loạt vào kho
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">Chọn SKU</label>
                  <select
                    value={importVariantId}
                    onChange={(e) => setImportVariantId(e.target.value)}
                    className="input-dark !py-2 !text-xs"
                  >
                    {vault.summary.map((row) => (
                      <option key={row.variant_id} value={row.variant_id}>
                        {row.sku} — {row.product_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Mã lô (batch_code)
                  </label>
                  <input
                    type="text"
                    value={importBatch}
                    onChange={(e) => setImportBatch(e.target.value)}
                    placeholder="vd: lo-thang-12-ncc1"
                    className="input-dark !py-2 !text-xs"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-zinc-300">
                    Danh sách key / account (mỗi dòng 1 mục)
                  </label>
                  <textarea
                    rows={7}
                    required
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder={"XXXXX-XXXXX-XXXXX-XXXXX\nuser|pass|2fa"}
                    className="input-dark mono !text-xs"
                  />
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={importAnnounce}
                    onChange={(e) => setImportAnnounce(e.target.checked)}
                    className="accent-emerald-500"
                  />
                  Đăng thông báo restock lên Group Announcement
                </label>
                <button type="submit" className="btn-accent w-full !py-2.5 !text-xs">
                  Mã hóa &amp; Nhập kho
                </button>
              </form>
            </div>
          )}

          {tab === "catalog" && catalog && (
            <div className="space-y-5">
              {/* Quick Category Bar */}
              <form
                onSubmit={handleCreateCategory}
                className="surface-card flex flex-wrap items-center gap-2.5 rounded-2xl p-4"
              >
                <span className="mr-1 text-xs font-medium text-zinc-400">Danh mục mới:</span>
                <input
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="Tên danh mục (vd: API Credits)"
                  className="input-dark !w-52 !py-1.5 !text-xs"
                />
                <input
                  value={catSlug}
                  onChange={(e) => setCatSlug(e.target.value)}
                  placeholder="slug (tùy chọn)"
                  className="input-dark mono !w-40 !py-1.5 !text-xs"
                />
                <button type="submit" className="btn-secondary !px-3 !py-1.5 !text-xs">
                  <Plus className="h-3.5 w-3.5" /> Thêm danh mục
                </button>
              </form>

              {/* Product List */}
              <div className="space-y-3">
                {catalog.products.map((p) => {
                  const minPrice = p.variants.length
                    ? Math.min(...p.variants.map((v) => v.price_credits))
                    : 0
                  const maxCost = p.variants.length
                    ? Number(p.variants[0]?.fulfillment_payload?.cost_credits ?? 0)
                    : 0
                  const profitSample = minPrice - maxCost
                  return (
                    <div
                      key={p.id}
                      className={`surface-card rounded-2xl p-4 transition-opacity ${
                        p.is_active === false ? "opacity-60" : ""
                      }`}
                    >
                      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="flex items-start gap-3.5">
                          <div className="h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-white/[0.08] bg-[#141418]">
                            {p.thumbnail_url ? (
                              <img
                                src={p.thumbnail_url}
                                alt={p.name}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-zinc-500">
                                <ImageIcon className="h-5 w-5" />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-zinc-50">{p.name}</span>
                              {p.fulfillment_config?.badge && (
                                <span className="rounded border border-white/15 bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-300">
                                  {p.fulfillment_config.badge}
                                </span>
                              )}
                              <span
                                className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                                  p.is_active !== false
                                    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                                    : "border-white/10 bg-white/5 text-zinc-400"
                                }`}
                              >
                                {p.is_active !== false ? "Đang bán" : "Đã ẩn"}
                              </span>
                              {p.visibility === "tenant_only" && (
                                <span className="rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                                  Nội bộ
                                </span>
                              )}
                            </div>
                            <div className="mt-1 text-xs text-zinc-400">
                              {p.category_name} · {p.variants.length} biến thể · Từ{" "}
                              <span className="font-medium text-zinc-200">
                                {formatVndFromXu(minPrice)}
                              </span>{" "}
                              · Lãi mẫu{" "}
                              <span className="text-emerald-400">
                                {formatVndFromXu(profitSample)}
                              </span>
                            </div>
                            {!p.thumbnail_url && (
                              <div className="mt-1 text-[11px] text-amber-300">
                                Chưa có ảnh bìa — bấm Sửa để upload ảnh 16:10
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            onClick={() => navigate(`/p/${p.slug}`)}
                            className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                            title="Xem trang sản phẩm"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </button>
                          <button
                            onClick={() => {
                              setEditingProduct(p)
                              setEditorOpen(true)
                            }}
                            className="btn-primary !px-3 !py-1.5 !text-xs"
                          >
                            <Edit3 className="h-3.5 w-3.5" /> Sửa
                          </button>
                          <button
                            onClick={() => handleToggleProductActive(p)}
                            className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                            title={p.is_active === false ? "Hiện sản phẩm" : "Ẩn sản phẩm"}
                          >
                            {p.is_active === false ? (
                              <Eye className="h-3.5 w-3.5" />
                            ) : (
                              <EyeOff className="h-3.5 w-3.5" />
                            )}
                          </button>
                          <button
                            onClick={() => handleDeleteProduct(p)}
                            className="rounded-lg border border-white/[0.08] p-1.5 text-zinc-400 transition-colors hover:border-rose-500/30 hover:text-rose-400"
                            title="Xóa sản phẩm"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {tab === "coupons" && (
            <AdminCouponsTab
              onSaved={(msg) => {
                flash(msg)
              }}
            />
          )}

          {tab === "payments" && me.is_admin && (
            <AdminPaymentsTab
              onSaved={(msg) => {
                flash(msg)
                loadAll()
                onCatalogChanged()
              }}
            />
          )}

          {tab === "users" && me.is_admin && (
            <AdminUsersTab
              currentUserId={me.user.id}
              onSaved={(msg) => {
                flash(msg)
                loadAll()
              }}
            />
          )}

          {tab === "announce" && (
            <form onSubmit={handleAnnounce} className="surface-card max-w-xl space-y-4 rounded-2xl p-6">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  Gửi bản tin tới Tu Quet - Announcement
                </h2>
                <p className="mt-1 text-xs text-zinc-400">
                  Tin nhắn được bắn qua bot <code className="mono text-zinc-200">@FlowupAI_bot</code> vào kênh thông báo chung.
                </p>
              </div>
              <textarea
                rows={5}
                required
                value={announceMsg}
                onChange={(e) => setAnnounceMsg(e.target.value)}
                placeholder="vd: Đã về thêm lô Office LTSC 2024 và ưu đãi gia hạn Workspace + Gemini 12 tháng..."
                className="input-dark"
              />
              <button type="submit" className="btn-accent">
                <Send className="h-3.5 w-3.5" />
                Gửi thông báo ngay
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Product Editor Modal */}
      {editorOpen && catalog && (
        <AdminProductEditor
          product={editingProduct}
          categories={catalog.categories}
          onClose={() => setEditorOpen(false)}
          onSaved={(msg) => {
            setEditorOpen(false)
            flash(msg)
            loadAll()
            onCatalogChanged()
          }}
        />
      )}

      {/* Activate / Extend Subscription Modal */}
      {activatingSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleActivateSubSubmit}
            className="surface-card w-full max-w-md space-y-4 rounded-2xl p-6"
          >
            <div>
              <h3 className="text-base font-semibold text-zinc-50">
                Kích hoạt / Gia hạn gói thuê bao
              </h3>
              <p className="mt-1 text-xs text-zinc-400">
                {activatingSub.product_name} ({activatingSub.variant_name}) ·{" "}
                <code className="mono text-zinc-200">{activatingSub.target_account}</code>
              </p>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Ghi chú nội bộ (nguồn cấp, slot, team...)
              </label>
              <input
                value={subNote}
                onChange={(e) => setSubNote(e.target.value)}
                placeholder="vd: Team Google #2, slot 4"
                className="input-dark"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                Cộng thêm số tháng (0 = theo đúng gói đã mua)
              </label>
              <input
                type="number"
                min={0}
                value={subExtraMonths}
                onChange={(e) => setSubExtraMonths(Number(e.target.value))}
                className="input-dark mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setActivatingSub(null)}
                className="btn-secondary"
              >
                Hủy
              </button>
              <button type="submit" className="btn-accent">
                Xác nhận &amp; Gửi email
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
