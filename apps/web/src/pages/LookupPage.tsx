import { useState } from "react"
import { Search, Copy, Check, KeyRound, CalendarClock, AlertCircle } from "lucide-react"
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
      <div className="rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold text-zinc-950">Tra cứu đơn hàng khách vãng lai</h1>
        <p className="mt-1.5 text-sm text-zinc-500">
          Nhập Mã đơn hàng và Claim Token được cấp lúc đặt hàng để xem lại trạng thái, mã QR hoặc key đã giao.
        </p>

        <form onSubmit={handleLookup} className="mt-6 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Mã đơn hàng</label>
            <input
              type="text"
              required
              value={orderCode}
              onChange={(e) => setOrderCode(e.target.value)}
              placeholder="ORD-261222-XXXXXX"
              className="mono w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-zinc-700">Claim Token</label>
            <input
              type="text"
              required
              value={claimToken}
              onChange={(e) => setClaimToken(e.target.value)}
              placeholder="Token bảo mật nhận sau khi tạo đơn"
              className="mono w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm outline-none focus:border-zinc-950 focus:bg-white"
            />
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-3 text-sm font-semibold text-white hover:bg-zinc-800 disabled:opacity-60"
          >
            <Search className="h-4 w-4" />
            {loading ? "Đang tra cứu..." : "Tra cứu đơn hàng"}
          </button>
        </form>
      </div>

      {data && (
        <div className="space-y-4 rounded-3xl border border-zinc-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="mono text-sm font-bold text-zinc-950">{data.order.order_code}</div>
              <div className="text-xs text-zinc-500">
                Tổng: {formatVndFromXu(Number(data.order.total_credits))}
              </div>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${orderStatusMeta(data.order.status).className}`}
            >
              {orderStatusMeta(data.order.status).label}
            </span>
          </div>

          {data.order.status === "pending_payment" && data.payment_intent?.checkout_payload?.qr_image_url && (
            <div className="flex flex-col items-center rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
              <img
                src={data.payment_intent.checkout_payload.qr_image_url}
                alt="VietQR"
                className="h-48 w-48 rounded-xl bg-white p-2 shadow-sm"
              />
              <div className="mt-2 text-xs text-zinc-600">
                Nội dung CK: <span className="mono font-bold">{data.payment_intent.transfer_code}</span>
              </div>
            </div>
          )}

          {data.deliveries.filter((d) => typeof d.delivered_payload?.secret_payload === "string").length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-zinc-600">
                <KeyRound className="h-4 w-4 text-emerald-600" /> Key / Tài khoản
              </div>
              {data.deliveries
                .filter((d) => typeof d.delivered_payload?.secret_payload === "string")
                .map((d) => {
                  const val = String(d.delivered_payload.secret_payload ?? "")
                  return (
                    <div key={d.id} className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3">
                      <code className="mono flex-1 break-all text-xs font-semibold text-emerald-950">{val}</code>
                      <button
                        onClick={async () => {
                          if (await copyToClipboard(val)) {
                            setCopiedId(d.id)
                            setTimeout(() => setCopiedId(""), 1600)
                          }
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white"
                      >
                        {copiedId === d.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  )
                })}
            </div>
          )}

          {data.subscriptions.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase text-zinc-600">
                <CalendarClock className="h-4 w-4 text-indigo-600" /> Gói thuê bao
              </div>
              {data.subscriptions.map((s) => (
                <div key={s.id} className="rounded-xl border border-zinc-200 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-zinc-950">
                    <span>{s.product_name}</span>
                    <span className={`rounded-full border px-2 py-0.5 text-[10px] ${subStatusMeta(s.status).className}`}>
                      {subStatusMeta(s.status).label}
                    </span>
                  </div>
                  <div className="mt-1 text-zinc-500">
                    Tài khoản: <span className="mono">{s.target_account}</span> · Hết hạn: {formatDate(s.expires_at)}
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
