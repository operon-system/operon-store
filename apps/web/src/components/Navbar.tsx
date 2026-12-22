import {
  ShoppingBag,
  Search,
  User,
  Shield,
  Package,
  Coins,
} from "lucide-react"
import type { MeResponse } from "../lib/types"
import { formatXu } from "../lib/format"

interface NavbarProps {
  route: string
  navigate: (path: string) => void
  cartCount: number
  onOpenCart: () => void
  me: MeResponse | null
}

export function Navbar({ route, navigate, cartCount, onOpenCart, me }: NavbarProps) {
  const walletBalance = me?.wallets?.[0]?.balance_credits
  const linkCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors ${
      active
        ? "bg-zinc-900 text-white"
        : "text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950"
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <button
          onClick={() => navigate("/")}
          className="flex items-center gap-2.5 text-left"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-zinc-950 text-white shadow-sm">
            <span className="mono text-sm font-bold">O</span>
          </div>
          <div className="leading-tight">
            <div className="text-sm font-semibold tracking-tight text-zinc-950">
              Operon Store
            </div>
            <div className="text-[11px] font-medium text-zinc-500">
              store.tuquet.com
            </div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 md:flex">
          <button onClick={() => navigate("/")} className={linkCls(route === "/")}>
            <Package className="h-4 w-4" />
            Sản phẩm
          </button>
          <button
            onClick={() => navigate("/lookup")}
            className={linkCls(route === "/lookup")}
          >
            <Search className="h-4 w-4" />
            Tra cứu đơn
          </button>
          <button
            onClick={() => navigate("/account")}
            className={linkCls(route === "/account")}
          >
            <User className="h-4 w-4" />
            Tài khoản
          </button>
          {me?.is_admin && (
            <button
              onClick={() => navigate("/admin")}
              className={linkCls(route === "/admin")}
            >
              <Shield className="h-4 w-4" />
              Quản trị
            </button>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {me && walletBalance !== undefined && (
            <button
              onClick={() => navigate("/account")}
              className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 sm:inline-flex"
              title="Số dư Ví Xu nội bộ"
            >
              <Coins className="h-3.5 w-3.5" />
              {formatXu(walletBalance)}
            </button>
          )}

          <button
            onClick={() => navigate("/account")}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 md:hidden"
            aria-label="Tài khoản"
          >
            <User className="h-4 w-4" />
          </button>

          {me?.is_admin && (
            <button
              onClick={() => navigate("/admin")}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50 md:hidden"
              aria-label="Quản trị"
            >
              <Shield className="h-4 w-4" />
            </button>
          )}

          <button
            onClick={onOpenCart}
            className="relative inline-flex items-center gap-2 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm font-medium text-zinc-900 shadow-sm transition-colors hover:border-zinc-300 hover:bg-zinc-50"
          >
            <ShoppingBag className="h-4 w-4" />
            <span className="hidden sm:inline">Giỏ hàng</span>
            {cartCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-600 px-1.5 text-[11px] font-bold text-white">
                {cartCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  )
}
