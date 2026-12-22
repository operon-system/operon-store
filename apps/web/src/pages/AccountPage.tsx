import { useEffect, useState } from "react"
import {
  LogOut,
  Coins,
  KeyRound,
  CalendarClock,
  Eye,
  EyeOff,
  Copy,
  Check,
  RefreshCw,
  Shield,
  AlertCircle,
} from "lucide-react"
import { supabase } from "../lib/supabase"
import { apiFetch } from "../lib/api"
import {
  copyToClipboard,
  formatDate,
  formatDateTime,
  formatVndFromXu,
  formatXu,
  orderStatusMeta,
  subStatusMeta,
} from "../lib/format"
import type { MeResponse, OrderRecord, SubscriptionRecord, CartItem } from "../lib/types"

interface AccountPageProps {
  me: MeResponse | null
  onAuthChange: () => void
  onRenewSubscription: (item: CartItem) => void
  navigate: (path: string) => void
}

export function AccountPage({
  me,
  onAuthChange,
  onRenewSubscription,
  navigate,
}: AccountPageProps) {
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [authMsg, setAuthMsg] = useState("")
  const [authErr, setAuthErr] = useState("")
  const [authLoading, setAuthLoading] = useState(false)

  const [tab, setTab] = useState<"subs" | "orders">("subs")
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [subs, setSubs] = useState<SubscriptionRecord[]>([])
  const [loadingData, setLoadingData] = useState(false)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [copiedId, setCopiedId] = useState("")

  const loadAccountData = async () => {
    if (!me) return
    setLoadingData(true)
    try {
      const [oRes, sRes] = await Promise.all([
        apiFetch<{ orders: OrderRecord[] }>("/me/orders"),
        apiFetch<{ subscriptions: SubscriptionRecord[] }>("/me/subscriptions"),
      ])
      setOrders(oRes.orders ?? [])
      setSubs(sRes.subscriptions ?? [])
    } finally {
      setLoadingData(false)
    }
  }

  useEffect(() => {
    if (me) loadAccountData()
  }, [me?.user?.id])

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthErr("")
    setAuthMsg("")
    setAuthLoading(true)
    try {
      if (authMode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email, password })
        if (error) throw error
        onAuthChange()
      } else {
        const { error } = await supabase.auth.signUp({ email, password })
        if (error) throw error
        setAuthMsg("Đã tạo tài khoản! Kiểm tra email xác nhận (hoặc đăng nhập ngay nếu không yêu cầu verify).")
      }
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : "Đăng nhập thất bại.")
    } finally {
      setAuthLoading(false)
    }
  }

  if (!me) {
    return (
      <div className="mx-auto max-w-md pb-20">
        <div className="rounded-3xl border border-zinc-200 bg-white p-7 shadow-sm">
          <h1 className="text-xl font-bold text-zinc-950">
            {authMode === "signin" ? "Đăng nhập Operon ID" : "Đăng ký tài khoản mới"}
          </h1>
          <p className="mt-1 text-xs text-zinc-500">
            Dùng chung tài khoản hệ sinh thái Operon để quản lý Ví Xu, key đã mua và lịch gia hạn.
          </p>

          <form onSubmit={handleAuth} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Mật khẩu</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
              />
            </div>

            {authErr && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {authErr}
              </div>
            )}
            {authMsg && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
                {authMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full rounded-xl bg-zinc-950 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
            >
              {authLoading ? "Đang xử lý..." : authMode === "signin" ? "Đăng nhập" : "Tạo tài khoản"}
            </button>
          </form>

          <button
            onClick={() => {
              setAuthMode(authMode === "signin" ? "signup" : "signin")
              setAuthErr("")
              setAuthMsg("")
            }}
            className="mt-4 w-full text-center text-xs font-medium text-zinc-600 hover:text-zinc-950"
          >
            {authMode === "signin"
              ? "Chưa có tài khoản? Đăng ký ngay"
              : "Đã có tài khoản? Quay lại đăng nhập"}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-20">
      <div className="flex flex-col gap-4 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-zinc-950">
              {me.profile?.full_name || me.user.email}
            </h1>
            {me.is_admin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-950 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <Shield className="h-3 w-3" /> Superadmin
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-zinc-500">{me.user.email}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {me.wallets.map((w) => (
            <div
              key={w.tenant_id}
              className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2"
            >
              <Coins className="h-4 w-4 text-emerald-600" />
              <div>
                <div className="text-[10px] font-medium uppercase text-emerald-700">
                  {w.tenant_name}
                </div>
                <div className="text-sm font-bold text-emerald-950">
                  {formatXu(w.balance_credits)}
                </div>
              </div>
            </div>
          ))}
          {me.is_admin && (
            <button
              onClick={() => navigate("/admin")}
              className="rounded-xl bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              Vào trang Quản trị
            </button>
          )}
          <button
            onClick={async () => {
              await supabase.auth.signOut()
              onAuthChange()
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-zinc-200 bg-white p-1">
          <button
            onClick={() => setTab("subs")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              tab === "subs" ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Gói thuê bao ({subs.length})
          </button>
          <button
            onClick={() => setTab("orders")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold ${
              tab === "orders" ? "bg-zinc-950 text-white" : "text-zinc-600 hover:text-zinc-950"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Đơn hàng &amp; Key ({orders.length})
          </button>
        </div>
        <button
          onClick={loadAccountData}
          className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {tab === "subs" && (
        <div className="space-y-3">
          {subs.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              Bạn chưa có gói thuê bao theo tháng nào.
            </div>
          ) : (
            subs.map((s) => {
              const st = subStatusMeta(s.status)
              return (
                <div
                  key={s.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-zinc-200 bg-white p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-zinc-950">{s.product_name}</span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}>
                        {st.label}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-500">
                      {s.variant_name} · TK: <span className="mono font-medium text-zinc-800">{s.target_account}</span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-500">
                      Bắt đầu: {formatDate(s.started_at)} · Hết hạn:{" "}
                      <span className="font-semibold text-zinc-900">{formatDate(s.expires_at)}</span>
                    </div>
                  </div>
                  <button
                    onClick={() =>
                      onRenewSubscription({
                        variant_id: s.variant_id,
                        product_id: s.product_id,
                        product_slug: "",
                        product_name: s.product_name,
                        variant_name: s.variant_name,
                        sku: "RENEW",
                        price_credits: 0,
                        quantity: 1,
                        delivery_mode: "subscription_months",
                        target_account: s.target_account,
                        renew_subscription_id: s.id,
                      })
                    }
                    className="shrink-0 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Gia hạn thêm
                  </button>
                </div>
              )
            })
          )}
        </div>
      )}

      {tab === "orders" && (
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-zinc-200 bg-white p-10 text-center text-sm text-zinc-500">
              Bạn chưa có đơn hàng nào.
            </div>
          ) : (
            orders.map((o) => {
              const st = orderStatusMeta(o.status)
              const keyDeliveries = (o.deliveries ?? []).filter(
                (d) => typeof d.delivered_payload?.secret_payload === "string",
              )
              return (
                <div key={o.id} className="rounded-2xl border border-zinc-200 bg-white p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="mono text-sm font-bold text-zinc-950">{o.order_code}</span>
                      <span className="ml-2 text-xs text-zinc-400">{formatDateTime(o.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-zinc-950">
                        {formatVndFromXu(o.total_credits)}
                      </span>
                      <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}>
                        {st.label}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 space-y-1 text-xs text-zinc-600">
                    {(o.items ?? []).map((it) => (
                      <div key={it.id}>
                        • {it.product_name} — {it.variant_name} × {it.quantity}
                      </div>
                    ))}
                  </div>
                  {keyDeliveries.length > 0 && (
                    <div className="mt-3 space-y-2 border-t border-zinc-100 pt-3">
                      {keyDeliveries.map((d) => {
                        const val = String(d.delivered_payload.secret_payload ?? "")
                        const show = revealed[d.id]
                        return (
                          <div key={d.id} className="flex items-center gap-2 rounded-xl bg-zinc-50 px-3 py-2">
                            <code className="mono flex-1 break-all text-xs font-semibold text-zinc-900">
                              {show ? val : "••••••••••••••••••••••••"}
                            </code>
                            <button
                              onClick={() => setRevealed((r) => ({ ...r, [d.id]: !r[d.id] }))}
                              className="rounded-lg p-1.5 text-zinc-500 hover:bg-white hover:text-zinc-900"
                              title={show ? "Ẩn" : "Hiện"}
                            >
                              {show ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                            </button>
                            <button
                              onClick={async () => {
                                if (await copyToClipboard(val)) {
                                  setCopiedId(d.id)
                                  setTimeout(() => setCopiedId(""), 1500)
                                }
                              }}
                              className="rounded-lg bg-zinc-900 px-2.5 py-1 text-[11px] font-semibold text-white"
                            >
                              {copiedId === d.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>
      )}
    </div>
  )
}
