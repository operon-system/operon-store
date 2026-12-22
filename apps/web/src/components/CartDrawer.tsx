import { X, Trash2, Plus, Minus, ArrowRight, ShoppingBag } from "lucide-react"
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
        className="fixed inset-0 bg-zinc-950/35 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-zinc-200 px-5 py-4">
          <div className="flex items-center gap-2 font-semibold text-zinc-950">
            <ShoppingBag className="h-5 w-5 text-emerald-600" />
            Giỏ hàng ({items.reduce((s, i) => s + i.quantity, 0)})
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-zinc-500">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-zinc-100">
                <ShoppingBag className="h-6 w-6 text-zinc-400" />
              </div>
              <p className="text-sm font-medium text-zinc-900">Giỏ hàng đang trống</p>
              <p className="mt-1 text-xs">
                Chọn gói AI hoặc license vĩnh viễn để thanh toán.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {items.map((item) => (
                <li
                  key={item.variant_id}
                  className="rounded-xl border border-zinc-200 bg-zinc-50/60 p-3.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-semibold text-zinc-950">
                        {item.product_name}
                      </div>
                      <div className="mt-0.5 text-xs text-zinc-500">
                        {item.variant_name} · <span className="mono">{item.sku}</span>
                      </div>
                      {item.target_account && (
                        <div className="mt-1.5 inline-flex max-w-full items-center rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-zinc-700 ring-1 ring-zinc-200">
                          <span className="truncate">TK: {item.target_account}</span>
                        </div>
                      )}
                      {item.renew_subscription_id && (
                        <div className="mt-1 text-[11px] font-semibold text-emerald-700">
                          Gia hạn cộng dồn gói hiện tại
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => onRemove(item.variant_id)}
                      className="rounded p-1 text-zinc-400 hover:bg-white hover:text-rose-600"
                      aria-label="Xóa"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center rounded-lg border border-zinc-200 bg-white">
                      <button
                        onClick={() => onUpdateQty(item.variant_id, Math.max(1, item.quantity - 1))}
                        className="px-2 py-1 text-zinc-600 hover:text-zinc-950"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-8 text-center text-xs font-semibold">{item.quantity}</span>
                      <button
                        onClick={() => onUpdateQty(item.variant_id, item.quantity + 1)}
                        className="px-2 py-1 text-zinc-600 hover:text-zinc-950"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-zinc-950">
                        {formatVndFromXu(item.price_credits * item.quantity)}
                      </div>
                      <div className="text-[11px] text-zinc-500">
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
          <div className="border-t border-zinc-200 bg-zinc-50/70 px-5 py-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-zinc-600">Tạm tính</span>
              <div className="text-right">
                <div className="text-base font-bold text-zinc-950">
                  {formatVndFromXu(totalXu)}
                </div>
                <div className="text-[11px] text-zinc-500">{formatXu(totalXu)}</div>
              </div>
            </div>
            <button
              onClick={onCheckout}
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-zinc-950 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-zinc-800"
            >
              Tiến hành thanh toán
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  )
}
