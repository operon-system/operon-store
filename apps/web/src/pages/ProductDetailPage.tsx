import { useEffect, useState } from "react"
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  Zap,
  CalendarClock,
  ShoppingBag,
  ChevronDown,
  Image as ImageIcon,
  Minus,
  Plus,
} from "lucide-react"
import { apiFetch } from "../lib/api"
import type { CartItem, Product, ProductVariant, RelatedProduct } from "../lib/types"
import { discountPercent, formatVndFromXu, formatXu } from "../lib/format"

interface ProductDetailPageProps {
  slug: string
  fallbackProduct?: Product | null
  resellerDiscountPercent?: number
  navigate: (path: string) => void
  onAddToCart: (item: CartItem, buyNow: boolean) => void
}

export function ProductDetailPage({
  slug,
  fallbackProduct,
  resellerDiscountPercent = 0,
  navigate,
  onAddToCart,
}: ProductDetailPageProps) {
  const [product, setProduct] = useState<Product | null>(fallbackProduct ?? null)
  const [related, setRelated] = useState<RelatedProduct[]>([])
  const [loading, setLoading] = useState(!fallbackProduct)
  const [error, setError] = useState("")
  const [selectedVariant, setSelectedVariant] = useState<ProductVariant | null>(
    fallbackProduct?.variants?.[0] ?? null,
  )
  const [qty, setQty] = useState(1)
  const [activeImg, setActiveImg] = useState<string>(fallbackProduct?.thumbnail_url ?? "")
  const [activeTab, setActiveTab] = useState<"details" | "guide" | "faq">("details")
  const [openFaq, setOpenFaq] = useState<number | null>(0)

  useEffect(() => {
    let alive = true
    setLoading(!fallbackProduct)
    setError("")
    apiFetch<{ product: Product; related: RelatedProduct[] }>(`/products/${slug}`)
      .then((res) => {
        if (!alive) return
        setProduct(res.product)
        setRelated(res.related ?? [])
        setSelectedVariant(res.product.variants?.[0] ?? null)
        setActiveImg(res.product.thumbnail_url ?? res.product.fulfillment_config?.gallery?.[0] ?? "")
        setQty(1)
      })
      .catch((err) => {
        if (!alive) return
        if (!fallbackProduct) setError(err instanceof Error ? err.message : "Không tải được sản phẩm.")
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [slug])

  if (loading) {
    return (
      <div className="grid gap-10 py-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="aspect-[16/10] animate-pulse rounded-2xl bg-white/[0.04]" />
        <div className="space-y-4">
          <div className="h-4 w-32 animate-pulse rounded bg-white/[0.06]" />
          <div className="h-9 w-3/4 animate-pulse rounded bg-white/[0.08]" />
          <div className="h-24 w-full animate-pulse rounded-xl bg-white/[0.04]" />
          <div className="h-12 w-full animate-pulse rounded-xl bg-white/[0.06]" />
        </div>
      </div>
    )
  }

  if (error || !product) {
    return (
      <div className="surface-card mx-auto my-12 max-w-md rounded-2xl p-10 text-center">
        <p className="text-sm font-semibold text-zinc-100">{error || "Không tìm thấy sản phẩm"}</p>
        <button onClick={() => navigate("/")} className="btn-primary mt-5 text-xs">
          <ArrowLeft className="h-3.5 w-3.5" />
          Quay lại danh mục
        </button>
      </div>
    )
  }

  const cfg = product.fulfillment_config ?? {}
  const gallery = Array.from(
    new Set([product.thumbnail_url, ...(cfg.gallery ?? [])].filter(Boolean) as string[]),
  )
  const deliveryMode =
    selectedVariant?.fulfillment_payload?.delivery_mode ||
    cfg.delivery_mode ||
    (product.product_type === "serial_stock" ? "license_key" : "digital_file")
  const isSub = deliveryMode === "subscription_months"
  const isSerialized = selectedVariant?.stock_mode === "serialized"
  const outOfStock = Boolean(isSerialized && (selectedVariant?.available_stock ?? 0) <= 0)
  const pct = selectedVariant
    ? discountPercent(selectedVariant.price_credits, selectedVariant.compare_at_credits)
    : 0

  const handleAction = (buyNow: boolean) => {
    if (!selectedVariant || outOfStock) return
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
        thumbnail_url: product.thumbnail_url,
        requires_input: Boolean(cfg.requires_input),
        input_label: cfg.input_label,
      },
      buyNow,
    )
  }

  const highlights = cfg.highlights ?? []
  const guide = cfg.activation_guide ?? []
  const faqs = cfg.faqs ?? []

  return (
    <div className="space-y-14 pb-24">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-2 text-xs text-zinc-500">
        <button onClick={() => navigate("/")} className="inline-flex items-center gap-1 hover:text-zinc-200">
          <ArrowLeft className="h-3.5 w-3.5" />
          Sản phẩm
        </button>
        {product.category_name && (
          <>
            <span>/</span>
            <span className="text-zinc-400">{product.category_name}</span>
          </>
        )}
        <span>/</span>
        <span className="truncate text-zinc-200">{product.name}</span>
      </nav>

      {/* Main 2-column PDP (NO text input forms — frictionless buy!) */}
      <section className="grid gap-8 lg:grid-cols-[1.15fr_1fr] lg:gap-12">
        {/* Left: Visuals */}
        <div className="space-y-3">
          <div className="surface-card overflow-hidden rounded-2xl">
            <div className="aspect-[16/10] w-full bg-[#0D0D10]">
              {activeImg ? (
                <img
                  src={activeImg}
                  alt={product.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-zinc-700">
                  <ImageIcon className="h-12 w-12" />
                </div>
              )}
            </div>
          </div>

          {gallery.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto pb-1">
              {gallery.map((url) => (
                <button
                  key={url}
                  onClick={() => setActiveImg(url)}
                  className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg border transition-all ${
                    activeImg === url
                      ? "border-emerald-500 ring-1 ring-emerald-500/40"
                      : "border-white/10 opacity-70 hover:opacity-100"
                  }`}
                >
                  <img src={url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 pt-2 text-xs text-zinc-400 sm:grid-cols-3">
            <div className="surface-card flex items-center gap-2 rounded-lg px-3 py-2.5">
              {isSub ? <CalendarClock className="h-3.5 w-3.5 text-emerald-400" /> : <Zap className="h-3.5 w-3.5 text-emerald-400" />}
              <span>{isSub ? "Cộng dồn tháng" : "Giao tự động 24/7"}</span>
            </div>
            <div className="surface-card flex items-center gap-2 rounded-lg px-3 py-2.5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>{isSub ? "Nhắc gia hạn" : "Kho AES-256"}</span>
            </div>
            <div className="surface-card col-span-2 flex items-center gap-2 rounded-lg px-3 py-2.5 sm:col-span-1">
              <Check className="h-3.5 w-3.5 text-emerald-400" />
              <span>VietQR / Ví Xu / MoMo</span>
            </div>
          </div>
        </div>

        {/* Right: Purchase Panel */}
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              {cfg.badge && (
                <span className="rounded-md border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-medium text-emerald-400">
                  {cfg.badge}
                </span>
              )}
              <span className="mono text-[11px] text-zinc-500">
                {selectedVariant?.sku}
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
              {product.name}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-zinc-400">
              {product.short_description}
            </p>
          </div>

          {/* Active Price Anchor */}
          {selectedVariant && (
            <div className="space-y-2 border-y border-white/[0.07] py-4">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-bold tracking-tight text-zinc-50">
                  {formatVndFromXu(
                    resellerDiscountPercent > 0
                      ? Math.max(1, selectedVariant.price_credits * qty - Math.floor((selectedVariant.price_credits * qty * resellerDiscountPercent) / 100))
                      : selectedVariant.price_credits * qty,
                  )}
                </span>
                {resellerDiscountPercent > 0 ? (
                  <span className="text-sm text-zinc-500 line-through">
                    {formatVndFromXu(selectedVariant.price_credits * qty)}
                  </span>
                ) : (
                  selectedVariant.compare_at_credits &&
                  selectedVariant.compare_at_credits > selectedVariant.price_credits && (
                    <span className="text-sm text-zinc-500 line-through">
                      {formatVndFromXu(selectedVariant.compare_at_credits * qty)}
                    </span>
                  )
                )}
                {resellerDiscountPercent > 0 ? (
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-xs font-semibold text-amber-300">
                    Đại lý -{resellerDiscountPercent}%
                  </span>
                ) : (
                  pct > 0 && (
                    <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-xs font-semibold text-emerald-400">
                      Tiết kiệm {pct}%
                    </span>
                  )
                )}
                <span className="mono ml-auto text-xs text-zinc-500">
                  {formatXu(
                    resellerDiscountPercent > 0
                      ? Math.max(1, selectedVariant.price_credits * qty - Math.floor((selectedVariant.price_credits * qty * resellerDiscountPercent) / 100))
                      : selectedVariant.price_credits * qty,
                  )}
                </span>
              </div>
              {resellerDiscountPercent > 0 && (
                <p className="text-[11px] text-amber-300/90">
                  Giá ưu đãi đại lý áp dụng tự động khi thanh toán qua VietQR / MoMo.
                </p>
              )}
            </div>
          )}

          {/* Tier / Variant Selector */}
          <div className="space-y-2.5">
            <div className="text-xs font-medium uppercase tracking-wider text-zinc-500">
              Chọn gói thời hạn / phiên bản
            </div>
            <div className="grid gap-2.5">
              {product.variants.map((v) => {
                const active = selectedVariant?.id === v.id
                const vOut = v.stock_mode === "serialized" && v.available_stock <= 0
                const months = Number(v.fulfillment_payload?.duration_months ?? 0)
                const perMonth = months > 1 ? Math.round(v.price_credits / months) : 0
                const vPct = discountPercent(v.price_credits, v.compare_at_credits)

                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => {
                      setSelectedVariant(v)
                      setQty(1)
                    }}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 text-left transition-all ${
                      active
                        ? "border-emerald-500/70 bg-emerald-500/[0.06]"
                        : "border-white/[0.08] bg-[#111114] hover:border-white/20"
                    } ${vOut ? "opacity-55" : ""}`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          active ? "border-emerald-400 bg-emerald-500" : "border-zinc-600"
                        }`}
                      >
                        {active && <Check className="h-2.5 w-2.5 text-zinc-950" />}
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-zinc-100">{v.name}</span>
                          {vPct > 0 && (
                            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-400">
                              -{vPct}%
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-500">
                          {v.stock_mode === "serialized"
                            ? v.available_stock > 0
                              ? `Còn sẵn ${v.available_stock} trong kho`
                              : "Tạm hết hàng"
                            : perMonth > 0
                              ? `~${formatVndFromXu(perMonth)} / tháng`
                              : "Sẵn sàng nhận đơn"}
                        </div>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold text-zinc-50">{formatVndFromXu(v.price_credits)}</div>
                      {v.compare_at_credits && v.compare_at_credits > v.price_credits && (
                        <div className="text-[11px] text-zinc-500 line-through">
                          {formatVndFromXu(v.compare_at_credits)}
                        </div>
                      )}
                    </div>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Quantity + CTAs */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="inline-flex h-11 items-center rounded-lg border border-white/10 bg-[#111114]">
                <button
                  onClick={() => setQty((q) => Math.max(selectedVariant?.min_qty ?? 1, q - 1))}
                  className="px-3 text-zinc-400 hover:text-zinc-100"
                  aria-label="Giảm"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-9 text-center text-sm font-semibold text-zinc-100">{qty}</span>
                <button
                  onClick={() =>
                    setQty((q) =>
                      Math.min(
                        isSerialized
                          ? Math.max(1, selectedVariant?.available_stock ?? 1)
                          : (selectedVariant?.max_qty ?? 20),
                        q + 1,
                      ),
                    )
                  }
                  className="px-3 text-zinc-400 hover:text-zinc-100"
                  aria-label="Tăng"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <button
                id="pdp-buy-now"
                disabled={outOfStock}
                onClick={() => handleAction(true)}
                className="btn-primary h-11 flex-1"
              >
                {outOfStock ? "Tạm hết hàng" : "Mua ngay"}
                {!outOfStock && <ArrowRight className="h-4 w-4" />}
              </button>
            </div>

            <button
              id="pdp-add-to-cart"
              disabled={outOfStock}
              onClick={() => handleAction(false)}
              className="btn-secondary h-11 w-full"
            >
              <ShoppingBag className="h-4 w-4" />
              Thêm vào giỏ hàng
            </button>

            <p className="text-center text-[11px] text-zinc-500">
              {cfg.warranty_note || "Hỗ trợ kỹ thuật nhanh qua Telegram"} ·{" "}
              <button
                type="button"
                onClick={() => navigate("/warranty")}
                className="underline decoration-white/20 underline-offset-2 transition-colors hover:text-zinc-200"
              >
                Chính sách bảo hành
              </button>{" "}
              ·{" "}
              <button
                type="button"
                onClick={() => navigate("/guide")}
                className="underline decoration-white/20 underline-offset-2 transition-colors hover:text-zinc-200"
              >
                Hướng dẫn mua
              </button>
            </p>
          </div>
        </div>
      </section>

      {/* Content Tabs: Highlights / Guide / FAQ */}
      <section className="space-y-6 border-t border-white/[0.07] pt-10">
        <div className="flex gap-2 overflow-x-auto border-b border-white/[0.07] pb-3 no-scrollbar">
          {[
            { id: "details", label: "Tính năng & Chi tiết" },
            { id: "guide", label: "Cách nhận & Kích hoạt" },
            { id: "faq", label: `Hỏi đáp (${faqs.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id as "details" | "guide" | "faq")}
              className={`shrink-0 rounded-lg px-4 py-2 text-xs font-medium transition-colors ${
                activeTab === t.id
                  ? "bg-white/[0.08] text-zinc-50"
                  : "text-zinc-400 hover:text-zinc-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab === "details" && (
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div className="space-y-3">
              <h2 className="text-base font-semibold text-zinc-100">Giới thiệu sản phẩm</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-zinc-400">
                {product.description || product.short_description}
              </p>
            </div>
            {highlights.length > 0 && (
              <div className="surface-card rounded-xl p-5">
                <h3 className="text-sm font-semibold text-zinc-100">Điểm nổi bật</h3>
                <ul className="mt-3.5 space-y-2.5">
                  {highlights.map((h, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-zinc-300">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        {activeTab === "guide" && (
          <div className="grid gap-4 md:grid-cols-3">
            {(guide.length
              ? guide
              : [
                  "Chọn gói phù hợp và bấm Mua ngay.",
                  "Hoàn tất thanh toán tại trang Checkout.",
                  "Nhận key ngay hoặc thông báo kích hoạt qua email.",
                ]
            ).map((step, i) => (
              <div key={i} className="surface-card rounded-xl p-5">
                <div className="mono text-xs font-semibold text-emerald-400">Bước 0{i + 1}</div>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">{step}</p>
              </div>
            ))}
          </div>
        )}

        {activeTab === "faq" && (
          <div className="max-w-3xl space-y-2.5">
            {faqs.length === 0 ? (
              <p className="text-sm text-zinc-500">Chưa có câu hỏi thường gặp cho sản phẩm này.</p>
            ) : (
              faqs.map((f, i) => (
                <div key={i} className="surface-card overflow-hidden rounded-xl">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="flex w-full items-center justify-between px-5 py-4 text-left text-sm font-medium text-zinc-100"
                  >
                    {f.q}
                    <ChevronDown
                      className={`h-4 w-4 text-zinc-500 transition-transform ${
                        openFaq === i ? "rotate-180" : ""
                      }`}
                    />
                  </button>
                  {openFaq === i && (
                    <div className="border-t border-white/[0.06] px-5 py-3.5 text-xs leading-relaxed text-zinc-400">
                      {f.a}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </section>

      {/* Related Products */}
      {related.length > 0 && (
        <section className="space-y-5 border-t border-white/[0.07] pt-10">
          <h2 className="text-lg font-semibold text-zinc-50">Có thể bạn quan tâm</h2>
          <div className="grid gap-5 sm:grid-cols-3">
            {related.map((r) => (
              <button
                key={r.id}
                onClick={() => navigate(`/p/${r.slug}`)}
                className="surface-card surface-card-hover group overflow-hidden rounded-xl text-left"
              >
                <div className="aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06] bg-[#0D0D10]">
                  {r.thumbnail_url ? (
                    <img
                      src={r.thumbnail_url}
                      alt={r.name}
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-zinc-700">
                      <ImageIcon className="h-6 w-6" />
                    </div>
                  )}
                </div>
                <div className="p-4">
                  <div className="truncate text-sm font-semibold text-zinc-100 group-hover:text-emerald-400">
                    {r.name}
                  </div>
                  <div className="mt-1 text-xs font-semibold text-zinc-300">
                    {r.min_price ? `Từ ${formatVndFromXu(r.min_price)}` : "Xem chi tiết"}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
