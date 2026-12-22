import { useMemo, useState } from "react"
import {
  Search,
  Sparkles,
  ShieldCheck,
  Zap,
  CalendarClock,
  ArrowUpRight,
  Bell,
  QrCode,
  RefreshCw,
} from "lucide-react"
import type { Category, Product } from "../lib/types"
import { formatVndFromXu, formatXu } from "../lib/format"

interface StoreHomeProps {
  categories: Category[]
  products: Product[]
  loading: boolean
  error: string
  onSelectProduct: (p: Product) => void
  onRetry: () => void
}

export function StoreHome({
  categories,
  products,
  loading,
  error,
  onSelectProduct,
  onRetry,
}: StoreHomeProps) {
  const [activeCategory, setActiveCategory] = useState<string>("all")
  const [query, setQuery] = useState("")

  const visibleCategories = useMemo(
    () =>
      categories.filter((c) => products.some((p) => p.category_slug === c.slug)),
    [categories, products],
  )

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return products.filter((p) => {
      if (activeCategory !== "all" && p.category_slug !== activeCategory) return false
      if (!q) return true
      return (
        p.name.toLowerCase().includes(q) ||
        (p.short_description ?? "").toLowerCase().includes(q) ||
        (p.tags ?? []).some((t) => t.toLowerCase().includes(q))
      )
    })
  }, [products, activeCategory, query])

  return (
    <div className="space-y-10 pb-20">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl border border-zinc-200/80 bg-white px-6 py-10 shadow-sm sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-emerald-100/70 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 left-10 h-64 w-64 rounded-full bg-zinc-100 blur-3xl" />
        <div className="relative max-w-2xl">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Sparkles className="h-3.5 w-3.5" />
            Hệ sinh thái Operon · Giao tự động 24/7
          </div>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-zinc-950 sm:text-4xl lg:text-[42px] lg:leading-[1.12]">
            Gói cước AI &amp; Bản quyền phần mềm cho cá nhân và đội nhóm
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-relaxed text-zinc-600 sm:text-base">
            Mua đứt license vĩnh viễn nhận key ngay từ kho mã hóa, hoặc đăng ký
            thuê bao theo số tháng (1T / 3T / 6T / 12T) kèm nhắc gia hạn tự động.
          </p>

          <div className="mt-7 grid gap-3 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5 text-xs font-medium text-zinc-700">
              <Zap className="h-4 w-4 shrink-0 text-emerald-600" />
              Giao key tức thì 24/7
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5 text-xs font-medium text-zinc-700">
              <QrCode className="h-4 w-4 shrink-0 text-emerald-600" />
              VietQR 0đ phí &amp; Ví Xu
            </div>
            <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5 text-xs font-medium text-zinc-700">
              <Bell className="h-4 w-4 shrink-0 text-emerald-600" />
              Theo dõi hạn &amp; gia hạn 1 chạm
            </div>
          </div>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            <button
              onClick={() => setActiveCategory("all")}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                activeCategory === "all"
                  ? "bg-zinc-950 text-white"
                  : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
              }`}
            >
              Tất cả ({products.length})
            </button>
            {visibleCategories.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveCategory(c.slug)}
                className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                  activeCategory === c.slug
                    ? "bg-zinc-950 text-white"
                    : "border border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50 hover:text-zinc-950"
                }`}
              >
                {c.name}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm Google, Office, Windows, AI..."
              className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-3 text-sm text-zinc-950 outline-none transition-colors placeholder:text-zinc-400 focus:border-zinc-950"
            />
          </div>
        </div>

        {/* Loading / Error / Grid */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-2xl border border-zinc-200 bg-white p-5"
              >
                <div className="h-5 w-24 rounded-full bg-zinc-100" />
                <div className="mt-4 h-5 w-3/4 rounded bg-zinc-100" />
                <div className="mt-2 h-4 w-full rounded bg-zinc-100" />
                <div className="mt-1.5 h-4 w-2/3 rounded bg-zinc-100" />
                <div className="mt-12 h-8 w-1/2 rounded bg-zinc-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/70 px-6 py-12 text-center">
            <p className="text-sm font-semibold text-rose-800">Không tải được danh mục sản phẩm</p>
            <p className="mt-1 text-xs text-rose-600">{error}</p>
            <button
              onClick={onRetry}
              className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-4 py-2 text-xs font-semibold text-white hover:bg-zinc-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Thử lại
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-2xl border border-zinc-200 bg-white px-6 py-14 text-center text-sm text-zinc-500">
            Không tìm thấy sản phẩm phù hợp với từ khóa "{query}".
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const cfg = p.fulfillment_config ?? {}
              const isSub = cfg.delivery_mode === "subscription_months"
              const minPrice = p.variants.length
                ? Math.min(...p.variants.map((v) => v.price_credits))
                : 0
              const comparePrice = p.variants.find((v) => v.price_credits === minPrice)?.compare_at_credits
              const totalSerializedStock = p.variants
                .filter((v) => v.stock_mode === "serialized")
                .reduce((s, v) => s + v.available_stock, 0)
              const hasSerialized = p.variants.some((v) => v.stock_mode === "serialized")

              return (
                <button
                  key={p.id}
                  onClick={() => onSelectProduct(p)}
                  className="card-hover group flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-5 text-left"
                >
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          isSub
                            ? "bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/70"
                            : "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200/70"
                        }`}
                      >
                        {isSub ? (
                          <>
                            <CalendarClock className="h-3 w-3" /> Thuê bao tháng
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="h-3 w-3" /> Mua đứt / Kho key
                          </>
                        )}
                      </span>
                      {cfg.badge && (
                        <span className="text-[11px] font-medium text-zinc-500">
                          {cfg.badge}
                        </span>
                      )}
                    </div>

                    <h3 className="mt-3.5 text-base font-bold leading-snug text-zinc-950 group-hover:text-emerald-700">
                      {p.name}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-zinc-500">
                      {p.short_description}
                    </p>
                  </div>

                  <div className="mt-5 flex items-end justify-between border-t border-zinc-100 pt-4">
                    <div>
                      <div className="text-[11px] text-zinc-500">
                        {p.variants.length > 1 ? "Chỉ từ" : "Giá bán"}
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-lg font-bold tracking-tight text-zinc-950">
                          {formatVndFromXu(minPrice)}
                        </span>
                        {comparePrice && comparePrice > minPrice && (
                          <span className="text-xs text-zinc-400 line-through">
                            {formatVndFromXu(comparePrice)}
                          </span>
                        )}
                      </div>
                      <div className="mono text-[11px] text-zinc-400">
                        {formatXu(minPrice)}
                        {hasSerialized && (
                          <span
                            className={`ml-2 font-sans font-medium ${
                              totalSerializedStock > 0 ? "text-emerald-600" : "text-rose-500"
                            }`}
                          >
                            · {totalSerializedStock > 0 ? `Sẵn ${totalSerializedStock}` : "Hết kho"}
                          </span>
                        )}
                      </div>
                    </div>

                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-100 text-zinc-700 transition-colors group-hover:bg-zinc-950 group-hover:text-white">
                      <ArrowUpRight className="h-4 w-4" />
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
