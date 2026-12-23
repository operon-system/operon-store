import { useEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import {
  ArrowUpRight,
  BookOpenCheck,
  Cloud,
  Grip,
  ShoppingBag,
  Terminal,
  UserRound,
} from "lucide-react"

import type { LucideIcon } from "lucide-react"

interface EcosystemApp {
  name: string
  host: string
  url: string
  desc: string
  Icon: LucideIcon
  current?: boolean
}

const APPS: readonly EcosystemApp[] = [
  {
    name: "Console",
    host: "operon.tuquet.com",
    url: "https://operon.tuquet.com",
    desc: "Agent Harness",
    Icon: Terminal,
  },
  {
    name: "Store",
    host: "store.tuquet.com",
    url: "https://store.tuquet.com",
    desc: "Courses & Licenses",
    Icon: ShoppingBag,
    current: true,
  },
  {
    name: "Quiz",
    host: "quiz.tuquet.com",
    url: "https://quiz.tuquet.com",
    desc: "Practice Hub",
    Icon: BookOpenCheck,
  },
  {
    name: "Storage",
    host: "storage.tuquet.com",
    url: "https://storage.tuquet.com",
    desc: "Cloud & Sync",
    Icon: Cloud,
  },
  {
    name: "ID",
    host: "account.tuquet.com",
    url: "https://account.tuquet.com",
    desc: "Account Center",
    Icon: UserRound,
  },
]

function SwitcherPanel({ onClose }: { onClose: () => void }) {
  return (
    <div
      role="menu"
      className="rounded-2xl border border-white/15 bg-[#0E0E11] p-2 shadow-2xl"
    >
      <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
        Operon Ecosystem
      </div>
      <div className="space-y-0.5">
        {APPS.map(({ name, host, url, desc, Icon, current }) => (
          <a
            key={host}
            href={url}
            role="menuitem"
            onClick={onClose}
            className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 transition-colors ${
              current
                ? "bg-white/[0.08] text-zinc-50"
                : "text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-50"
            }`}
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                  current
                    ? "border-white/20 bg-white/[0.08] text-zinc-50"
                    : "border-white/10 bg-[#141418] text-zinc-300 group-hover:text-zinc-50"
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 leading-tight">
                <div className="flex items-center gap-1.5 text-[13px] tracking-tight">
                  <span className="font-semibold text-zinc-100">{name}</span>
                  <span className="truncate text-[11px] font-normal text-zinc-500">
                    · {desc}
                  </span>
                </div>
                <div className="mono truncate text-[10px] text-zinc-500">{host}</div>
              </div>
            </div>
            {current ? (
              <span className="shrink-0 rounded-md border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-zinc-300">
                Đang mở
              </span>
            ) : (
              <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-zinc-600 transition-colors group-hover:text-zinc-300" />
            )}
          </a>
        ))}
      </div>
      <div className="mt-1.5 border-t border-white/[0.08] px-2.5 pb-1 pt-2">
        <a
          href="https://tuquet.com"
          onClick={onClose}
          className="flex items-center justify-between text-[11px] text-zinc-500 transition-colors hover:text-zinc-200"
        >
          <span>tuquet.com · Personal Portfolio</span>
          <ArrowUpRight className="h-3 w-3" />
        </a>
      </div>
    </div>
  )
}

export function EcosystemSwitcher() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const mobilePortalRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      const target = e.target as Node
      if (ref.current?.contains(target)) return
      if (mobilePortalRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false)
    }
    document.addEventListener("mousedown", onDocClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("mousedown", onDocClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [open])

  const close = () => setOpen(false)

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Chuyển đổi ứng dụng Operon"
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-zinc-50"
      >
        <Grip className="h-4 w-4" />
      </button>

      {open && (
        <>
          <div className="absolute right-0 top-11 z-50 hidden w-80 sm:block">
            <SwitcherPanel onClose={close} />
          </div>

          {typeof document !== "undefined" &&
            createPortal(
              <div ref={mobilePortalRef} className="sm:hidden">
                <div
                  aria-hidden="true"
                  onClick={close}
                  className="fixed inset-0 z-40 bg-black/55"
                />
                <div className="fixed inset-x-3 top-[4.5rem] z-50">
                  <SwitcherPanel onClose={close} />
                </div>
              </div>,
              document.body,
            )}
        </>
      )}
    </div>
  )
}
