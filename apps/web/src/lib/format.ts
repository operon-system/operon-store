export function formatVndFromXu(xu: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(xu * 1000)) + "đ"
}

export function formatVnd(vnd: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(vnd)) + "đ"
}

export function formatXu(xu: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(xu)) + " Xu"
}

export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleDateString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric" })
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—"
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return "—"
  return d.toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  })
}

export function discountPercent(price: number, compareAt: number | null | undefined): number {
  if (!compareAt || compareAt <= price) return 0
  return Math.round(((compareAt - price) / compareAt) * 100)
}

export function orderStatusMeta(status: string): { label: string; className: string } {
  switch (status) {
    case "completed":
      return { label: "Hoàn thành", className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" }
    case "paid":
      return { label: "Đã thanh toán", className: "bg-sky-500/10 text-sky-400 border-sky-500/20" }
    case "pending_payment":
      return { label: "Chờ thanh toán", className: "bg-amber-500/10 text-amber-400 border-amber-500/20" }
    case "manual_review":
      return { label: "Chờ duyệt", className: "bg-orange-500/10 text-orange-400 border-orange-500/20" }
    case "failed":
    case "cancelled":
      return { label: "Đã hủy / Lỗi", className: "bg-rose-500/10 text-rose-400 border-rose-500/20" }
    default:
      return { label: status, className: "bg-white/5 text-zinc-300 border-white/10" }
  }
}

export function subStatusMeta(status: string): { label: string; className: string } {
  switch (status) {
    case "active":
      return { label: "Đang hoạt động", className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" }
    case "pending_provision":
      return { label: "Chờ kích hoạt", className: "bg-amber-500/10 text-amber-400 border-amber-500/20" }
    case "expiring_soon":
      return { label: "Sắp hết hạn", className: "bg-orange-500/10 text-orange-400 border-orange-500/20" }
    case "expired":
      return { label: "Đã hết hạn", className: "bg-rose-500/10 text-rose-400 border-rose-500/20" }
    case "canceled":
      return { label: "Đã hủy", className: "bg-white/5 text-zinc-400 border-white/10" }
    default:
      return { label: status, className: "bg-white/5 text-zinc-300 border-white/10" }
  }
}

export function storeRoleMeta(role: string | undefined): { label: string; className: string } {
  switch (role) {
    case "admin":
      return { label: "Quản trị viên", className: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25" }
    case "merchant":
      return { label: "Vận hành shop", className: "bg-sky-500/10 text-sky-400 border-sky-500/25" }
    case "reseller":
      return { label: "Đại lý bán sỉ", className: "bg-amber-500/10 text-amber-400 border-amber-500/25" }
    default:
      return { label: "Khách hàng", className: "bg-white/5 text-zinc-300 border-white/10" }
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    return false
  }
}

function csvCell(val: unknown): string {
  let s = val === null || val === undefined ? "" : String(val)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))]
  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8;" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = filename
  a.click()
  URL.revokeObjectURL(url)
}

export const HERO_ARTWORK_URL =
  "https://dswhacsoaxgpfnkaxnhz.supabase.co/storage/v1/object/public/store-media/hero/hero-showcase.jpg"

export const VIETNAM_BANKS = [
  { bin: "970422", name: "MBBank" },
  { bin: "970436", name: "Vietcombank" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970416", name: "ACB" },
  { bin: "970432", name: "VPBank" },
  { bin: "970423", name: "TPBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970403", name: "Sacombank" },
  { bin: "970441", name: "VIB" },
  { bin: "970443", name: "SHB" },
  { bin: "970437", name: "HDBank" },
  { bin: "970448", name: "OCB" },
  { bin: "970426", name: "MSB" },
  { bin: "970405", name: "Agribank" },
]
