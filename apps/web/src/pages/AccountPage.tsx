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
  Lock,
  CheckCircle2,
  ArrowLeft,
  Download,
} from "lucide-react"
import { supabase } from "../lib/supabase"
import { apiFetch } from "../lib/api"
import {
  copyToClipboard,
  downloadTextFile,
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
  const [authMode, setAuthMode] = useState<"signin" | "signup" | "forgot" | "recovery">("signin")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [authMsg, setAuthMsg] = useState("")
  const [authErr, setAuthErr] = useState("")
  const [authLoading, setAuthLoading] = useState(false)

  // Change / recovery password state
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [pwLoading, setPwLoading] = useState(false)
  const [pwMsg, setPwMsg] = useState("")
  const [pwErr, setPwErr] = useState("")

  const [tab, setTab] = useState<"subs" | "orders" | "security">("subs")
  const [orders, setOrders] = useState<OrderRecord[]>([])
  const [subs, setSubs] = useState<SubscriptionRecord[]>([])
  const [loadingData, setLoadingData] = useState(false)
  const [revealed, setRevealed] = useState<Record<string, boolean>>({})
  const [copiedId, setCopiedId] = useState("")

  useEffect(() => {
    const hash = window.location.hash || ""
    if (hash.includes("type=recovery")) {
      setAuthMode("recovery")
      setTab("security")
    }
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") {
        setAuthMode("recovery")
        setTab("security")
      }
    })
    return () => sub.subscription.unsubscribe()
  }, [])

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
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (error) throw error
        onAuthChange()
      } else if (authMode === "signup") {
        const { error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/account` },
        })
        if (error) throw error
        setAuthMsg(
          "Đã tạo tài khoản! Vui lòng kiểm tra email xác nhận trước khi đăng nhập.",
        )
      } else if (authMode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/account`,
        })
        if (error) throw error
        setAuthMsg(
          "Đã gửi liên kết đặt lại mật khẩu tới email của bạn (kiểm tra cả mục Spam nếu chưa thấy).",
        )
      }
    } catch (err) {
      setAuthErr(err instanceof Error ? err.message : "Thao tác thất bại.")
    } finally {
      setAuthLoading(false)
    }
  }

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault()
    setPwErr("")
    setPwMsg("")
    if (newPassword.length < 8) {
      setPwErr("Mật khẩu mới phải có ít nhất 8 ký tự.")
      return
    }
    if (newPassword !== confirmPassword) {
      setPwErr("Mật khẩu xác nhận không khớp.")
      return
    }
    setPwLoading(true)
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword })
      if (error) throw error
      setNewPassword("")
      setConfirmPassword("")
      setPwMsg("Đã cập nhật mật khẩu thành công!")
      if (authMode === "recovery") {
        window.history.replaceState({}, "", "/account")
        setAuthMode("signin")
        onAuthChange()
      }
    } catch (err) {
      setPwErr(err instanceof Error ? err.message : "Không thể đổi mật khẩu.")
    } finally {
      setPwLoading(false)
    }
  }

  if (!me || authMode === "recovery") {
    if (authMode === "recovery" && me) {
      return (
        <div className="mx-auto max-w-md pb-20">
          <div className="surface-card rounded-2xl p-7">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03]">
              <Lock className="h-4 w-4 text-zinc-200" />
            </div>
            <h1 className="mt-4 text-xl font-semibold tracking-tight text-zinc-50">
              Đặt mật khẩu mới
            </h1>
            <p className="mt-1.5 text-xs text-zinc-400">
              Nhập mật khẩu mới tối thiểu 8 ký tự cho tài khoản <span className="mono text-zinc-200">{me.user.email}</span>.
            </p>
            <form onSubmit={handleUpdatePassword} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">Mật khẩu mới</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Tối thiểu 8 ký tự"
                  className="input-dark"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">Nhập lại mật khẩu mới</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Xác nhận mật khẩu"
                  className="input-dark"
                />
              </div>
              {pwErr && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  {pwErr}
                </div>
              )}
              {pwMsg && (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {pwMsg}
                </div>
              )}
              <button type="submit" disabled={pwLoading} className="btn-primary w-full !py-3">
                {pwLoading ? "Đang cập nhật..." : "Lưu mật khẩu mới"}
              </button>
            </form>
          </div>
        </div>
      )
    }

    return (
      <div className="mx-auto max-w-md pb-20">
        <div className="surface-card rounded-2xl p-7">
          {authMode === "forgot" && (
            <button
              onClick={() => {
                setAuthMode("signin")
                setAuthErr("")
                setAuthMsg("")
              }}
              className="mb-4 inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Quay lại đăng nhập
            </button>
          )}
          <h1 className="text-xl font-semibold tracking-tight text-zinc-50">
            {authMode === "signin"
              ? "Đăng nhập Operon ID"
              : authMode === "signup"
                ? "Đăng ký tài khoản mới"
                : "Quên mật khẩu"}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">
            {authMode === "forgot"
              ? "Nhập email đăng ký để nhận liên kết đặt lại mật khẩu qua hộp thư."
              : "Dùng chung tài khoản hệ sinh thái Operon để quản lý Ví Xu, key đã mua và lịch gia hạn tự động."}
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

            {authMode !== "forgot" && (
              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="block text-xs font-medium text-zinc-300">Mật khẩu</label>
                  {authMode === "signin" && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("forgot")
                        setAuthErr("")
                        setAuthMsg("")
                      }}
                      className="text-[11px] text-zinc-400 transition-colors hover:text-zinc-100"
                    >
                      Quên mật khẩu?
                    </button>
                  )}
                </div>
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
            )}

            {authErr && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                {authErr}
              </div>
            )}
            {authMsg && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {authMsg}
              </div>
            )}

            <button type="submit" disabled={authLoading} className="btn-primary w-full !py-3">
              {authLoading
                ? "Đang xử lý..."
                : authMode === "signin"
                  ? "Đăng nhập"
                  : authMode === "signup"
                    ? "Tạo tài khoản"
                    : "Gửi liên kết đặt lại"}
            </button>
          </form>

          {authMode !== "forgot" && (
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
          )}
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
        <div className="no-scrollbar inline-flex max-w-full overflow-x-auto rounded-xl border border-white/[0.08] bg-[#111114] p-1">
          <button
            onClick={() => setTab("subs")}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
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
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === "orders"
                ? "bg-zinc-50 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <KeyRound className="h-3.5 w-3.5" />
            Đơn hàng &amp; Key ({orders.length})
          </button>
          <button
            onClick={() => setTab("security")}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              tab === "security"
                ? "bg-zinc-50 text-zinc-950"
                : "text-zinc-400 hover:text-zinc-100"
            }`}
          >
            <Lock className="h-3.5 w-3.5" />
            Bảo mật
          </button>
        </div>
        {tab !== "security" && (
          <button onClick={loadAccountData} className="btn-secondary !px-3 !py-1.5 !text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
            Làm mới
          </button>
        )}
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
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-medium text-zinc-400">
                          Key / Tài khoản đã giao ({keyDeliveries.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            const lines = keyDeliveries.map((d) =>
                              String(d.delivered_payload.secret_payload ?? ""),
                            )
                            downloadTextFile(`${o.order_code}-keys.txt`, lines.join("\n"))
                          }}
                          className="btn-secondary !px-2.5 !py-1 !text-[11px]"
                        >
                          <Download className="h-3 w-3" />
                          Tải .txt
                        </button>
                      </div>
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

      {tab === "security" && (
        <div className="max-w-md space-y-4">
          {import.meta.env.VITE_OPERON_ACCOUNT_URL && (
            <div className="surface-card flex items-center justify-between gap-3 rounded-2xl p-4">
              <div>
                <div className="text-xs font-semibold text-zinc-100">Operon ID</div>
                <p className="mt-0.5 text-[11px] text-zinc-400">
                  Quản lý hồ sơ, mật khẩu &amp; bảo mật tập trung.
                </p>
              </div>
              <a
                href={`${String(import.meta.env.VITE_OPERON_ACCOUNT_URL).replace(/\/$/, "")}/?return_to=${encodeURIComponent(window.location.href)}`}
                className="btn-secondary shrink-0 !px-3 !py-1.5 !text-xs"
              >
                Mở Operon ID
              </a>
            </div>
          )}
          <form onSubmit={handleUpdatePassword} className="surface-card space-y-4 rounded-2xl p-6">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Đổi mật khẩu tài khoản</h2>
            <p className="mt-1 text-xs text-zinc-400">
              Khuyến nghị dùng mật khẩu mạnh tối thiểu 8 ký tự gồm chữ hoa, chữ thường, số và ký tự đặc biệt.
            </p>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Mật khẩu mới</label>
            <input
              type="password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Tối thiểu 8 ký tự"
              className="input-dark"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Xác nhận mật khẩu mới</label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Nhập lại mật khẩu mới"
              className="input-dark"
            />
          </div>
          {pwErr && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3 py-2.5 text-xs text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {pwErr}
            </div>
          )}
          {pwMsg && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {pwMsg}
            </div>
          )}
          <button type="submit" disabled={pwLoading} className="btn-primary !px-5">
            {pwLoading ? "Đang cập nhật..." : "Cập nhật mật khẩu"}
          </button>
          </form>
        </div>
      )}
    </div>
  )
}
