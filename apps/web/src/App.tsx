import { Suspense, lazy, useCallback, useEffect, useState } from "react"
import { Navbar } from "./components/Navbar"
import { CartDrawer } from "./components/CartDrawer"
import { OperonLogo } from "./components/OperonLogo"
import { StoreHome } from "./pages/StoreHome"
import { ProductDetailPage } from "./pages/ProductDetailPage"
import { CheckoutPage } from "./pages/CheckoutPage"
import { LookupPage } from "./pages/LookupPage"
import { AccountPage } from "./pages/AccountPage"
import { InfoPage, type InfoPageKind } from "./pages/InfoPage"
import { apiFetch } from "./lib/api"
import { supabase } from "./lib/supabase"
import type {
  CartItem,
  Category,
  MeResponse,
  PaymentGateway,
  Product,
} from "./lib/types"

const AdminPage = lazy(() =>
  import("./pages/AdminPage").then((m) => ({ default: m.AdminPage })),
)

const CART_KEY = "operon_store_cart_v1"

function readStoredCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

export function App() {
  const [route, setRoute] = useState<string>(() => window.location.pathname || "/")
  const [categories, setCategories] = useState<Category[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [gateways, setGateways] = useState<PaymentGateway[]>([])
  const [demoPaymentActive, setDemoPaymentActive] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState("")
  const [me, setMe] = useState<MeResponse | null>(null)
  const [cart, setCart] = useState<CartItem[]>(readStoredCart)
  const [cartOpen, setCartOpen] = useState(false)

  const navigate = useCallback((path: string) => {
    if (window.location.pathname !== path) {
      window.history.pushState({}, "", path)
    }
    setRoute(path)
    window.scrollTo({ top: 0, behavior: "smooth" })
  }, [])

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || "/")
    window.addEventListener("popstate", onPop)
    return () => window.removeEventListener("popstate", onPop)
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart))
    } catch {
      // ignore storage errors
    }
  }, [cart])

  const loadCatalog = useCallback(async () => {
    setLoading(true)
    setError("")
    try {
      const data = await apiFetch<{
        categories: Category[]
        products: Product[]
        gateways: PaymentGateway[]
        store_meta?: { demo_payment_active?: boolean }
      }>("/catalog")
      setCategories(data.categories ?? [])
      setProducts(data.products ?? [])
      setGateways(data.gateways ?? [])
      setDemoPaymentActive(Boolean(data.store_meta?.demo_payment_active))
    } catch (err) {
      setError(err instanceof Error ? err.message : "Lỗi kết nối máy chủ.")
    } finally {
      setLoading(false)
    }
  }, [])

  const loadMe = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    if (!data.session) {
      setMe(null)
      return
    }
    try {
      const res = await apiFetch<MeResponse>("/me")
      setMe(res)
    } catch {
      setMe(null)
    }
  }, [])

  useEffect(() => {
    loadCatalog()
    loadMe()
    const { data: sub } = supabase.auth.onAuthStateChange(() => {
      loadMe()
      loadCatalog()
    })
    return () => sub.subscription.unsubscribe()
  }, [loadCatalog, loadMe])

  const addToCart = (item: CartItem, buyNow: boolean) => {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.variant_id === item.variant_id)
      if (idx >= 0) {
        const next = [...prev]
        next[idx] = {
          ...next[idx],
          quantity: next[idx].quantity + item.quantity,
          thumbnail_url: item.thumbnail_url ?? next[idx].thumbnail_url,
          target_account: item.target_account ?? next[idx].target_account,
          renew_subscription_id: item.renew_subscription_id ?? next[idx].renew_subscription_id,
        }
        return next
      }
      return [...prev, item]
    })
    if (buyNow) {
      setCartOpen(false)
      navigate("/checkout")
    } else {
      setCartOpen(true)
    }
  }

  const handleRenewSubscription = (subItem: CartItem) => {
    const matchedProduct = products.find((p) => p.id === subItem.product_id)
    const matchedVariant = matchedProduct?.variants.find((v) => v.id === subItem.variant_id)
    addToCart(
      {
        ...subItem,
        price_credits: matchedVariant?.price_credits ?? subItem.price_credits,
        sku: matchedVariant?.sku ?? subItem.sku,
        thumbnail_url: matchedProduct?.thumbnail_url ?? subItem.thumbnail_url,
        product_slug: matchedProduct?.slug ?? subItem.product_slug,
      },
      true,
    )
  }

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0)
  const productMatch = route.match(/^\/p\/([a-z0-9-]+)\/?$/i)
  const productSlug = productMatch ? decodeURIComponent(productMatch[1]) : null
  const matchedProduct = productSlug ? products.find((p) => p.slug === productSlug) ?? null : null
  const infoKind: InfoPageKind | null =
    route === "/warranty"
      ? "warranty"
      : route === "/guide"
        ? "guide"
        : route === "/terms"
          ? "terms"
          : null

  return (
    <div className="flex min-h-screen flex-col bg-[#09090B] text-zinc-100">
      <Navbar
        route={route}
        navigate={navigate}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        me={me}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-8 sm:px-6">
        {productSlug ? (
          <ProductDetailPage
            slug={productSlug}
            fallbackProduct={matchedProduct}
            resellerDiscountPercent={
              me?.store_role === "reseller" ? (me.discount_percent ?? 0) : 0
            }
            navigate={navigate}
            onAddToCart={addToCart}
          />
        ) : infoKind ? (
          <InfoPage kind={infoKind} navigate={navigate} />
        ) : route === "/checkout" ? (
          <CheckoutPage
            items={cart}
            gateways={gateways}
            me={me}
            demoPaymentActive={demoPaymentActive}
            onClearCart={() => setCart([])}
            onRefreshMe={loadMe}
            navigate={navigate}
          />
        ) : route === "/lookup" ? (
          <LookupPage />
        ) : route === "/account" ? (
          <AccountPage
            me={me}
            onAuthChange={() => {
              loadMe()
              loadCatalog()
            }}
            onRenewSubscription={handleRenewSubscription}
            navigate={navigate}
          />
        ) : route === "/admin" ? (
          <Suspense
            fallback={
              <div className="surface-card mx-auto max-w-md rounded-2xl p-10 text-center text-sm text-zinc-400">
                Đang tải Merchant Studio...
              </div>
            }
          >
            <AdminPage
              me={me}
              navigate={navigate}
              onCatalogChanged={loadCatalog}
            />
          </Suspense>
        ) : (
          <StoreHome
            categories={categories}
            products={products}
            loading={loading}
            error={error}
            onOpenProduct={(slug) => navigate(`/p/${slug}`)}
            onGoLookup={() => navigate("/lookup")}
            onRetry={loadCatalog}
          />
        )}
      </main>

      <footer className="border-t border-white/[0.08] bg-[#09090B]">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-7 text-xs text-zinc-500 sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <OperonLogo size={16} ariaLabel="Operon" className="shrink-0 opacity-90" />
            <span>
              © {new Date().getFullYear()}{" "}
              <span className="font-semibold text-zinc-200">Operon</span>{" "}
              <span className="text-zinc-400">Store</span> · Hệ sinh thái Operon
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
            <button onClick={() => navigate("/guide")} className="transition-colors hover:text-zinc-200">
              Hướng dẫn
            </button>
            <button onClick={() => navigate("/warranty")} className="transition-colors hover:text-zinc-200">
              Bảo hành
            </button>
            <button onClick={() => navigate("/terms")} className="transition-colors hover:text-zinc-200">
              Điều khoản
            </button>
            <button onClick={() => navigate("/lookup")} className="transition-colors hover:text-zinc-200">
              Tra cứu đơn
            </button>
            <button onClick={() => navigate("/account")} className="transition-colors hover:text-zinc-200">
              Tài khoản
            </button>
            {(me?.is_staff || me?.is_admin) && (
              <button onClick={() => navigate("/admin")} className="transition-colors hover:text-zinc-200">
                Quản trị
              </button>
            )}
            <a
              href="https://operon.tuquet.com"
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-zinc-200"
            >
              Operon Console
            </a>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={(vid, qty) =>
          setCart((prev) => prev.map((x) => (x.variant_id === vid ? { ...x, quantity: qty } : x)))
        }
        onRemove={(vid) => setCart((prev) => prev.filter((x) => x.variant_id !== vid))}
        onCheckout={() => {
          setCartOpen(false)
          navigate("/checkout")
        }}
      />
    </div>
  )
}
