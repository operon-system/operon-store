import { useState } from "react"
import {
  Search,
  Copy,
  Check,
  KeyRound,
  CalendarClock,
  AlertCircle,
  ShieldCheck,
} from "lucide-react"
import { apiFetch } from "../lib/api"
import {
  copyToClipboard,
  formatDate,
  formatVndFromXu,
  orderStatusMeta,
  subStatusMeta,
} from "../lib/format"
import type { DeliveryRecord, OrderRecord, SubscriptionRecord } from "../lib/types"

export function LookupPage() {
  const [orderCode, setOrderCode] = useState("")
  const [claimToken, setClaimToken] = useState("")
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const [copiedId, setCopiedId] = useState("")
  const [data, setData] = useState<{
    order: OrderRecord
    deliveries: DeliveryRecord[]
    subscriptions: SubscriptionRecord[]
    payment_intent: { transfer_code?: string; checkout_payload?: { qr_image_url?: string } } | null
  } | null>(null)

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)
    try {
      const res = await apiFetch<typeof data>("/orders/lookup", {
        method: "POST",
        body: JSON.stringify({
          order_code: orderCode.trim().toUpperCase(),
          claim_token: claimToken.trim(),
        }),
      })
      setData(res)
    } catch (err) {
      setData(null)
      setError(err instanceof Error ? err.message : "Không tìm thấy đơn hàng.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-xl space-y-6 pb-20">
      <div className="surface-card rounded-2xl p-6 sm:p-8">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03]">
          <ShieldCheck className="h-5 w-5 text-emerald-400" />
        </div>
        <h1 className="mt-4 text-xl font-semibold tracking-tight text-zinc-50">
          Tra cứu đơn hàng khách vãng lai
        </h1>
        <p className="mt-1.5 text-sm text-zinc-400">
          Nhập Mã đơn hàng và Claim Token được cấp lúc đặt hàng để xem lại trạng thái, mã QR hoặc key đã giao.
        </p>

        <form onSubmit={handleLookup} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Mã đơn hàng</label>
            <input
              type="text"
              required
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="ORD-261222-XXXXXX"
              className="input-dark mono"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-300">Claim Token</label>
            <input
              type="text"
              required
              value={claimToken}
              onChange={(e) => setClaimToken(e.target.value)}
              placeholder="Token bảo mật nhận sau khi tạo đơn"
              className="input-dark mono"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button type="submit" disabled={loading} className="btn-primary w-full !py-3">
            <Search className="h-4 w-4" />
            {loading ? "Đang tra cứu..." : "Tra cứu đơn hàng"}
          </button>
        </form>
      </div>

      {data && (
        <div className="surface-card space-y-5 rounded-2xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="mono text-sm font-semibold text-zinc-50">{data.order.order_code}</div>
              <div className="mt-0.5 text-xs text-zinc-400">
                Tổng thanh toán:{" "}
                <span className="font-medium text-zinc-200">
                  {formatVndFromXu(Number(data.order.total_credits))}
                </span>
              </div>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-medium ${orderStatusMeta(data.order.status).className}`}
            >
              {orderStatusMeta(data.order.status).label}
            </span>
          </div>

          {data.order.status === "pending_payment" && data.payment_intent?.checkout_payload?.qr_image_url && (
            <div className="flex flex-col items-center rounded-xl border border-white/[0.08] bg-[#0D0D10] p-5">
              <img
                src={data.payment_intent.checkout_payload.qr_image_url}
                alt="VietQR"
                className="h-48 w-48 rounded-xl bg-white p-2.5"
              />
              <div className="mt-3 text-xs text-zinc-400">
                Nội dung chuyển khoản:{" "}
                <span className="mono font-semibold text-emerald-400">
                  {data.payment_intent.transfer_code}
                </span>
              </div>
            </div>
          )}

          {data.deliveries.filter((d) => typeof d.delivered_payload?.secret_payload === "string").length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <KeyRound className="h-3.5 w-3.5 text-emerald-400" /> Key / Tài khoản đã giao
              </div>
              {data.deliveries
                .filter((d) => typeof d.delivered_payload?.secret_payload === "string")
                .map((d) => {
                  const val = String(d.delivered_payload.secret_payload ?? "")
                  return (
                    <div
                      key={d.id}
                      className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/[0.06] p-3"
                    >
                      <code className="mono flex-1 break-all text-xs font-medium text-emerald-200">
                        {val}
                      </code>
                      <button
                        onClick={async () => {
                          if (await copyToClipboard(val)) {
                            setCopiedId(d.id)
                            setTimeout(() => setCopiedId(""), 1600)
                          }
                        }}
                        className="btn-accent shrink-0 !px-2.5 !py-1.5 !text-xs"
                      >
                        {copiedId === d.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  )
                })}
            </div>
          )}

          {data.subscriptions.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-zinc-400">
                <CalendarClock className="h-3.5 w-3.5 text-sky-400" /> Gói thuê bao
              </div>
              {data.subscriptions.map((s) => (
                <div
                  key={s.id}
                  className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-medium text-zinc-100">
                    <span>{s.product_name}</span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${subStatusMeta(s.status).className}`}
                    >
                      {subStatusMeta(s.status).label}
                    </span>
                  </div>
                  <div className="mt-1.5 text-zinc-400">
                    Tài khoản: <span className="mono text-zinc-200">{s.target_account}</span> · Hết hạn:{" "}
                    <span className="text-zinc-200">{formatDate(s.expires_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
