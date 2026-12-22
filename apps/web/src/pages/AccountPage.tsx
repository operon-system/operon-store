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
  storeRoleMeta,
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
        setAuthMsg("Đã tạo tài khoản! Kiểm tra email xác nhận (hoặc đăng nhập ngay nếu không yêu cầu xác thực).")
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
        <div className="surface-card rounded-2xl p-7">
          <h1 className="text-xl font-semibold tracking-tight text-zinc-50">
            {authMode === "signin" ? "Đăng nhập Operon ID" : "Đăng ký tài khoản mới"}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            Dùng chung tài khoản hệ sinh thái Operon để quản lý Ví Xu, key đã mua và lịch gia hạn tự động.
          </p>

          <form onSubmit={handleAuth} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="input-dark"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-300">Mật khẩu</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="input-dark"
              />
            </div>

            {authErr && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {authErr}
              </div>
            )}
            {authMsg && (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300">
                {authMsg}
              </div>
            )}

            <button type="submit" disabled={authLoading} className="btn-primary w-full !py-3">
              {authLoading ? "Đang xử lý..." : authMode === "signin" ? "Đăng nhập" : "Tạo tài khoản"}
            </button>
          </form>

          <button
            onClick={() => {
              setAuthMode(authMode === "signin" ? "signup" : "signin")
              setAuthErr("")
              setAuthMsg("")
            }}
            className="mt-4 w-full text-center text-xs text-zinc-400 transition-colors hover:text-zinc-100"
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
      <div className="surface-card flex flex-col gap-4 rounded-2xl p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold text-zinc-50">
              {me.profile?.full_name || me.user.email}
            </h1>
            {(() => {
              const rm = storeRoleMeta(me.store_role ?? (me.is_admin ? "admin" : "customer"))
              return (
                <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${rm.className}`}>
                  <Shield className="h-3 w-3" /> {rm.label}
                </span>
              )
            })()}
          </div>
          <p className="mt-0.5 text-xs text-zinc-400">
            {me.user.email}
            {me.store_role === "reseller" && (me.discount_percent ?? 0) > 0 && (
              <span className="ml-2 font-medium text-amber-400">
                · Chiết khấu đại lý {me.discount_percent}%
              </span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {me.wallets.map((w) => (
            <div
              key={w.tenant_id}
              className="flex items-center gap-2.5 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] px-3.5 py-2"
            >
              <Coins className="h-4 w-4 text-emerald-400" />
              <div>
                <div className="text-[10px] uppercase tracking-wider text-emerald-400">
                  {w.tenant_name}
                </div>
                <div className="mono text-sm font-semibold text-zinc-50">
                  {formatXu(w.balance_credits)}
                </div>
              </div>
            </div>
          ))}
          {(me.is_staff || me.is_admin) && (
            <button onClick={() => navigate("/admin")} className="btn-primary !px-3.5 !py-2 !text-xs">
              Vào Merchant Studio
            </button>
          )}
          <button
            onClick={async () => {
              await supabase.auth.signOut()
              onAuthChange()
            }}
            className="btn-secondary !px-3.5 !py-2 !text-xs"
          >
            <LogOut className="h-3.5 w-3.5" />
            Đăng xuất
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-white/[0.08] bg-[#111114] p-1">
          <button
            onClick={() => setTab("subs")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === "subs"
                ? "bg-zinc-50 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Gói thuê bao ({subs.length})
          </button>
          <button
            onClick={() => setTab("orders")}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === "orders"
                ? "bg-zinc-50 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Đơn hàng &amp; Key ({orders.length})
          </button>
        </div>
        <button onClick={loadAccountData} className="btn-secondary !px-3 !py-1.5 !text-xs">
          <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
          Làm mới
        </button>
      </div>

      {tab === "subs" && (
        <div className="space-y-3">
          {subs.length === 0 ? (
            <div className="surface-card rounded-2xl p-10 text-center text-sm text-zinc-400">
              Bạn chưa có gói thuê bao theo tháng nào.
            </div>
          ) : (
            subs.map((s) => {
              const st = subStatusMeta(s.status)
              return (
                <div
                  key={s.id}
                  className="surface-card flex flex-col justify-between gap-4 rounded-2xl p-5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-100">{s.product_name}</span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${st.className}`}
                      >
                        {st.label}
                      </span>
                    </div>
                    <div className="mt-1.5 text-xs text-zinc-400">
                      {s.variant_name} · TK:{" "}
                      <span className="mono font-medium text-zinc-200">{s.target_account}</span>
                    </div>
                    <div className="mt-1 text-xs text-zinc-500">
                      Bắt đầu: {formatDate(s.started_at)} · Hết hạn:{" "}
                      <span className="font-medium text-zinc-200">{formatDate(s.expires_at)}</span>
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
                    className="btn-accent shrink-0 !px-4 !py-2 !text-xs"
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
            <div className="surface-card rounded-2xl p-10 text-center text-sm text-zinc-400">
              Bạn chưa có đơn hàng nào.
            </div>
          ) : (
            orders.map((o) => {
              const st = orderStatusMeta(o.status)
              const keyDeliveries = (o.deliveries ?? []).filter(
                (d) => typeof d.delivered_payload?.secret_payload === "string",
              )
              return (
                <div key={o.id} className="surface-card rounded-2xl p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="mono text-sm font-semibold text-zinc-100">{o.order_code}</span>
                      <span className="ml-2.5 text-xs text-zinc-500">{formatDateTime(o.created_at)}</span>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="text-sm font-semibold text-zinc-50">
                        {formatVndFromXu(o.total_credits)}
                      </span>
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${st.className}`}
                      >
                        {st.label}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs text-zinc-400">
                    {(o.items ?? []).map((it) => (
                      <div key={it.id}>
                        • {it.product_name} — {it.variant_name} × {it.quantity}
                      </div>
                    ))}
                  </div>
                  {keyDeliveries.length > 0 && (
                    <div className="mt-3.5 space-y-2 border-t border-white/[0.06] pt-3.5">
                      {keyDeliveries.map((d) => {
                        const val = String(d.delivered_payload.secret_payload ?? "")
                        const show = revealed[d.id]
                        return (
                          <div
                            key={d.id}
                            className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0D0D10] px-3 py-2"
                          >
                            <code className="mono flex-1 break-all text-xs font-medium text-emerald-300">
                              {show ? val : "••••••••••••••••••••••••"}
                            </code>
                            <button
                              onClick={() => setRevealed((r) => ({ ...r, [d.id]: !r[d.id] }))}
                              className="rounded-lg p-1.5 text-zinc-400 transition-colors hover:bg-white/[0.06] hover:text-zinc-100"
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
                              className="btn-secondary !px-2.5 !py-1 !text-[11px]"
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
