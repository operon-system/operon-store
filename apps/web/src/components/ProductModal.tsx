import { useState, useEffect } from "react"
import {
  X,
  Check,
  Zap,
  CalendarClock,
  ShieldCheck,
  ShoppingBag,
  ArrowRight,
  AlertCircle,
} from "lucide-react"
import type { Product, ProductVariant, CartItem } from "../lib/types"
import { formatVndFromXu, formatXu } from "../lib/format"

interface ProductModalProps {
  product: Product | null
  onClose: () => void
  onAddToCart: (item: CartItem, buyNow: boolean) => void
}

export function ProductModal({ product, onClose, onAddToCart }: ProductModalProps) {
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(null)
  const [qty, setQty] = useState(1)
  const [targetAccount, setTargetAccount] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    if (product?.variants?.length) {
      setSelectedVariant(product.variants[0])
      setQty(1)
      setTargetAccount("")
      setError("")
    }
  }, [product])

  if (!product) return null

  const cfg = product.fulfillment_config ?? {}
  const deliveryMode =
    selectedVariant?.fulfillment_payload?.delivery_mode ||
    cfg.delivery_mode ||
    (product.product_type === "serial_stock" ? "license_key" : "digital_file")
  const isSub = deliveryMode === "subscription_months"
  const requiresInput = Boolean(cfg.requires_input)
  const isSerialized = selectedVariant?.stock_mode === "serialized"
  const outOfStock = Boolean(isSerialized && (selectedVariant?.available_stock ?? 0) <= 0)

  const submit = (buyNow: boolean) => {
    if (!selectedVariant) return
    if (outOfStock) {
      setError("Biến thể này hiện tạm hết hàng trong kho.")
      return
    }
    if (requiresInput && !targetAccount.trim()) {
      setError(`Vui lòng nhập ${cfg.input_label || "thông tin tài khoản nhận gói"}.`)
      return
    }
    setError("")
    onAddToCart(
      {
        variant_id: selectedVariant.id,
        product_id: product.id,
        product_slug: product.slug,
        product_name: product.name,
        variant_name: selectedVariant.name,
        sku: selectedVariant.sku,
        price_credits: selectedVariant.price_credits,
        quantity: qty,
        delivery_mode: deliveryMode,
        requires_input: requiresInput,
        input_label: cfg.input_label,
        target_account: targetAccount.trim() || undefined,
      },
      buyNow,
    )
    onClose()
  }

  const savings =
    selectedVariant?.compare_at_credits &&
    selectedVariant.compare_at_credits > selectedVariant.price_credits
      ? selectedVariant.compare_at_credits - selectedVariant.price_credits
      : 0

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-zinc-950/45 backdrop-blur-[2px]"
        onClick={onClose}
      />
      <div className="relative z-10 flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-zinc-100 px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {cfg.badge && (
                <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200/80">
                  {cfg.badge}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600">
                {isSub ? (
                  <>
                    <CalendarClock className="h-3 w-3" /> Gia hạn theo tháng
                  </>
                ) : (
                  <>
                    <Zap className="h-3 w-3" /> Giao tự động từ kho
                  </>
                )}
              </span>
              {cfg.is_demo_catalog && (
                <span className="inline-flex items-center rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">
                  Dữ liệu mẫu
                </span>
              )}
            </div>
            <h2 className="mt-2.5 text-lg font-bold tracking-tight text-zinc-950">
              {product.name}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Đóng"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
          <p className="text-sm leading-relaxed text-zinc-600">
            {product.description || product.short_description}
          </p>

          <div>
            <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-zinc-500">
              Chọn gói / biến thể
            </label>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {product.variants.map((v) => {
                const active = selectedVariant?.id === v.id
                const vOut = v.stock_mode === "serialized" && v.available_stock <= 0
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariant(v)
                      setQty(1)
                      setError("")
                    }}
                    className={`flex flex-col rounded-xl border p-3.5 text-left transition-all ${
                      active
                        ? "border-zinc-950 bg-zinc-950 text-white shadow-sm"
                        : "border-zinc-200 bg-white text-zinc-900 hover:border-zinc-300"
                    } ${vOut ? "opacity-60" : ""}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold">{v.name}</span>
                      {active && <Check className="h-4 w-4 text-emerald-400" />}
                    </div>
                    <div className="mt-2 flex items-baseline gap-2">
                      <span className="text-base font-bold">
                        {formatVndFromXu(v.price_credits)}
                      </span>
                      {v.compare_at_credits && v.compare_at_credits > v.price_credits && (
                        <span
                          className={`text-xs line-through ${
                            active ? "text-zinc-400" : "text-zinc-400"
                          }`}
                        >
                          {formatVndFromXu(v.compare_at_credits)}
                        </span>
                      )}
                    </div>
                    <div
                      className={`mt-1 flex items-center justify-between text-[11px] ${
                        active ? "text-zinc-300" : "text-zinc-500"
                      }`}
                    >
                      <span className="mono">{formatXu(v.price_credits)}</span>
                      <span>
                        {v.stock_mode === "serialized"
                          ? v.available_stock > 0
                            ? `Còn ${v.available_stock}`
                            : "Hết hàng"
                          : "Sẵn nhận đơn"}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {requiresInput && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-zinc-700">
                {cfg.input_label || "Email / ID tài khoản nhận gói"}{" "}
                <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={targetAccount}
                onChange={(e) => {
                  setTargetAccount(e.target.value)
                  if (error) setError("")
                }}
                placeholder={cfg.input_placeholder || "vd: email@domain.com"}
                className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 outline-none transition-colors focus:border-zinc-950 focus:bg-white"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-200/80 bg-zinc-50/70 px-4 py-3 text-xs text-zinc-600">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>
                {cfg.warranty_note ||
                  (selectedVariant?.fulfillment_payload?.warranty_days
                    ? `Bảo hành ${selectedVariant.fulfillment_payload.warranty_days} ngày`
                    : "Hỗ trợ qua Telegram 24/7")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-medium text-zinc-700">Số lượng:</span>
              <input
                type="number"
                min={selectedVariant?.min_qty ?? 1}
                max={
                  isSerialized
                    ? Math.max(1, selectedVariant?.available_stock ?? 1)
                    : (selectedVariant?.max_qty ?? 20)
                }
                value={qty}
                onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-center text-sm font-semibold text-zinc-950 outline-none focus:border-zinc-950"
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              {error}
            </div>
          )}
        </div>

        {selectedVariant && (
          <div className="border-t border-zinc-100 bg-zinc-50/80 px-6 py-4">
            <div className="mb-3 flex items-baseline justify-between">
              <div className="text-xs text-zinc-500">
                Tổng thanh toán
                {savings > 0 && (
                  <span className="ml-2 font-semibold text-emerald-600">
                    Tiết kiệm {formatVndFromXu(savings * qty)}
                  </span>
                )}
              </div>
              <div className="text-right">
                <span className="text-lg font-bold text-zinc-950">
                  {formatVndFromXu(selectedVariant.price_credits * qty)}
                </span>
                <span className="ml-1.5 text-xs text-zinc-500">
                  ({formatXu(selectedVariant.price_credits * qty)})
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => submit(false)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-300 bg-white px-4 py-2.5 text-sm font-semibold text-zinc-900 transition-colors hover:bg-zinc-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ShoppingBag className="h-4 w-4" />
                Thêm vào giỏ
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => submit(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Mua ngay
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
