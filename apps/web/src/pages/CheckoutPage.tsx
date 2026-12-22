import { useEffect, useMemo, useState } from "react"
import {
  QrCode,
  Coins,
  Smartphone,
  Wallet,
  Copy,
  Check,
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertCircle,
  KeyRound,
  ShieldCheck,
  Lock,
} from "lucide-react"
import type { CartItem, MeResponse, PaymentGateway, OrderRecord } from "../lib/types"
import { apiFetch } from "../lib/api"
import { copyToClipboard, formatVndFromXu, formatXu, orderStatusMeta } from "../lib/format"

interface CheckoutPageProps {
  items: CartItem[]
  gateways: PaymentGateway[]
  me: MeResponse | null
  demoPaymentActive?: boolean
  onClearCart: () => void
  onRefreshMe: () => void
  navigate: (path: string) => void
}

interface CheckoutResult {
  order: OrderRecord
  payment_intent: {
    id: string
    gateway_id: string
    status: string
    transfer_code: string
    pay_amount: number
    pay_currency: string
    checkout_payload: {
      bank_bin?: string
      bank_name?: string
      account_no?: string
      account_name?: string
      transfer_code?: string
      pay_amount?: number
      qr_image_url?: string
      wallet_phone?: string
      phone?: string
      wallet_name?: string
      wallet_address?: string
      network?: string
    }
  }
  claim_token: string | null
  fulfillment?: {
    deliveries?: Array<{ id: string; delivery_type: string; delivered_payload: Record<string, unknown> }>
  } | null
}

