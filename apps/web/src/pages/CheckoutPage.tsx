import { useEffect, useState } from "react"
import {
  QrCode,
  Coins,
  Wallet,
  Copy,
  Check,
  ArrowLeft,
  CheckCircle2,
  Clock,
  RefreshCw,
  AlertCircle,
  KeyRound,
} from "lucide-react"
import type { CartItem, MeResponse, PaymentGateway, OrderRecord } from "../lib/types"
import { apiFetch } from "../lib/api"
import { copyToClipboard, formatVndFromXu, formatXu, orderStatusMeta } from "../lib/format"

interface CheckoutPageProps {
  items: CartItem[]
  gateways: PaymentGateway[]
  me: MeResponse | null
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
  onClearCart,
  onRefreshMe,
  navigate,
}: CheckoutPageProps) {
  const [email, setEmail] = useState(me?.user?.email ?? "")
  const [notes, setNotes] = useState("")
  const [selectedGateway, setSelectedGateway] = useState<string>("bank_vietqr")
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")
  const [result, setResult] = useState<CheckoutResult | null>(null)
  const [liveStatus, setLiveStatus] = useState<string>("")
  const [liveDeliveries, setLiveDeliveries] = useState<Array<{ id: string; delivery_type: string; delivered_payload: Record<string, unknown> }>>([])
  const [copiedKey, setCopiedKey] = useState<string>("")
  const [checking, setChecking] = useState(false)

  useEffect(() => {
    if (me?.user?.email && !email) setEmail(me.user.email)
  }, [me, email])

  const totalXu = items.reduce((s, i) => s + i.price_credits * i.quantity, 0)
  const walletBalance = me?.wallets?.[0]?.balance_credits ?? 0
  const hasWallet = Boolean(me?.default_tenant_id)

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
    if (!result) return
    if (liveStatus === "completed") return
    const timer = setInterval(() => checkStatus(result), 8000)
    return () => clearInterval(timer)
  }, [result, liveStatus])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    if (!email.trim() || !email.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ để nhận thông tin đơn hàng.")
      return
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
          items: items.map((i) => ({
            variant_id: i.variant_id,
            quantity: i.quantity,
            target_account: i.target_account,
            renew_subscription_id: i.renew_subscription_id,
          })),
          payment_method: paymentMethod,
          gateway_code: selectedGateway,
          buyer_email: email.trim(),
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
    const keyDeliveries = liveDeliveries.filter(
      (d) => typeof d.delivered_payload?.secret_payload === "string",
    )

    return (
      <div className="mx-auto max-w-2xl space-y-6 pb-20">
        <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`flex h-11 w-11 items-center justify-center rounded-2xl ${
                  isCompleted ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"
                }`}
              >
                {isCompleted ? <CheckCircle2 className="h-6 w-6" /> : <Clock className="h-6 w-6" />}
              </div>
              <div>
                <h1 className="text-lg font-bold text-zinc-950">
                  {isCompleted ? "Đơn hàng đã hoàn tất!" : "Đã tạo đơn — Chờ thanh toán"}
                </h1>
                <p className="text-xs text-zinc-500">
                  Mã đơn: <span className="mono font-semibold text-zinc-900">{result.order.order_code}</span>
                </p>
              </div>
            </div>
            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${statusInfo.className}`}>
              {statusInfo.label}
            </span>
          </div>

          {result.claim_token && (
            <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-900">
              <div className="font-semibold">Lưu lại Claim Token để tra cứu đơn hàng:</div>
              <div className="mt-2 flex items-center gap-2">
                <code className="mono flex-1 truncate rounded-lg bg-white px-3 py-2 text-[11px] font-semibold text-zinc-900 ring-1 ring-amber-200">
                  {result.claim_token}
                </code>
                <button
                  onClick={() => handleCopy("claim", result.claim_token!)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-600 px-3 py-2 font-semibold text-white hover:bg-amber-700"
                >
                  {copiedKey === "claim" ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy
                </button>
              </div>
            </div>
          )}

          {!isCompleted && cp.qr_image_url && (
            <div className="mt-6 grid gap-6 rounded-2xl border border-zinc-200 bg-zinc-50/70 p-5 sm:grid-cols-[220px_1fr]">
              <div className="flex flex-col items-center">
                <img
                  src={cp.qr_image_url}
                  alt="VietQR Payment"
                  className="aspect-square w-full max-w-[220px] rounded-xl border border-zinc-200 bg-white p-2 shadow-sm"
                />
                <span className="mt-2 text-[11px] text-zinc-500">
                  Quét bằng mọi app ngân hàng
                </span>
              </div>

              <div className="space-y-3 text-sm">
                <div>
                  <div className="text-[11px] font-medium uppercase text-zinc-500">Ngân hàng</div>
                  <div className="font-semibold text-zinc-950">{cp.bank_name || "Ngân hàng"}</div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium uppercase text-zinc-500">Số tài khoản</div>
                    <div className="mono font-bold text-zinc-950">{cp.account_no}</div>
                  </div>
                  <button
                    onClick={() => handleCopy("acc", String(cp.account_no ?? ""))}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-zinc-100"
                  >
                    {copiedKey === "acc" ? "Đã copy" : "Copy"}
                  </button>
                </div>
                <div>
                  <div className="text-[11px] font-medium uppercase text-zinc-500">Chủ tài khoản</div>
                  <div className="font-semibold text-zinc-950">{cp.account_name}</div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-medium uppercase text-zinc-500">Số tiền</div>
                    <div className="text-base font-bold text-emerald-700">
                      {formatVndFromXu(Number(result.order.total_credits))}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCopy("amt", String(Number(result.order.total_credits) * 1000))}
                    className="rounded-lg border border-zinc-200 bg-white px-2.5 py-1.5 text-xs font-medium hover:bg-zinc-100"
                  >
                    {copiedKey === "amt" ? "Đã copy" : "Copy"}
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
                  <div>
                    <div className="text-[11px] font-semibold uppercase text-emerald-700">Nội dung chuyển khoản</div>
                    <div className="mono text-base font-bold text-emerald-900">
                      {cp.transfer_code || result.payment_intent.transfer_code}
                    </div>
                  </div>
                  <button
                    onClick={() => handleCopy("memo", String(cp.transfer_code || result.payment_intent.transfer_code))}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    {copiedKey === "memo" ? "Đã copy" : "Copy"}
                  </button>
                </div>
              </div>
            </div>
          )}

          {isCompleted && keyDeliveries.length > 0 && (
            <div className="mt-6 space-y-2.5">
              <div className="flex items-center gap-2 text-sm font-bold text-zinc-950">
                <KeyRound className="h-4 w-4 text-emerald-600" />
                Key / Tài khoản đã giao
              </div>
              {keyDeliveries.map((d) => {
                const secret = String(d.delivered_payload.secret_payload ?? "")
                return (
                  <div
                    key={d.id}
                    className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3"
                  >
                    <code className="mono flex-1 break-all text-xs font-semibold text-emerald-950">
                      {secret}
                    </code>
                    <button
                      onClick={() => handleCopy(d.id, secret)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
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
            <div className="mt-6 rounded-xl border border-blue-200 bg-blue-50 p-4 text-sm text-blue-900">
              Gói thuê bao của bạn đã được ghi nhận ở trạng thái <strong>Chờ kích hoạt</strong>. Bộ phận kỹ thuật đã nhận thông báo Telegram và sẽ kích hoạt / gửi email xác nhận sớm nhất.
            </div>
          )}

          <div className="mt-6 flex flex-wrap gap-2.5">
            {!isCompleted && (
              <button
                onClick={() => checkStatus(result)}
                disabled={checking}
                className="inline-flex items-center gap-2 rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
              >
                <RefreshCw className={`h-4 w-4 ${checking ? "animate-spin" : ""}`} />
                Kiểm tra trạng thái thanh toán
              </button>
            )}
            <button
              onClick={() => navigate("/")}
              className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
            >
              Về trang chủ
            </button>
            {me && (
              <button
                onClick={() => navigate("/account")}
                className="rounded-xl border border-zinc-200 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 hover:bg-zinc-50"
              >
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
      <div className="mx-auto max-w-md rounded-2xl border border-zinc-200 bg-white p-10 text-center">
        <p className="text-sm font-semibold text-zinc-950">Chưa có sản phẩm nào để thanh toán</p>
        <button
          onClick={() => navigate("/")}
          className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 px-4 py-2.5 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          <ArrowLeft className="h-4 w-4" />
          Chọn sản phẩm
        </button>
      </div>
    )
  }

  const gwIcon = (ch: string) => {
    if (ch === "internal_wallet") return <Coins className="h-5 w-5 text-emerald-600" />
    if (ch === "bank_transfer") return <QrCode className="h-5 w-5 text-zinc-900" />
    return <Wallet className="h-5 w-5 text-indigo-600" />
  }

  return (
    <div className="mx-auto max-w-4xl pb-20">
      <button
        onClick={() => navigate("/")}
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 hover:text-zinc-950"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại cửa hàng
      </button>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="text-base font-bold text-zinc-950">Thông tin nhận đơn</h2>
            <div className="mt-4 space-y-3.5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Email nhận key / hóa đơn <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ban@domain.com"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                  Ghi chú cho đơn hàng (tùy chọn)
                </label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="vd: Giờ liên hệ hỗ trợ, yêu cầu xuất biên nhận..."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2 text-sm outline-none focus:border-zinc-950 focus:bg-white"
                />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-zinc-200 bg-white p-6">
            <h2 className="text-base font-bold text-zinc-950">Phương thức thanh toán</h2>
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
                        ? "border-zinc-950 bg-zinc-50 ring-1 ring-zinc-950"
                        : "border-zinc-200 hover:border-zinc-300"
                    } ${disabled ? "cursor-not-allowed opacity-50" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      {gwIcon(g.channel)}
                      <div>
                        <div className="text-sm font-semibold text-zinc-950">{g.name}</div>
                        <div className="text-xs text-zinc-500">
                          {g.channel === "internal_wallet"
                            ? hasWallet
                              ? `Số dư hiện có: ${formatXu(walletBalance)}`
                              : "Đăng nhập tài khoản Operon để dùng Ví Xu"
                            : g.channel === "bank_transfer"
                              ? "Phí 0đ · Mã chuyển khoản tự động"
                              : `Đơn vị: ${g.currency}`}
                        </div>
                      </div>
                    </div>
                    <div
                      className={`h-4 w-4 rounded-full border-2 ${
                        active ? "border-zinc-950 bg-zinc-950" : "border-zinc-300"
                      }`}
                    />
                  </button>
                )
              })}
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-emerald-600 px-5 py-3.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:opacity-60"
          >
            {submitting
              ? "Đang khởi tạo đơn hàng..."
              : `Đặt hàng · ${formatVndFromXu(totalXu)}`}
          </button>
        </form>

        <aside className="h-fit rounded-2xl border border-zinc-200 bg-white p-5">
          <h3 className="text-sm font-bold text-zinc-950">Tóm tắt đơn hàng</h3>
          <ul className="mt-4 divide-y divide-zinc-100">
            {items.map((i) => (
              <li key={i.variant_id} className="py-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-semibold text-zinc-900">
                    {i.product_name} × {i.quantity}
                  </span>
                  <span className="font-bold text-zinc-950">
                    {formatVndFromXu(i.price_credits * i.quantity)}
                  </span>
                </div>
                <div className="mt-0.5 text-zinc-500">{i.variant_name}</div>
                {i.target_account && (
                  <div className="mt-1 mono text-[11px] text-emerald-700">
                    TK: {i.target_account}
                  </div>
                )}
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-zinc-200 pt-3">
            <div className="flex items-baseline justify-between">
              <span className="text-sm font-medium text-zinc-600">Tổng cộng</span>
              <div className="text-right">
                <div className="text-lg font-bold text-zinc-950">{formatVndFromXu(totalXu)}</div>
                <div className="mono text-[11px] text-zinc-500">{formatXu(totalXu)}</div>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
