import { useEffect, useState } from "react"
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Check,
  Landmark,
  Plus,
  Trash2,
  Edit3,
  Webhook,
  RefreshCw,
  AlertCircle,
  Save,
} from "lucide-react"
import { apiFetch } from "../../lib/api"
import { VIETNAM_BANKS, copyToClipboard, formatVnd } from "../../lib/format"
import type { BankReceivingAccount, PaymentGateway } from "../../lib/types"

interface AdminPaymentsTabProps {
  onSaved: (msg: string) => void
}

interface PaymentsResponse {
  gateways: PaymentGateway[]
  bank_accounts: BankReceivingAccount[]
  sepay_configured: boolean
  webhook_url: string
}

export function AdminPaymentsTab({ onSaved }: AdminPaymentsTabProps) {
  const [data, setData] = useState<PaymentsResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [copied, setCopied] = useState(false)

  // Bank account form
  const [editingBankId, setEditingBankId] = useState<string | null>(null)
  const [bankBin, setBankBin] = useState("970422")
  const [bankName, setBankName] = useState("MBBank")
  const [accountNo, setAccountNo] = useState("")
  const [accountName, setAccountName] = useState("")
  const [dailyLimit, setDailyLimit] = useState(300000000)
  const [priority, setPriority] = useState(1)
  const [savingBank, setSavingBank] = useState(false)

  // MoMo config edit
  const [momoPhone, setMomoPhone] = useState("")
  const [momoName, setMomoName] = useState("")

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const res = await apiFetch<PaymentsResponse>("/admin/payments")
      setData(res)
      const momo = res.gateways.find((g) => g.id === "momo_ewallet")
      if (momo) {
        setMomoPhone(String(momo.public_config?.wallet_phone ?? momo.public_config?.phone ?? ""))
        setMomoName(String(momo.public_config?.wallet_name ?? ""))
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được cấu hình thanh toán.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const resetBankForm = () => {
    setEditingBankId(null)
    setBankBin("970422")
    setBankName("MBBank")
    setAccountNo("")
    setAccountName("")
    setDailyLimit(300000000)
    setPriority(1)
  }

  const startEditBank = (acc: BankReceivingAccount) => {
    setEditingBankId(acc.id)
    setBankBin(acc.bank_bin)
    setBankName(acc.bank_name)
    setAccountNo(acc.account_no)
    setAccountName(acc.account_name)
    setDailyLimit(acc.daily_limit_vnd)
    setPriority(acc.priority)
  }

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!accountNo.trim() || !accountName.trim()) {
      setError("Nhập đủ Số tài khoản và Tên chủ tài khoản.")
      return
    }
    setSavingBank(true)
    setError("")
    try {
      if (editingBankId) {
        await apiFetch(`/admin/payments/bank-accounts/${editingBankId}`, {
          method: "PATCH",
          body: JSON.stringify({
            bank_bin: bankBin,
            bank_name: bankName,
            account_no: accountNo.trim(),
            account_name: accountName.trim().toUpperCase(),
            daily_limit_vnd: Number(dailyLimit),
            priority: Number(priority),
          }),
        })
        onSaved("Đã cập nhật tài khoản ngân hàng nhận VietQR!")
      } else {
        await apiFetch("/admin/payments/bank-accounts", {
          method: "POST",
          body: JSON.stringify({
            bank_bin: bankBin,
            bank_name: bankName,
            account_no: accountNo.trim(),
            account_name: accountName.trim().toUpperCase(),
            daily_limit_vnd: Number(dailyLimit),
            priority: Number(priority),
            is_active: true,
          }),
        })
        onSaved("Đã thêm tài khoản ngân hàng mới!")
      }
      resetBankForm()
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lưu tài khoản ngân hàng thất bại.")
    } finally {
      setSavingBank(false)
    }
  }

  const handleToggleBank = async (acc: BankReceivingAccount) => {
    try {
      await apiFetch(`/admin/payments/bank-accounts/${acc.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !acc.is_active }),
      })
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái.")
    }
  }

  const handleDeleteBank = async (acc: BankReceivingAccount) => {
    if (!window.confirm(`Xóa tài khoản ${acc.bank_name} - ${acc.account_no}?`)) return
    try {
      await apiFetch(`/admin/payments/bank-accounts/${acc.id}`, { method: "DELETE" })
      onSaved("Đã xóa tài khoản ngân hàng.")
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xóa được tài khoản.")
    }
  }

  const handleToggleGateway = async (gw: PaymentGateway) => {
    try {
      await apiFetch(`/admin/payments/gateways/${gw.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !gw.is_active }),
      })
      onSaved(`Đã ${gw.is_active ? "tắt" : "bật"} cổng ${gw.name}.`)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cập nhật cổng thanh toán thất bại.")
    }
  }

  const handleSaveMomo = async () => {
    try {
      await apiFetch("/admin/payments/gateways/momo_ewallet", {
        method: "PATCH",
        body: JSON.stringify({
          public_config: {
            wallet_phone: momoPhone.trim(),
            wallet_name: momoName.trim().toUpperCase(),
          },
        }),
      })
      onSaved("Đã cập nhật thông tin ví MoMo!")
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không lưu được ví MoMo.")
    }
  }

  if (loading && !data) {
    return (
      <div className="surface-card rounded-2xl p-10 text-center text-sm text-zinc-400">
        Đang tải cấu hình thanh toán...
      </div>
    )
  }

  const hasDemo = (data?.bank_accounts ?? []).some((a) => a.is_active && a.is_demo)
  const previewQrUrl =
    bankBin && accountNo.trim()
      ? `https://img.vietqr.io/image/${bankBin}-${accountNo.trim()}-compact2.png?amount=10000&addInfo=TESTQR`
      : ""

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex items-center gap-2 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </div>
      )}

      {hasDemo && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <div className="font-semibold text-amber-300">
              Cảnh báo: Đang bật tài khoản ngân hàng demo (0000123456789)
            </div>
            <p className="mt-0.5 leading-relaxed text-amber-200/90">
              Hãy bấm <strong>Sửa</strong> tài khoản{" "}
              <code className="mono text-amber-100">mbbank_primary</code> bên dưới để thay bằng STK thật của bạn trước khi nhận tiền từ khách.
            </p>
          </div>
        </div>
      )}

      {/* Bank Receiving Accounts */}
      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="surface-card space-y-4 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Landmark className="h-4 w-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-zinc-100">
                Tài khoản nhận VietQR ({data?.bank_accounts.length ?? 0})
              </h2>
            </div>
            <button onClick={load} className="btn-secondary !px-2.5 !py-1.5 !text-xs">
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            </button>
          </div>

          <div className="space-y-3">
            {(data?.bank_accounts ?? []).map((acc) => (
              <div
                key={acc.id}
                className={`rounded-xl border p-4 ${
                  acc.is_demo
                    ? "border-amber-500/30 bg-amber-500/[0.04]"
                    : "border-white/[0.08] bg-[#0D0D10]"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-zinc-100">{acc.bank_name}</span>
                      <span className="mono text-[11px] text-zinc-500">BIN {acc.bank_bin}</span>
                      {acc.is_demo && (
                        <span className="rounded border border-amber-500/30 bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-medium text-amber-300">
                          DEMO
                        </span>
                      )}
                      <span
                        className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                          acc.is_active
                            ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                            : "border-white/10 bg-white/5 text-zinc-400"
                        }`}
                      >
                        {acc.is_active ? "Đang bật" : "Đang tắt"}
                      </span>
                    </div>
                    <div className="mono mt-1.5 text-base font-semibold text-zinc-50">
                      {acc.account_no}
                    </div>
                    <div className="mt-0.5 text-xs text-zinc-400">
                      {acc.account_name} · Ưu tiên #{acc.priority} · Hạn mức ngày:{" "}
                      {formatVnd(acc.daily_limit_vnd)}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => startEditBank(acc)}
                      className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                    >
                      <Edit3 className="h-3.5 w-3.5" /> Sửa
                    </button>
                    <button
                      onClick={() => handleToggleBank(acc)}
                      className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                    >
                      {acc.is_active ? "Tắt" : "Bật"}
                    </button>
                    <button
                      onClick={() => handleDeleteBank(acc)}
                      className="rounded-lg border border-white/[0.08] p-1.5 text-zinc-400 hover:border-rose-500/30 hover:text-rose-400"
                      title="Xóa tài khoản"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add / Edit Bank Form + Live QR Preview */}
        <form onSubmit={handleSaveBank} className="surface-card h-fit space-y-3.5 rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100">
              {editingBankId ? <Edit3 className="h-4 w-4 text-emerald-400" /> : <Plus className="h-4 w-4 text-emerald-400" />}
              {editingBankId ? "Sửa tài khoản ngân hàng" : "Thêm tài khoản VietQR"}
            </h3>
            {editingBankId && (
              <button
                type="button"
                onClick={resetBankForm}
                className="text-xs text-zinc-400 hover:text-zinc-100"
              >
                Hủy sửa
              </button>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">Ngân hàng (Napas BIN)</label>
            <select
              value={bankBin}
              onChange={(e) => {
                const next = VIETNAM_BANKS.find((b) => b.bin === e.target.value)
                setBankBin(e.target.value)
                if (next) setBankName(next.name)
              }}
              className="input-dark !py-2 !text-xs"
            >
              {VIETNAM_BANKS.map((b) => (
                <option key={b.bin} value={b.bin}>
                  {b.name} ({b.bin})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">Số tài khoản *</label>
            <input
              required
              value={accountNo}
              onChange={(e) => setAccountNo(e.target.value)}
              placeholder="vd: 0987654321"
              className="input-dark mono !py-2 !text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-zinc-300">
              Tên chủ tài khoản (không dấu) *
            </label>
            <input
              required
              value={accountName}
              onChange={(e) => setAccountName(e.target.value.toUpperCase())}
              placeholder="NGUYEN VAN A"
              className="input-dark !py-2 !text-xs uppercase"
            />
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Hạn mức/ngày (đ)</label>
              <input
                type="number"
                value={dailyLimit}
                onChange={(e) => setDailyLimit(Number(e.target.value))}
                className="input-dark mono !py-2 !text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] text-zinc-400">Độ ưu tiên</label>
              <input
                type="number"
                min={1}
                value={priority}
                onChange={(e) => setPriority(Number(e.target.value))}
                className="input-dark mono !py-2 !text-xs"
              />
            </div>
          </div>

          {previewQrUrl && (
            <div className="flex flex-col items-center rounded-xl border border-white/[0.08] bg-[#0D0D10] p-3">
              <img
                src={previewQrUrl}
                alt="VietQR Preview"
                className="h-36 w-36 rounded-lg bg-white p-1.5"
              />
              <span className="mt-2 text-[11px] text-zinc-400">
                Xem trước QR test 10.000đ · {bankName}
              </span>
            </div>
          )}

          <button type="submit" disabled={savingBank} className="btn-accent w-full !py-2.5 !text-xs">
            <Save className="h-3.5 w-3.5" />
            {savingBank ? "Đang lưu..." : editingBankId ? "Cập nhật tài khoản" : "Thêm tài khoản"}
          </button>
        </form>
      </div>

      {/* Payment Gateways */}
      <div className="surface-card rounded-2xl p-5">
        <h2 className="text-sm font-semibold text-zinc-100">
          Cổng thanh toán trên storefront
        </h2>
        <p className="mt-1 text-xs text-zinc-400">
          Bật/tắt các phương thức khách thấy ở trang <code className="mono">/checkout</code>. Khuyên giữ tắt cổng giả lập (Stripe mock).
        </p>

        <div className="mt-4 divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0D0D10]">
          {(data?.gateways ?? []).map((gw) => (
            <div key={gw.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-zinc-100">{gw.name}</span>
                    <code className="mono rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-zinc-400">
                      {gw.id}
                    </code>
                    {gw.id === "stripe_card" && (
                      <span className="rounded border border-amber-500/20 bg-amber-500/10 px-1.5 py-0.5 text-[10px] text-amber-300">
                        Mock
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-xs text-zinc-500">
                    Kênh: {gw.channel} · Đơn vị: {gw.currency}
                  </div>
                </div>
                <button
                  onClick={() => handleToggleGateway(gw)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    gw.is_active
                      ? "border-emerald-500/30 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/20"
                      : "border-white/10 bg-white/[0.03] text-zinc-400 hover:text-zinc-100"
                  }`}
                >
                  {gw.is_active ? "Đang bật" : "Đang tắt"}
                </button>
              </div>

              {gw.id === "momo_ewallet" && (
                <div className="mt-3 grid gap-2.5 border-t border-white/[0.06] pt-3 sm:grid-cols-[1fr_1fr_auto]">
                  <input
                    value={momoPhone}
                    onChange={(e) => setMomoPhone(e.target.value)}
                    placeholder="Số điện thoại ví MoMo"
                    className="input-dark mono !py-1.5 !text-xs"
                  />
                  <input
                    value={momoName}
                    onChange={(e) => setMomoName(e.target.value.toUpperCase())}
                    placeholder="Tên chủ ví (không dấu)"
                    className="input-dark !py-1.5 !text-xs uppercase"
                  />
                  <button
                    type="button"
                    onClick={handleSaveMomo}
                    className="btn-secondary !px-3 !py-1.5 !text-xs"
                  >
                    Lưu MoMo
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* SePay Auto Webhook Guide */}
      <div className="surface-card space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Webhook className="h-4 w-4 text-sky-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Đối soát tự động qua SePay Webhook
            </h2>
          </div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              data?.sepay_configured
                ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                : "border-amber-500/20 bg-amber-500/10 text-amber-300"
            }`}
          >
            {data?.sepay_configured ? (
              <>
                <CheckCircle2 className="h-3 w-3" /> Đã cấu hình SEPAY_WEBHOOK_KEY
              </>
            ) : (
              "Chưa cấu hình SEPAY_WEBHOOK_KEY"
            )}
          </span>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0D0D10] p-3">
          <code className="mono flex-1 truncate text-xs text-zinc-200">
            {data?.webhook_url || ""}
          </code>
          <button
            onClick={async () => {
              if (data?.webhook_url && (await copyToClipboard(data.webhook_url))) {
                setCopied(true)
                setTimeout(() => setCopied(false), 1800)
              }
            }}
            className="btn-secondary shrink-0 !px-3 !py-1.5 !text-xs"
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? "Đã copy" : "Copy URL"}
          </button>
        </div>

        <ol className="space-y-2 text-xs leading-relaxed text-zinc-400">
          <li>
            <span className="mono mr-2 text-zinc-500">01</span>
            Đăng ký tài khoản miễn phí tại <strong className="text-zinc-200">my.sepay.vn</strong> và liên kết ngân hàng nhận tiền (MB, ACB, VPBank, TPBank…).
          </li>
          <li>
            <span className="mono mr-2 text-zinc-500">02</span>
            Tạo Webhook mới → dán URL phía trên → chọn xác thực <code className="mono text-zinc-200">API Key</code> → lưu lại khóa bí mật của bạn.
          </li>
          <li>
            <span className="mono mr-2 text-zinc-500">03</span>
            Vào Supabase Dashboard → Edge Functions → Secrets → thêm biến{" "}
            <code className="mono text-emerald-400">SEPAY_WEBHOOK_KEY</code>. Từ đó mọi chuyển khoản chứa mã{" "}
            <code className="mono text-zinc-200">TQXXXXXX</code> sẽ tự động giao key &amp; tạo gói thuê bao.
          </li>
        </ol>
      </div>
    </div>
  )
}