export function CheckoutPage({
  items,
  gateways,
  me,
  demoPaymentActive = false,
  onClearCart,
  onRefreshMe,
  navigate,
}: CheckoutPageProps) {
  const [email, setEmail] = useState(me?.user?.email ?? "")
  const [notes, setNotes] = useState("")
  const [useSameEmail, setUseSameEmail] = useState(() => {
    const prefilledDiff = items.some(
      (i) => i.target_account && me?.user?.email && i.target_account.toLowerCase() !== me.user.email.toLowerCase(),
    )
    return !prefilledDiff
  })
  const [customTargets, setCustomTargets] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const i of items) {
      if (i.target_account) map[i.variant_id] = i.target_account
    }
    return map
  })

  const defaultGw = useMemo(() => {
    if (gateways.some((g) => g.id === "bank_vietqr")) return "bank_vietqr"
    const firstEnabled = gateways.find((g) => g.channel !== "internal_wallet" || Boolean(me?.default_tenant_id))
    return firstEnabled?.id ?? gateways[0]?.id ?? "bank_vietqr"
  }, [gateways, me?.default_tenant_id])

  const [selectedGateway, setSelectedGateway] = useState<string>(defaultGw)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<CheckoutResult | null>(null)
  const [liveStatus, setLiveStatus] = useState<string>("")
  const [liveDeliveries, setLiveDeliveries] = useState<
    Array<{ id: string; delivery_type: string; delivered_payload: Record<string, unknown> }>
  >([])
  const [copiedKey, setCopiedKey] = useState<string>("")
  const [checking, setChecking] = useState(false)
  const [couponInput, setCouponInput] = useState("")
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discount_credits: number; note: string | null } | null>(null)
  const [couponErr, setCouponErr] = useState("")
  const [couponLoading, setCouponLoading] = useState(false)

  useEffect(() => {
    if (me?.user?.email && !email) setEmail(me.user.email)
  }, [me?.user?.email, email])

  useEffect(() => {
    if (gateways.length > 0 && !gateways.some((g) => g.id === selectedGateway)) {
      setSelectedGateway(defaultGw)
    }
  }, [gateways, selectedGateway, defaultGw])

  const subscriptionItems = useMemo(
    () => items.filter((i) => i.delivery_mode === "subscription_months" || i.requires_input),
    [items],
  )
  const totalXu = items.reduce((s, i) => s + i.price_credits * i.quantity, 0)
  const resellerDiscountPct = me?.store_role === "reseller" ? (me.discount_percent ?? 0) : 0
  const resellerDiscountXu = resellerDiscountPct > 0 ? Math.floor((totalXu * resellerDiscountPct) / 100) : 0
  const couponDiscountXu = appliedCoupon?.discount_credits ?? 0
  const isExternalGateway = selectedGateway !== "internal_wallet"
  const activeDiscountXu = isExternalGateway ? Math.max(resellerDiscountXu, couponDiscountXu) : 0
  const activeDiscountLabel =
    activeDiscountXu <= 0
      ? ""
      : couponDiscountXu >= resellerDiscountXu && appliedCoupon
        ? `Mã ${appliedCoupon.code}`
        : `Chiết khấu đại lý ${resellerDiscountPct}%`
  const finalXu = Math.max(1, totalXu - activeDiscountXu)
  const walletBalance = me?.wallets?.[0]?.balance_credits ?? 0
  const hasWallet = Boolean(me?.default_tenant_id)

  const handleApplyCoupon = async () => {
    const clean = couponInput.trim().toUpperCase()
    if (!clean) return
    setCouponErr("")
    setCouponLoading(true)
    try {
      const res = await apiFetch<{ valid: boolean; code: string; discount_credits: number; note: string | null }>(
        "/coupons/validate",
        {
          method: "POST",
          body: JSON.stringify({ code: clean, subtotal_credits: totalXu }),
        },
      )
      setAppliedCoupon({ code: res.code, discount_credits: res.discount_credits, note: res.note })
    } catch (err) {
      setAppliedCoupon(null)
      setCouponErr(err instanceof Error ? err.message : "Mã giảm giá không hợp lệ.")
    } finally {
      setCouponLoading(false)
    }
  }

  const handleCopy = async (key: string, val: string) => {
    const ok = await copyToClipboard(val)
    if (ok) {
      setCopiedKey(key)
      setTimeout(() => setCopiedKey(""), 1800)
    }
  }

  const checkStatus = async (resObj: CheckoutResult) => {
    setChecking(true)
    try {
      if (resObj.claim_token) {
        const data = await apiFetch<{
          order: OrderRecord
          deliveries: Array<{ id: string; delivery_type: string; delivered_payload: Record<string, unknown> }>
        }>("/orders/lookup", {
          method: "POST",
          body: JSON.stringify({
            order_code: resObj.order.order_code,
            claim_token: resObj.claim_token,
          }),
        })
        setLiveStatus(data.order.status)
        if (data.deliveries?.length) setLiveDeliveries(data.deliveries)
      } else {
        const data = await apiFetch<{ orders: OrderRecord[] }>("/me/orders")
        const found = data.orders.find((o) => o.id === resObj.order.id)
        if (found) {
          setLiveStatus(found.status)
          if (found.deliveries?.length) setLiveDeliveries(found.deliveries)
        }
      }
    } catch {
      // ignore transient poll error
    } finally {
      setChecking(false)
    }
  }

  useEffect(() => {
    if (!result || liveStatus === "completed") return
    const timer = setInterval(() => checkStatus(result), 8000)
    return () => clearInterval(timer)
  }, [result, liveStatus])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    const trimmedEmail = email.trim()
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ để nhận thông tin đơn hàng.")
      return
    }
    if (!useSameEmail && subscriptionItems.length > 0) {
      for (const si of subscriptionItems) {
        const val = (customTargets[si.variant_id] ?? "").trim()
        if (!val) {
          setError(`Vui lòng nhập tài khoản nhận gói cho "${si.product_name}".`)
          return
        }
      }
    }

    const gw = gateways.find((g) => g.id === selectedGateway)
    const paymentMethod = gw?.channel ?? "bank_transfer"
    if (paymentMethod === "internal_wallet" && walletBalance < totalXu) {
      setError(`Số dư Ví Xu không đủ (hiện có ${formatXu(walletBalance)}, cần ${formatXu(totalXu)}).`)
      return
    }

    setSubmitting(true)
    try {
      const res = await apiFetch<CheckoutResult>("/checkout", {
        method: "POST",
        body: JSON.stringify({
          items: items.map((i) => {
            const isSub = i.delivery_mode === "subscription_months" || i.requires_input
            const target = isSub
              ? useSameEmail
                ? trimmedEmail
                : (customTargets[i.variant_id] ?? "").trim() || trimmedEmail
              : undefined
            return {
              variant_id: i.variant_id,
              quantity: i.quantity,
              target_account: target,
              renew_subscription_id: i.renew_subscription_id,
            }
          }),
          payment_method: paymentMethod,
          gateway_code: selectedGateway,
          buyer_email: trimmedEmail,
          coupon_code: isExternalGateway && appliedCoupon ? appliedCoupon.code : undefined,
          notes: notes.trim() || undefined,
        }),
      })
      setResult(res)
      setLiveStatus(res.order.status)
      setLiveDeliveries(res.fulfillment?.deliveries ?? [])
      onClearCart()
      if (paymentMethod === "internal_wallet") onRefreshMe()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được đơn hàng.")
    } finally {
      setSubmitting(false)
    }
  }

  if (result) {
    const cp = result.payment_intent?.checkout_payload ?? {}
    const status = liveStatus || result.order.status
    const statusInfo = orderStatusMeta(status)
    const isCompleted = status === "completed"
    const isMomo = result.payment_intent?.gateway_id === "momo_ewallet"
    const momoPhone = cp.wallet_phone || cp.phone || ""
    const transferCode = cp.transfer_code || result.payment_intent?.transfer_code || ""
    const keyDeliveries = liveDeliveries.filter(
      (d) => typeof d.delivered_payload?.secret_payload === "string",
    )

    return (
      <div className="mx-auto max-w-2xl space-y-6 pb-20">
        <div className="surface-card rounded-2xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3.5">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-xl border ${
                  isCompleted
                    ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                    : "border-amber-500/20 bg-amber-500/10 text-amber-400"
                }`}
              >
                {isCompleted ? <CheckCircle2 className="h-5 w-5" /> : <Clock className="h-5 w-5" />}
              </div>
              <div>
                <h1 className="text-lg font-semibold text-zinc-50">
                  {isCompleted ? "Đơn hàng đã hoàn tất" : "Đã tạo đơn — Chờ thanh toán"}
                </h1>
                <p className="text-xs text-zinc-400">
                  Mã đơn: <span className="mono font-semibold text-zinc-100">{result.order.order_code}</span>
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium ${statusInfo.className}`}
            >
              {statusInfo.label}
            </span>
          </div>

          {!isCompleted && (
            <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.02] px-3.5 py-2.5 text-xs text-zinc-400">
              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
              Đơn hàng được giữ chỗ và giữ key kho trong <strong className="text-zinc-200">15 phút</strong>. Hệ thống tự động kiểm tra trạng thái mỗi 8 giây.
            </div>
          )}

          {result.claim_token && (
            <div className="mt-4 rounded-xl border border-amber-500/20 bg-amber-500/[0.06] p-4 text-xs text-amber-200">
              <div className="font-medium text-amber-300">
                Lưu lại Claim Token để tra cứu lại đơn hàng / key bất cứ lúc nào:
              </div>
              <div className="mt-2.5 flex items-center gap-2">
                <code className="mono flex-1 truncate rounded-lg border border-amber-500/20 bg-[#09090B] px-3 py-2 text-[11px] font-medium text-zinc-100">
                  {result.claim_token}
                </code>
                <button
                  onClick={() => handleCopy("claim", result.claim_token!)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-2 text-xs font-semibold text-zinc-950 transition-colors hover:bg-amber-400"
                >
                  {copiedKey === "claim" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === "claim" ? "Đã copy" : "Copy"}
                </button>
              </div>
            </div>
          )}

          {!isCompleted && (cp.qr_image_url || isMomo) && (
            <div className="mt-6 grid gap-6 rounded-xl border border-white/[0.08] bg-[#0D0D10] p-5 sm:grid-cols-[220px_1fr]">
              <div className="flex flex-col items-center">
                {cp.qr_image_url ? (
                  <img
                    src={cp.qr_image_url}
                    alt={isMomo ? "MoMo QR" : "VietQR Payment"}
                    className="aspect-square w-full max-w-[210px] rounded-xl bg-white p-2.5"
                  />
                ) : (
                  <div className="flex aspect-square w-full max-w-[210px] flex-col items-center justify-center rounded-xl border border-white/10 bg-[#141418] p-4 text-center">
                    <Smartphone className="h-9 w-9 text-pink-400" />
                    <div className="mt-2 text-xs font-semibold text-zinc-100">Chuyển khoản MoMo</div>
                    <div className="mt-1 text-[11px] text-zinc-400">
                      Quét mã hoặc chuyển tới số điện thoại bên cạnh
                    </div>
                  </div>
                )}
                <span className="mt-2.5 text-[11px] text-zinc-400">
                  {isMomo ? "Thanh toán qua ví điện tử MoMo" : "Quét bằng mọi ứng dụng ngân hàng"}
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                    {isMomo ? "Ví nhận" : "Ngân hàng"}
                  </div>
                  <div className="mt-0.5 font-medium text-zinc-100">
                    {isMomo ? "MoMo E-Wallet" : cp.bank_name || "Ngân hàng nội địa"}
                  </div>
                </div>

                {(cp.account_no || momoPhone) && (
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[11px] uppercase tracking-wider text-zinc-500">
                        {isMomo ? "Số điện thoại MoMo" : "Số tài khoản"}
                      </div>
                      <div className="mono mt-0.5 text-base font-semibold text-zinc-50">
                        {isMomo ? momoPhone || cp.account_no : cp.account_no}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCopy("acc", String(isMomo ? momoPhone || cp.account_no : cp.account_no))}
                      className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                    >
                      {copiedKey === "acc" ? "Đã copy" : "Copy"}
                    </button>
                  </div>
                )}

                {(cp.account_name || cp.wallet_name) && (
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500">Chủ tài khoản</div>
                    <div className="mt-0.5 font-medium text-zinc-100">
                      {cp.account_name || cp.wallet_name}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] uppercase tracking-wider text-zinc-500">Số tiền chính xác</div>
                    <div className="mt-0.5 text-base font-semibold text-emerald-400">
                      {formatVndFromXu(Number(result.order.total_credits))}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCopy("amt", String(Number(result.order.total_credits) * 1000))}
                    className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                  >
                    {copiedKey === "amt" ? "Đã copy" : "Copy"}
                  </button>
                </div>

                {transferCode && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.08] px-3.5 py-2.5">
                    <div>
                      <div className="text-[11px] font-medium uppercase tracking-wider text-emerald-400">
                        Nội dung chuyển khoản
                      </div>
                      <div className="mono mt-0.5 text-base font-semibold text-zinc-50">
                        {transferCode}
                      </div>
                    </div>
                    <button
                      onClick={() => handleCopy("memo", transferCode)}
                      className="btn-accent !px-3 !py-1.5 !text-xs"
                    >
                      {copiedKey === "memo" ? "Đã copy" : "Copy"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {isCompleted && keyDeliveries.length > 0 && (
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
                <KeyRound className="h-4 w-4 text-emerald-400" />
                Key / Tài khoản đã giao
              </div>
              {keyDeliveries.map((d) => {
                const secret = String(d.delivered_payload.secret_payload ?? "")
                return (
                  <div
                    key={d.id}
                    className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3"
                  >
                    <code className="mono flex-1 break-all text-xs font-medium text-emerald-200">
                      {secret}
                    </code>
                    <button
                      onClick={() => handleCopy(d.id, secret)}
                      className="btn-accent shrink-0 !px-3 !py-1.5 !text-xs"
                    >
                      {copiedKey === d.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      Copy
                    </button>
                  </div>
                )
              })}
            </div>
          )}

          {isCompleted && keyDeliveries.length === 0 && (
            <div className="mt-6 rounded-xl border border-sky-500/20 bg-sky-500/[0.06] p-4 text-xs leading-relaxed text-sky-200">
              Gói thuê bao của bạn đã được ghi nhận ở trạng thái <strong className="text-sky-100">Chờ kích hoạt</strong>. Bộ phận kỹ thuật đã nhận thông báo qua Telegram và sẽ kích hoạt / gửi email xác nhận sớm nhất.
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2.5">
            {!isCompleted && (
              <button onClick={() => checkStatus(result)} disabled={checking} className="btn-primary">
                <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
                Kiểm tra thanh toán
              </button>
            )}
            <button onClick={() => navigate("/")} className="btn-secondary">
              Về trang chủ
            </button>
            {me && (
              <button onClick={() => navigate("/account")} className="btn-secondary">
                Xem trong Tài khoản
              </button>
            )}
          </div>
        </div>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="surface-card mx-auto max-w-md rounded-2xl p-10 text-center">
        <p className="text-sm font-medium text-zinc-100">Chưa có sản phẩm nào trong giỏ để thanh toán</p>
        <p className="mt-1.5 text-xs text-zinc-400">
          Chọn một gói phần mềm hoặc key bản quyền để bắt đầu.
        </p>
        <button onClick={() => navigate("/")} className="btn-primary mt-5">
          <ArrowLeft className="h-4 w-4" />
          Quay lại cửa hàng
        </button>
      </div>
    )
  }

  const gwIcon = (id: string, ch: string) => {
    if (ch === "internal_wallet") return <Coins className="h-5 w-5 text-emerald-400" />
    if (ch === "bank_transfer") return <QrCode className="h-5 w-5 text-zinc-100" />
    if (id === "momo_ewallet" || ch === "e_wallet") return <Smartphone className="h-5 w-5 text-pink-400" />
    return <Wallet className="h-5 w-5 text-zinc-300" />
  }

  const gwHint = (g: PaymentGateway) => {
    if (g.channel === "internal_wallet") {
      return hasWallet
        ? `Số dư hiện có: ${formatXu(walletBalance)} (${formatVndFromXu(walletBalance)})`
        : "Đăng nhập Operon ID để thanh toán tức thì bằng Ví Xu"
    }
    if (g.id === "bank_vietqr" || g.channel === "bank_transfer") {
      return "Quét mã Napas 24/7 · Phí 0đ · Nội dung CK tự động"
    }
    if (g.id === "momo_ewallet") {
      const phone = typeof g.public_config?.wallet_phone === "string" ? g.public_config.wallet_phone : ""
      return phone ? `Ví MoMo: ${phone} · Xác nhận nhanh` : "Quét QR / chuyển khoản ví MoMo"
    }
    return `Đơn vị thanh toán: ${g.currency}`
  }

  return (
    <div className="mx-auto max-w-4xl pb-20">
      <button
        onClick={() => navigate("/")}
        className="mb-5 inline-flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-zinc-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Tiếp tục xem sản phẩm
      </button>

      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-zinc-50">Thanh toán đơn hàng</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Không bắt buộc tạo tài khoản — giao key &amp; hướng dẫn trực tiếp qua email của bạn.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Buyer contact */}
          <div className="surface-card rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-zinc-100">Thông tin nhận đơn &amp; kích hoạt</h2>
            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Email nhận đơn hàng &amp; key <span className="text-rose-400">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tenban@domain.com"
                  className="input-dark"
                />
                <p className="mt-1.5 text-[11px] text-zinc-500">
                  Hóa đơn, key bản quyền và thông báo kích hoạt sẽ gửi tới email này.
                </p>
              </div>

              {subscriptionItems.length > 0 && (
                <div className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4">
                  <label className="flex cursor-pointer items-start gap-2.5 text-xs text-zinc-200">
                    <input
                      type="checkbox"
                      checked={useSameEmail}
                      onChange={(e) => setUseSameEmail(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-white/20 bg-zinc-900 accent-emerald-500"
                    />
                    <span>
                      <span className="font-medium text-zinc-100">
                        Dùng chung email nhận đơn để kích hoạt gói
                      </span>
                      <span className="mt-0.5 block text-[11px] text-zinc-400">
                        Bỏ chọn nếu bạn mua hộ hoặc muốn nâng cấp trên một email/tài khoản khác.
                      </span>
                    </span>
                  </label>

                  {!useSameEmail && (
                    <div className="mt-3.5 space-y-3 border-t border-white/[0.06] pt-3.5">
                      {subscriptionItems.map((si) => (
                        <div key={si.variant_id}>
                          <label className="mb-1.5 block text-[11px] font-medium text-zinc-300">
                            {si.input_label || "Email / tài khoản cần nâng cấp"} —{" "}
                            <span className="text-zinc-400">{si.product_name}</span>
                          </label>
                          <input
                            type="text"
                            required
                            value={customTargets[si.variant_id] ?? ""}
                            onChange={(e) =>
                              setCustomTargets((prev) => ({
                                ...prev,
                                [si.variant_id]: e.target.value,
                              }))
                            }
                            placeholder="vd: nhanvien@congty.com"
                            className="input-dark !py-2 !text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label className="mb-1.5 block text-xs font-medium text-zinc-300">
                  Ghi chú cho đơn hàng (tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="vd: Khung giờ tiện hỗ trợ kích hoạt, xuất biên nhận..."
                  className="input-dark resize-none"
                />
              </div>
            </div>
          </div>

          {/* Payment gateways */}
          <div className="surface-card rounded-2xl p-6">
            <h2 className="text-sm font-semibold text-zinc-100">Phương thức thanh toán</h2>
            {demoPaymentActive && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-amber-500/25 bg-amber-500/[0.06] px-3.5 py-2.5 text-xs leading-relaxed text-amber-200/90">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  <strong className="font-medium text-amber-200">Chế độ thử nghiệm:</strong> Hệ thống đang dùng tài khoản ngân hàng mẫu, chưa mở nhận chuyển khoản thật. Thông báo này sẽ tự ẩn khi quản trị viên cập nhật STK thật.
                </span>
              </div>
            )}
            <div className="mt-4 space-y-2.5">
              {gateways.map((g) => {
                const disabled = g.channel === "internal_wallet" && !hasWallet
                const active = selectedGateway === g.id
                return (
                  <button
                    key={g.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => setSelectedGateway(g.id)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
                      active
                        ? "border-emerald-500/50 bg-emerald-500/[0.06]"
                        : "border-white/[0.08] bg-[#0D0D10] hover:border-white/20"
                    } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
                  >
                    <div className="flex items-center gap-3.5">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03]">
                        {gwIcon(g.id, g.channel)}
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium text-zinc-100">{g.name}</span>
                          {g.id === "bank_vietqr" && (
                            <span className="rounded border border-emerald-500/20 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-400">
                              Khuyên dùng
                            </span>
                          )}
                          {disabled && (
                            <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-400">
                              <Lock className="h-2.5 w-2.5" /> Cần đăng nhập
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-xs text-zinc-400">{gwHint(g)}</div>
                      </div>
                    </div>
                    <div
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        active ? "border-emerald-400 bg-emerald-400" : "border-white/25"
                      }`}
                    >
                      {active && <div className="h-1.5 w-1.5 rounded-full bg-zinc-950" />}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button type="submit" disabled={submitting} className="btn-accent w-full !py-3.5 !text-sm">
            {submitting
              ? "Đang khởi tạo đơn hàng..."
              : `Đặt hàng · ${formatVndFromXu(finalXu)}`}
          </button>

          <div className="flex items-center justify-center gap-2 text-[11px] text-zinc-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" />
            Kho key mã hóa AES-256-GCM · Giữ chỗ thanh toán 15 phút
          </div>
        </form>

        {/* Order summary */}
        <aside className="surface-card h-fit rounded-2xl p-5 lg:sticky lg:top-24">
          <h3 className="text-sm font-semibold text-zinc-100">Tóm tắt đơn hàng</h3>
          <ul className="mt-4 divide-y divide-white/[0.06]">
            {items.map((i) => (
              <li key={i.variant_id} className="flex gap-3 py-3 text-xs">
                {i.thumbnail_url ? (
                  <img
                    src={i.thumbnail_url}
                    alt={i.product_name}
                    className="h-12 w-16 shrink-0 rounded-lg border border-white/[0.08] object-cover"
                  />
                ) : (
                  <div className="h-12 w-16 shrink-0 rounded-lg border border-white/[0.08] bg-white/[0.03]" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex justify-between gap-2">
                    <span className="truncate font-medium text-zinc-100">
                      {i.product_name}
                    </span>
                    <span className="shrink-0 font-semibold text-zinc-50">
                      {formatVndFromXu(i.price_credits * i.quantity)}
                    </span>
                  </div>
                  <div className="mt-0.5 text-zinc-400">
                    {i.variant_name} × {i.quantity}
                  </div>
                  {(i.delivery_mode === "subscription_months" || i.requires_input) && (
                    <div className="mono mt-1 truncate text-[10px] text-emerald-400">
                      Kích hoạt:{" "}
                      {useSameEmail
                        ? email.trim() || "Email nhận đơn"
                        : customTargets[i.variant_id] || "Chưa nhập"}
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>

          {isExternalGateway && (
            <div className="mt-3 border-t border-white/[0.08] pt-3">
              <div className="flex gap-2">
                <input
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="Mã giảm giá"
                  className="input-dark mono !py-1.5 !text-xs uppercase"
                />
                <button
                  type="button"
                  disabled={couponLoading || !couponInput.trim()}
                  onClick={handleApplyCoupon}
                  className="btn-secondary shrink-0 !px-3 !py-1.5 !text-xs"
                >
                  {couponLoading ? "..." : "Áp dụng"}
                </button>
              </div>
              {couponErr && <p className="mt-1.5 text-[11px] text-rose-400">{couponErr}</p>}
              {appliedCoupon && (
                <div className="mt-1.5 flex items-center justify-between text-[11px] text-emerald-400">
                  <span>Đã áp dụng mã {appliedCoupon.code}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setAppliedCoupon(null)
                      setCouponInput("")
                    }}
                    className="text-zinc-400 hover:text-zinc-100"
                  >
                    Bỏ
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="mt-3 space-y-1.5 border-t border-white/[0.08] pt-4">
            {activeDiscountXu > 0 && (
              <>
                <div className="flex justify-between text-xs text-zinc-400">
                  <span>Tạm tính</span>
                  <span>{formatVndFromXu(totalXu)}</span>
                </div>
                <div className="flex justify-between text-xs text-emerald-400">
                  <span>{activeDiscountLabel}</span>
                  <span>-{formatVndFromXu(activeDiscountXu)}</span>
                </div>
              </>
            )}
            <div className="flex items-baseline justify-between pt-1">
              <span className="text-xs font-medium text-zinc-400">Tổng thanh toán</span>
              <div className="text-right">
                <div className="text-xl font-semibold text-zinc-50">{formatVndFromXu(finalXu)}</div>
                <div className="mono text-[11px] text-zinc-500">{formatXu(finalXu)}</div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
