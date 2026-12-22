import { useMemo, useState } from "react"
import {
  Search,
  ShieldCheck,
  Zap,
  CalendarClock,
  ArrowRight,
  ArrowUpRight,
  QrCode,
  RefreshCw,
  Image as ImageIcon,
  SlidersHorizontal,
} from "lucide-react"
import type { Category, Product } from "../lib/types"
import {
  HERO_ARTWORK_URL,
  discountPercent,
  formatVndFromXu,
} from "../lib/format"

interface StoreHomeProps {
  categories: Category[]
  products: Product[]
  loading: boolean
  error: string
  onOpenProduct: (slug: string) => void
  onGoLookup: () => void
  onRetry: () => void
}

type SortKey = "featured" | "price_asc" | "price_desc"

export function StoreHome({
  categories,
  products,
  loading,
  error,
  onOpenProduct,
  onGoLookup,
  onRetry,
}: StoreHomeProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all")
  const [query, setQuery] = useState("")
  const [sortBy, setSortBy] = useState<SortKey>("featured")

  const visibleCategories = useMemo(
    () => categories.filter((c) => products.some((p) => p.category_slug === c.slug)),
    [categories, products],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    const base = products.filter((p) => {
      if (activeCategory !== "all" && p.category_slug !== activeCategory) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.short_description ?? "").toLowerCase().includes(q) ||
        (p.category_name ?? "").toLowerCase().includes(q) ||
        (p.tags ?? []).some((t) => t.toLowerCase().includes(q))
      )
    })
    if (sortBy === "featured") return base
    const minOf = (p: Product) =>
      p.variants.length ? Math.min(...p.variants.map((v) => v.price_credits)) : 0
    return [...base].sort((a, b) =>
      sortBy === "price_asc" ? minOf(a) - minOf(b) : minOf(b) - minOf(a),
    )
  }, [products, activeCategory, query, sortBy])

  const scrollToCatalog = () => {
    document.getElementById("catalog-section")?.scrollIntoView({ behavior: "smooth" })
  }

  return (
    <div className="space-y-16 pb-24">
      {/* Split Editorial Hero */}
      <section className="grid items-center gap-8 pt-2 lg:grid-cols-[1.05fr_1fr] lg:gap-12 lg:pt-6">
        <div className="space-y-6">
          <div className="mono text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-400">
            Operon Store · Digital Software &amp; AI
          </div>
          <h1 className="text-3xl font-semibold tracking-[-0.03em] text-zinc-50 sm:text-5xl sm:leading-[1.08]">
            Gói cước AI và bản quyền phần mềm, giao ngay trong vài giây.
          </h1>
          <p className="max-w-lg text-[15px] leading-relaxed text-zinc-400">
            Chọn gói thuê bao linh hoạt 1–12 tháng hoặc mua đứt license vĩnh viễn.
            Thanh toán bằng Ví Xu, VietQR hoặc MoMo với chi phí trung gian 0đ.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button onClick={scrollToCatalog} className="btn-primary px-5 py-2.5">
              Khám phá sản phẩm
              <ArrowRight className="h-4 w-4" />
            </button>
            <button onClick={onGoLookup} className="btn-secondary px-5 py-2.5">
              Tra cứu đơn hàng
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t border-white/[0.07] pt-6 text-xs">
            <div>
              <div className="font-semibold text-zinc-100">Kho mã hóa</div>
              <div className="mt-0.5 text-zinc-500">AES-256-GCM 24/7</div>
            </div>
            <div>
              <div className="font-semibold text-zinc-100">0đ phí cổng</div>
              <div className="mt-0.5 text-zinc-500">VietQR &amp; Ví Xu</div>
            </div>
            <div>
              <div className="font-semibold text-zinc-100">Theo dõi hạn</div>
              <div className="mt-0.5 text-zinc-500">Gia hạn cộng dồn</div>
            </div>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-2xl border border-white/[0.09] bg-[#0D0D10] shadow-2xl">
          <div className="aspect-[16/10] w-full overflow-hidden">
            <img
              src={HERO_ARTWORK_URL}
              alt="Operon Store — Gói cước AI và thẻ bản quyền số"
              className="h-full w-full object-cover object-center"
            />
          </div>
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#09090B]/60 via-transparent to-transparent" />
        </div>
      </section>

      {/* Catalog Toolbar + Product Grid */}
      <section id="catalog-section" className="scroll-mt-24 space-y-6">
        <div className="flex flex-col gap-4 border-b border-white/[0.07] pb-5 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="text-xl font-semibold tracking-tight text-zinc-50">
              Danh mục sản phẩm
            </h2>
            <p className="mt-1 text-xs text-zinc-500">
              {products.length} sản phẩm đang mở bán · Bấm vào từng sản phẩm để xem chi tiết &amp; chọn gói
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Tìm Google, AI, Office..."
                className="input-dark py-2 pl-9 pr-3 text-xs"
              />
            </div>
            <div className="relative">
              <SlidersHorizontal className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
              <select
                aria-label="Sắp xếp"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className="input-dark cursor-pointer py-2 pl-9 pr-8 text-xs"
              >
                <option value="featured">Nổi bật</option>
                <option value="price_asc">Giá thấp → cao</option>
                <option value="price_desc">Giá cao → thấp</option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Pills (hidden scrollbar on mobile) */}
        <div className="no-scrollbar flex items-center gap-2 overflow-x-auto">
          <button
            onClick={() => setActiveCategory("all")}
            className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeCategory === "all"
                ? "bg-zinc-50 text-zinc-950"
                : "border border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-100"
            }`}
          >
            Tất cả ({products.length})
          </button>
          {visibleCategories.map((c) => (
            <button
              key={c.id}
              onClick={() => setActiveCategory(c.slug)}
              className={`shrink-0 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors ${
                activeCategory === c.slug
                  ? "bg-zinc-50 text-zinc-950"
                  : "border border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-100"
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        {/* Grid */}
        {loading ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="surface-card overflow-hidden rounded-xl">
                <div className="aspect-[16/10] animate-pulse bg-white/[0.04]" />
                <div className="space-y-3 p-5">
                  <div className="h-4 w-24 animate-pulse rounded bg-white/[0.06]" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-white/[0.08]" />
                  <div className="h-3.5 w-full animate-pulse rounded bg-white/[0.05]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="surface-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
            <p className="text-sm font-semibold text-rose-400">Không tải được danh mục sản phẩm</p>
            <p className="mt-1 text-xs text-zinc-500">{error}</p>
            <button onClick={onRetry} className="btn-primary mt-4 text-xs">
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="surface-card rounded-2xl px-6 py-16 text-center text-sm text-zinc-500">
            Không tìm thấy sản phẩm phù hợp với từ khóa “{query}”.
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const cfg = p.fulfillment_config ?? {}
              const isSub = cfg.delivery_mode === "subscription_months"
              const minPrice = p.variants.length
                ? Math.min(...p.variants.map((v) => v.price_credits))
                : 0
              const cheapestVar = p.variants.find((v) => v.price_credits === minPrice)
              const pct = discountPercent(minPrice, cheapestVar?.compare_at_credits)
              const hasSerialized = p.variants.some((v) => v.stock_mode === "serialized")
              const stockCount = p.variants
                .filter((v) => v.stock_mode === "serialized")
                .reduce((s, v) => s + v.available_stock, 0)

              return (
                <button
                  key={p.id}
                  onClick={() => onOpenProduct(p.slug)}
                  className="surface-card surface-card-hover group flex flex-col overflow-hidden rounded-xl text-left"
                >
                  {/* Artwork 16:10 */}
                  <div className="relative aspect-[16/10] w-full overflow-hidden border-b border-white/[0.06] bg-[#0D0D10]">
                    {p.thumbnail_url ? (
                      <img
                        src={p.thumbnail_url}
                        alt={p.name}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-zinc-700">
                        <ImageIcon className="h-8 w-8" />
                      </div>
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#111114]/80 via-transparent to-transparent" />
                    <div className="absolute left-3 top-3 flex items-center gap-1.5">
                      {cfg.badge && (
                        <span className="rounded-md border border-white/15 bg-black/65 px-2 py-0.5 text-[10px] font-medium text-zinc-100 backdrop-blur-md">
                          {cfg.badge}
                        </span>
                      )}
                      {pct > 0 && (
                        <span className="rounded-md bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-zinc-950">
                          -{pct}%
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body */}
                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] text-zinc-500">
                        {isSub ? (
                          <CalendarClock className="h-3 w-3 text-emerald-400" />
                        ) : (
                          <ShieldCheck className="h-3 w-3 text-emerald-400" />
                        )}
                        <span>{isSub ? "Thuê bao theo tháng" : cfg.is_perpetual ? "Bản quyền vĩnh viễn" : "Giao tự động"}</span>
                        {hasSerialized && (
                          <span className={stockCount > 0 ? "text-emerald-400" : "text-rose-400"}>
                            · {stockCount > 0 ? `Sẵn ${stockCount}` : "Hết hàng"}
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2 text-[15px] font-semibold leading-snug text-zinc-50 transition-colors group-hover:text-emerald-400">
                        {p.name}
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-400">
                        {p.short_description}
                      </p>
                    </div>

                    <div className="mt-5 flex items-end justify-between border-t border-white/[0.06] pt-3.5">
                      <div>
                        <div className="flex items-baseline gap-2">
                          <span className="text-base font-semibold tracking-tight text-zinc-50">
                            {p.variants.length > 1 ? `Từ ${formatVndFromXu(minPrice)}` : formatVndFromXu(minPrice)}
                          </span>
                          {cheapestVar?.compare_at_credits && cheapestVar.compare_at_credits > minPrice && (
                            <span className="text-xs text-zinc-600 line-through">
                              {formatVndFromXu(cheapestVar.compare_at_credits)}
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-500">
                          {p.variants.length} tùy chọn gói
                        </div>
                      </div>
                      <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors group-hover:border-zinc-50 group-hover:bg-zinc-50 group-hover:text-zinc-950">
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>

      {/* Clean 3-Step Buying Flow */}
      <section className="border-t border-white/[0.07] pt-12">
        <div className="grid gap-8 md:grid-cols-3">
          {[
            {
              step: "01",
              icon: <CalendarClock className="h-4 w-4 text-emerald-400" />,
              title: "Chọn gói phù hợp",
              desc: "Xem chi tiết tính năng, so sánh chu kỳ 1 / 3 / 6 / 12 tháng hoặc mua đứt vĩnh viễn. Không bắt điền form phiền hà.",
            },
            {
              step: "02",
              icon: <QrCode className="h-4 w-4 text-emerald-400" />,
              title: "Thanh toán linh hoạt",
              desc: "Hỗ trợ Ví Xu Nội Bộ (nhận sau 1 giây), chuyển khoản VietQR 24/7 và Ví điện tử MoMo với chi phí giao dịch thấp.",
            },
            {
              step: "03",
              icon: <Zap className="h-4 w-4 text-emerald-400" />,
              title: "Nhận hàng & theo dõi hạn",
              desc: "Key từ kho mã hóa giao ngay sau khi khớp thanh toán; gói thuê bao theo dõi ngày hết hạn & gia hạn 1 chạm.",
            },
          ].map((it) => (
            <div key={it.step} className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <span className="mono text-[11px] font-semibold text-zinc-500">{it.step}</span>
                {it.icon}
                <h3 className="text-sm font-semibold text-zinc-100">{it.title}</h3>
              </div>
              <p className="text-xs leading-relaxed text-zinc-400">{it.desc}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
