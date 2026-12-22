import { useState } from "react"
import {
  ShoppingBag,
  Search,
  User,
  Shield,
  Package,
  Coins,
  Menu,
  X,
} from "lucide-react"
import type { MeResponse } from "../lib/types"
import { formatXu } from "../lib/format"
import { OperonLogo } from "./OperonLogo"
import { EcosystemSwitcher } from "./EcosystemSwitcher"

interface NavbarProps {
  route: string
  navigate: (path: string) => void
  cartCount: number
  onOpenCart: () => void
  me: MeResponse | null
}

export function Navbar({ route, navigate, cartCount, onOpenCart, me }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const walletBalance = me?.wallets?.[0]?.balance_credits

  const go = (path: string) => {
    setMobileOpen(false)
    navigate(path)
  }

  const isStoreActive = route === "/" || route.startsWith("/p/")
  const linkCls = (active: boolean) =>
    `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] font-medium transition-colors ${
      active
        ? "bg-white/[0.08] text-zinc-50"
        : "text-zinc-400 hover:bg-white/[0.04] hover:text-zinc-100"
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#09090B]/85 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <button
          id="nav-brand"
          onClick={() => go("/")}
          className="flex items-center gap-2.5 text-left transition-opacity hover:opacity-90"
        >
          <OperonLogo size={26} ariaLabel="Operon Store" className="shrink-0" />
          <div className="leading-tight">
            <div className="text-[14px] tracking-tight">
              <span className="font-semibold text-zinc-50">Operon</span>{" "}
              <span className="font-normal text-zinc-400">Store</span>
            </div>
            <div className="mono text-[10px] text-zinc-500">store.tuquet.com</div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Điều hướng chính">
          <button id="nav-products" onClick={() => go("/")} className={linkCls(isStoreActive)}>
            <Package className="h-3.5 w-3.5" />
            Sản phẩm
          </button>
          <button id="nav-lookup" onClick={() => go("/lookup")} className={linkCls(route === "/lookup")}>
            <Search className="h-3.5 w-3.5" />
            Tra cứu đơn
          </button>
          <button id="nav-account" onClick={() => go("/account")} className={linkCls(route === "/account")}>
            <User className="h-3.5 w-3.5" />
            Tài khoản
          </button>
          {(me?.is_staff || me?.is_admin) && (
            <button id="nav-admin" onClick={() => go("/admin")} className={linkCls(route === "/admin")}>
              <Shield className="h-3.5 w-3.5 text-emerald-400" />
              Quản trị
            </button>
          )}
        </nav>

        <div className="flex items-center gap-2">
          {me && walletBalance !== undefined && (
            <button
              onClick={() => go("/account")}
              className="hidden items-center gap-1.5 rounded-md border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-400 transition-colors hover:bg-emerald-500/15 sm:inline-flex"
              title="Số dư Ví Xu nội bộ"
            >
              <Coins className="h-3.5 w-3.5" />
              {formatXu(walletBalance)}
            </button>
          )}

          <button
            id="nav-cart"
            onClick={onOpenCart}
            className="relative inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-white/[0.03] px-3 text-[13px] font-medium text-zinc-100 transition-colors hover:border-white/20 hover:bg-white/[0.07]"
          >
            <ShoppingBag className="h-4 w-4 text-zinc-300" />
            <span className="hidden sm:inline">Giỏ hàng</span>
            {cartCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-emerald-500 px-1.5 text-[11px] font-bold text-zinc-950">
                {cartCount}
              </span>
            )}
          </button>

          <EcosystemSwitcher />

          <button
            id="nav-mobile-toggle"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-200 hover:bg-white/[0.07] md:hidden"
            aria-label={mobileOpen ? "Đóng menu" : "Mở menu"}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/[0.07] bg-[#0D0D10] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <button onClick={() => go("/")} className={`w-full justify-start ${linkCls(isStoreActive)}`}>
              <Package className="h-4 w-4" />
              Sản phẩm
            </button>
            <button onClick={() => go("/lookup")} className={`w-full justify-start ${linkCls(route === "/lookup")}`}>
              <Search className="h-4 w-4" />
              Tra cứu đơn
            </button>
            <button onClick={() => go("/account")} className={`w-full justify-start ${linkCls(route === "/account")}`}>
              <User className="h-4 w-4" />
              Tài khoản
            </button>
            {(me?.is_staff || me?.is_admin) && (
              <button onClick={() => go("/admin")} className={`w-full justify-start ${linkCls(route === "/admin")}`}>
                <Shield className="h-4 w-4 text-emerald-400" />
                Quản trị
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
