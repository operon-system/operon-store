import { X, Trash2, Plus, Minus, ArrowRight, ShoppingBag, Image as ImageIcon } from "lucide-react"
import type { CartItem } from "../lib/types"
import { formatVndFromXu, formatXu } from "../lib/format"

interface CartDrawerProps {
  open: boolean
  onClose: () => void
  items: CartItem[]
  onUpdateQty: (variantId: string, qty: number) => void
  onRemove: (variantId: string) => void
  onCheckout: () => void
}

export function CartDrawer({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onCheckout,
}: CartDrawerProps) {
  if (!open) return null
  const totalXu = items.reduce((sum, i) => sum + i.price_credits * i.quantity, 0)

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-white/[0.09] bg-[#0D0D10] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/[0.07] px-5 py-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-zinc-50">
            <ShoppingBag className="h-4 w-4 text-emerald-400" />
            Giỏ hàng ({items.reduce((s, i) => s + i.quantity, 0)})
          </div>
          <button
            onClick={onClose}
            className="rounded-md p-1.5 text-zinc-400 hover:bg-white/[0.06] hover:text-zinc-100"
            aria-label="Đóng giỏ hàng"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03]">
                <ShoppingBag className="h-5 w-5 text-zinc-500" />
              </div>
              <p className="text-sm font-medium text-zinc-200">Giỏ hàng đang trống</p>
              <p className="mt-1 text-xs text-zinc-500">
                Chọn gói AI hoặc bản quyền phần mềm để thêm vào giỏ.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li
                  key={item.variant_id}
                  className="surface-card rounded-xl p-3.5"
                >
                  <div className="flex gap-3">
                    <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-white/[0.08] bg-zinc-900">
                      {item.thumbnail_url ? (
                        <img
                          src={item.thumbnail_url}
                          alt={item.product_name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-zinc-600">
                          <ImageIcon className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-[13px] font-semibold text-zinc-100">
                            {item.product_name}
                          </div>
                          <div className="mt-0.5 text-[11px] text-zinc-400">
                            {item.variant_name} · <span className="mono">{item.sku}</span>
                          </div>
                        </div>
                        <button
                          onClick={() => onRemove(item.variant_id)}
                          className="rounded p-1 text-zinc-500 hover:bg-white/[0.05] hover:text-rose-400"
                          aria-label="Xóa khỏi giỏ"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      {item.renew_subscription_id && (
                        <div className="mt-1 text-[11px] font-medium text-emerald-400">
                          Gia hạn cộng dồn gói đang dùng
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex items-center justify-between border-t border-white/[0.06] pt-3">
                    <div className="inline-flex items-center rounded-md border border-white/10 bg-[#09090B]">
                      <button
                        onClick={() => onUpdateQty(item.variant_id, Math.max(1, item.quantity - 1))}
                        className="px-2 py-1 text-zinc-400 hover:text-zinc-100"
                        aria-label="Giảm số lượng"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-semibold text-zinc-100">{item.quantity}</span>
                      <button
                        onClick={() => onUpdateQty(item.variant_id, item.quantity + 1)}
                        className="px-2 py-1 text-zinc-400 hover:text-zinc-100"
                        aria-label="Tăng số lượng"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-zinc-50">
                        {formatVndFromXu(item.price_credits * item.quantity)}
                      </div>
                      <div className="mono text-[10px] text-zinc-500">
                        {formatXu(item.price_credits * item.quantity)}
                      </div>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-white/[0.07] bg-[#0A0A0C] px-5 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-400">Tạm tính</span>
              <div className="text-right">
                <div className="text-base font-bold text-zinc-50">
                  {formatVndFromXu(totalXu)}
                </div>
                <div className="mono text-[11px] text-zinc-500">{formatXu(totalXu)}</div>
              </div>
            </div>
            <button onClick={onCheckout} className="btn-primary mt-4 w-full py-3">
              Tiến hành thanh toán
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
