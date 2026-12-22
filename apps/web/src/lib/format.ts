export function formatVndFromXu(xu: number): string {
  return new Intl.NumberFormat("vi-VN").format(Math.round(xu * 1000)) + "đ"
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

export function orderStatusMeta(status: string): { label: string; className: string } {
  switch (status) {
    case "completed":
      return { label: "Hoàn thành", className: "bg-emerald-50 text-emerald-700 border-emerald-200" }
    case "paid":
      return { label: "Đã thanh toán", className: "bg-blue-50 text-blue-700 border-blue-200" }
    case "pending_payment":
      return { label: "Chờ thanh toán", className: "bg-amber-50 text-amber-700 border-amber-200" }
    case "manual_review":
      return { label: "Chờ duyệt", className: "bg-orange-50 text-orange-700 border-orange-200" }
    case "failed":
    case "cancelled":
      return { label: "Đã hủy / Lỗi", className: "bg-rose-50 text-rose-700 border-rose-200" }
    default:
      return { label: status, className: "bg-zinc-100 text-zinc-700 border-zinc-200" }
  }
}

export function subStatusMeta(status: string): { label: string; className: string } {
  switch (status) {
    case "active":
      return { label: "Đang hoạt động", className: "bg-emerald-50 text-emerald-700 border-emerald-200" }
    case "pending_provision":
      return { label: "Chờ kích hoạt", className: "bg-amber-50 text-amber-700 border-amber-200" }
    case "expiring_soon":
      return { label: "Sắp hết hạn", className: "bg-orange-50 text-orange-700 border-orange-200" }
    case "expired":
      return { label: "Đã hết hạn", className: "bg-rose-50 text-rose-700 border-rose-200" }
    case "canceled":
      return { label: "Đã hủy", className: "bg-zinc-100 text-zinc-600 border-zinc-200" }
    default:
      return { label: status, className: "bg-zinc-100 text-zinc-700 border-zinc-200" }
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
