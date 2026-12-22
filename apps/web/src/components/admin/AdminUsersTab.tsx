import { useEffect, useState } from "react"
import {
  Users,
  RefreshCw,
  AlertCircle,
  ShieldCheck,
  Ban,
  CheckCircle2,
  Save,
} from "lucide-react"
import { apiFetch } from "../../lib/api"
import { formatDateTime, formatXu, storeRoleMeta } from "../../lib/format"
import type { AdminUserRecord, StoreRole } from "../../lib/types"

interface AdminUsersTabProps {
  currentUserId: string
  onSaved: (msg: string) => void
}

const ROLE_OPTIONS: Array<{ value: StoreRole; label: string }> = [
  { value: "admin", label: "Quản trị viên (admin)" },
  { value: "merchant", label: "Vận hành shop (merchant)" },
  { value: "reseller", label: "Đại lý bán sỉ (reseller)" },
  { value: "customer", label: "Khách hàng (customer)" },
]

export function AdminUsersTab({ currentUserId, onSaved }: AdminUsersTabProps) {
  const [users, setUsers] = useState<AdminUserRecord[]>([])
  const [drafts, setDrafts] = useState<Record<string, { role: StoreRole; discount: number }>>({})
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState("")
  const [error, setError] = useState("")

  const load = async () => {
    setLoading(true)
    setError("")
    try {
      const res = await apiFetch<{ users: AdminUserRecord[] }>("/admin/users")
      const list = res.users ?? []
      setUsers(list)
      const map: Record<string, { role: StoreRole; discount: number }> = {}
      for (const u of list) {
        map[u.id] = { role: u.store_role, discount: u.discount_percent ?? 0 }
      }
      setDrafts(map)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không tải được danh sách người dùng.")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
  }, [])

  const handleSaveRole = async (u: AdminUserRecord) => {
    const draft = drafts[u.id]
    if (!draft) return
    setBusyId(u.id)
    setError("")
    try {
      await apiFetch(`/admin/users/${u.id}/role`, {
        method: "PATCH",
        body: JSON.stringify({
          store_role: draft.role,
          discount_percent: draft.role === "reseller" ? Number(draft.discount) || 0 : 0,
        }),
      })
      onSaved(`Đã cập nhật vai trò ${u.email} → ${draft.role}`)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cập nhật vai trò thất bại.")
    } finally {
      setBusyId("")
    }
  }

  const handleToggleBan = async (u: AdminUserRecord) => {
    const actionLabel = u.is_banned ? "mở khóa" : "khóa đăng nhập"
    if (!window.confirm(`Xác nhận ${actionLabel} tài khoản ${u.email}?`)) return
    setBusyId(u.id)
    setError("")
    try {
      await apiFetch(`/admin/users/${u.id}/toggle-ban`, { method: "POST" })
      onSaved(`Đã ${actionLabel} tài khoản ${u.email}`)
      load()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Không thay đổi được trạng thái tài khoản.")
    } finally {
      setBusyId("")
    }
  }

  return (
    <div className="space-y-5">
      <div className="surface-card rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="h-4 w-4 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Quản lý tài khoản &amp; Phân quyền ({users.length})
              </h2>
              <p className="text-xs text-zinc-400">
                Quyền lưu trong <code className="mono text-zinc-300">app_metadata</code> (chỉ server thay đổi được). Chiết khấu đại lý áp dụng cho đơn VietQR/MoMo chờ thanh toán.
              </p>
            </div>
          </div>
          <button onClick={load} className="btn-secondary !px-3 !py-1.5 !text-xs">
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Tải lại
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </div>
        )}

        <div className="mt-5 grid gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
          {[
            { role: "admin", desc: "Toàn quyền + Thanh toán + Phân quyền" },
            { role: "merchant", desc: "Sản phẩm, kho key, đơn hàng, gia hạn" },
            { role: "reseller", desc: "Xem SP nội bộ + chiết khấu đại lý" },
            { role: "customer", desc: "Mua hàng công khai & ví cá nhân" },
          ].map((info) => {
            const meta = storeRoleMeta(info.role)
            return (
              <div
                key={info.role}
                className="rounded-xl border border-white/[0.06] bg-[#0D0D10] p-3 text-xs"
              >
                <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.className}`}>
                  {meta.label}
                </span>
                <p className="mt-1.5 text-[11px] text-zinc-400">{info.desc}</p>
              </div>
            )
          })}
        </div>
      </div>

      <div className="space-y-3">
        {loading && users.length === 0 ? (
          <div className="surface-card rounded-2xl p-10 text-center text-sm text-zinc-400">
            Đang tải danh sách tài khoản...
          </div>
        ) : (
          users.map((u) => {
            const draft = drafts[u.id] ?? { role: u.store_role, discount: u.discount_percent }
            const meta = storeRoleMeta(u.store_role)
            const isSelf = u.id === currentUserId
            const dirty = draft.role !== u.store_role || (draft.role === "reseller" && draft.discount !== u.discount_percent)
            return (
              <div
                key={u.id}
                className={`surface-card rounded-2xl p-4 ${u.is_banned ? "opacity-65" : ""}`}
              >
                <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="mono text-sm font-semibold text-zinc-50">{u.email}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-medium ${meta.className}`}>
                        {meta.label}
                      </span>
                      {isSelf && (
                        <span className="inline-flex items-center gap-1 rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] text-zinc-300">
                          <ShieldCheck className="h-3 w-3 text-emerald-400" /> Bạn
                        </span>
                      )}
                      {u.is_banned && (
                        <span className="rounded border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-medium text-rose-300">
                          Đã khóa
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-xs text-zinc-400">
                      {u.full_name || "Chưa đặt tên"} · Ví:{" "}
                      <span className="mono text-zinc-200">{formatXu(u.wallet_balance_credits)}</span> · Đăng nhập cuối:{" "}
                      <span className="text-zinc-300">{formatDateTime(u.last_sign_in_at)}</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Vai trò cho ${u.email}`}
                      disabled={isSelf || busyId === u.id}
                      value={draft.role}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [u.id]: { ...draft, role: e.target.value as StoreRole },
                        }))
                      }
                      className="input-dark !w-48 !py-1.5 !text-xs disabled:opacity-50"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>

                    {draft.role === "reseller" && (
                      <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-[#0D0D10] px-2.5 py-1">
                        <span className="text-[11px] text-zinc-400">CK%</span>
                        <input
                          type="number"
                          min={0}
                          max={50}
                          value={draft.discount}
                          onChange={(e) =>
                            setDrafts((prev) => ({
                              ...prev,
                              [u.id]: { ...draft, discount: Number(e.target.value) },
                            }))
                          }
                          className="mono w-12 bg-transparent text-right text-xs text-zinc-100 outline-none"
                        />
                      </div>
                    )}

                    <button
                      disabled={!dirty || busyId === u.id || isSelf}
                      onClick={() => handleSaveRole(u)}
                      className="btn-accent !px-3 !py-1.5 !text-xs disabled:opacity-40"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Lưu
                    </button>

                    {!isSelf && (
                      <button
                        disabled={busyId === u.id}
                        onClick={() => handleToggleBan(u)}
                        className="btn-secondary !px-2.5 !py-1.5 !text-xs"
                        title={u.is_banned ? "Mở khóa tài khoản" : "Khóa đăng nhập"}
                      >
                        {u.is_banned ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Ban className="h-3.5 w-3.5 text-rose-400" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>
    </div>
  )
}
