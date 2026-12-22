import { useEffect, useState } from "react"
import { Tag, Plus, Trash2, RefreshCw, AlertCircle } from "lucide-react"
import { apiFetch } from "../../lib/api"
import { formatDate, formatVndFromXu } from "../../lib/format"
import type { CouponRecord } from "../../lib/types"

interface AdminCouponsTabProps {
  onSaved: (msg: string) => void
}

export function AdminCouponsTab({ onSaved }: AdminCouponsTabProps) {
  const [coupons, setCoupons] = useState<CouponRecord[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")

  const [code, setCode] = useState("")
  const [type, setType] = useState<"percent" | "fixed_credits">("percent")
  const [value, setValue] = useState(10)
  const [minOrder, setMinOrder] = useState(0)
  const [maxUses, setMaxUses] = useState("")
  const [expiresAt, setExpiresAt] = useState("")
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const res = await apiFetch<{ coupons: CouponRecord[] }>("/admin/coupons")
      setCoupons(res.coupons ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được danh sách mã giảm giá.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) return
    setSaving(true)
    setError("")
    try {
      await apiFetch("/admin/coupons", {
        method: "POST",
        body: JSON.stringify({
          code: code.trim().toUpperCase(),
          discount_type: type,
          discount_value: Number(value),
          min_order_credits: Number(minOrder) || 0,
          max_uses: maxUses ? Number(maxUses) : null,
          expires_at: expiresAt ? new Date(expiresAt).toISOString() : null,
          note: note.trim() || null,
        }),
      })
      setCode("")
      setMaxUses("")
      setExpiresAt("")
      setNote("")
      onSaved("Đã tạo mã giảm giá mới!")
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tạo được mã giảm giá.")
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (c: CouponRecord) => {
    try {
      await apiFetch(`/admin/coupons/${c.id}`, {
        method: "PATCH",
        body: JSON.stringify({ is_active: !c.is_active }),
      })
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không cập nhật được trạng thái mã.")
    }
  }

  const handleDelete = async (c: CouponRecord) => {
    if (!window.confirm(`Xóa mã giảm giá ${c.code}?`)) return
    try {
      await apiFetch(`/admin/coupons/${c.id}`, { method: "DELETE" })
      onSaved(`Đã xóa mã ${c.code}`)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không xóa được mã.")
    }
  }

  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="surface-card space-y-4 rounded-2xl p-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-zinc-100">
              Mã giảm giá &amp; Khuyến mãi ({coupons.length})
            </h2>
          </div>
          <button onClick={load} className="btn-secondary !px-2.5 !py-1.5 !text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        {coupons.length === 0 ? (
          <div className="rounded-xl border border-white/[0.06] bg-[#0D0D10] p-8 text-center text-xs text-zinc-400">
            Chưa có mã giảm giá nào. Tạo mã ở khung bên phải để áp dụng tại trang thanh toán.
          </div>
        ) : (
          <div className="space-y-2.5">
            {coupons.map((c) => (
              <div
                key={c.id}
                className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4 ${
                  !c.is_active ? "opacity-60" : ""
                }`}
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <code className="mono rounded bg-white/[0.06] px-2 py-0.5 text-sm font-semibold text-zinc-50">
                      {c.code}
                    </code>
                    <span className="text-xs font-medium text-emerald-400">
                      {c.discount_type === "percent"
                        ? `Giảm ${c.discount_value}%`
                        : `Giảm ${formatVndFromXu(c.discount_value)}`}
                    </span>
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${
                        c.is_active
                          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-400"
                          : "border-white/10 bg-white/5 text-zinc-400"
                      }`}
                    >
                      {c.is_active ? "Đang bật" : "Đã tắt"}
                    </span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-zinc-400">
                    Đơn tối thiểu: {formatVndFromXu(c.min_order_credits)} · Đã dùng:{" "}
                    <span className="mono text-zinc-200">
                      {c.used_count}/{c.max_uses ?? "∞"}
                    </span>
                    {c.expires_at ? ` · Hết hạn: ${formatDate(c.expires_at)}` : " · Không giới hạn ngày"}
                    {c.note ? ` · ${c.note}` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => handleToggle(c)}
                    className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                  >
                    {c.is_active ? "Tắt" : "Bật"}
                  </button>
                  <button
                    onClick={() => handleDelete(c)}
                    className="rounded-lg border border-white/[0.08] p-1.5 text-zinc-400 hover:border-rose-500/30 hover:text-rose-400"
                    title="Xóa mã"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <form onSubmit={handleCreate} className="surface-card h-fit space-y-3.5 rounded-2xl p-5">
        <div className="flex items-center gap-2 text-sm font-semibold text-zinc-100">
          <Plus className="h-4 w-4 text-emerald-400" />
          Tạo mã giảm giá mới
        </div>
        <div>
          <label className="mb-1 block text-xs font-medium text-zinc-300">Mã code *</label>
          <input
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ""))}
            placeholder="vd: OPERON10"
            className="input-dark mono !py-2 !text-xs uppercase"
          />
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Loại giảm</label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "percent" | "fixed_credits")}
              className="input-dark !py-2 !text-xs"
            >
              <option value="percent">Theo %</option>
              <option value="fixed_credits">Theo Xu (nghìn đ)</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">
              Giá trị ({type === "percent" ? "%" : "Xu"})
            </label>
            <input
              type="number"
              min={1}
              max={type === "percent" ? 80 : undefined}
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              className="input-dark mono !py-2 !text-xs"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Đơn tối thiểu (Xu)</label>
            <input
              type="number"
              min={0}
              value={minOrder}
              onChange={(e) => setMinOrder(Number(e.target.value))}
              className="input-dark mono !py-2 !text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-[11px] text-zinc-400">Giới hạn lượt</label>
            <input
              type="number"
              min={1}
              value={maxUses}
              onChange={(e) => setMaxUses(e.target.value)}
              placeholder="Không giới hạn"
              className="input-dark mono !py-2 !text-xs"
            />
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-zinc-400">Ngày hết hạn (tùy chọn)</label>
          <input
            type="date"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="input-dark !py-2 !text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-zinc-400">Ghi chú chương trình</label>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="vd: Ưu đãi khai trương kênh TG"
            className="input-dark !py-2 !text-xs"
          />
        </div>
        <button type="submit" disabled={saving} className="btn-accent w-full !py-2.5 !text-xs">
          {saving ? "Đang tạo..." : "Tạo mã giảm giá"}
        </button>
      </form>
    </div>
  )
}
