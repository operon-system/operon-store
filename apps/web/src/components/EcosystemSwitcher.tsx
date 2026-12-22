import { useEffect, useRef, useState } from "react"
import { Grip, ArrowUpRight } from "lucide-react"
import { OperonLogo } from "./OperonLogo"

const APPS = [
  { name: "Console", host: "operon.tuquet.com", url: "https://operon.tuquet.com", desc: "Agent Harness" },
  { name: "Store", host: "store.tuquet.com", url: "https://store.tuquet.com", desc: "AI & Licenses", current: true },
  { name: "Quiz", host: "quiz.tuquet.com", url: "https://quiz.tuquet.com", desc: "Practice Hub" },
  { name: "Storage", host: "storage.tuquet.com", url: "https://storage.tuquet.com", desc: "Cloud & Sync" },
  { name: "ID", host: "account.tuquet.com", url: "https://account.tuquet.com", desc: "Account Center" },
]

export function EcosystemSwitcher() {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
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

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="Chuyển đổi ứng dụng Operon"
        aria-expanded={open}
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/10 bg-white/[0.03] text-zinc-300 transition-colors hover:border-white/20 hover:bg-white/[0.07] hover:text-zinc-50"
      >
        <Grip className="h-4 w-4" />
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 top-11 z-50 w-72 rounded-2xl border border-white/10 bg-[#09090B]/95 p-2 shadow-2xl backdrop-blur-xl"
        >
          <div className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wider text-zinc-500">
            Operon Ecosystem
          </div>
          <div className="space-y-0.5">
            {APPS.map((app) => (
              <a
                key={app.host}
                href={app.url}
                onClick={() => setOpen(false)}
                className={`group flex items-center justify-between rounded-xl px-2.5 py-2 transition-colors ${
                  app.current ? "bg-white/[0.07] text-zinc-50" : "text-zinc-300 hover:bg-white/[0.05] hover:text-zinc-50"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#111114]">
                    <OperonLogo size={18} ariaLabel={`Operon ${app.name}`} />
                  </div>
                  <div className="leading-tight">
                    <div className="text-[13px] tracking-tight">
                      <span className="font-semibold text-zinc-100">Operon</span>{" "}
                      <span className="font-normal text-zinc-400">{app.name}</span>
                    </div>
                    <div className="mono text-[10px] text-zinc-500">{app.host}</div>
                  </div>
                </div>
                {app.current ? (
                  <span className="rounded-md border border-white/10 bg-white/[0.06] px-1.5 py-0.5 text-[10px] text-zinc-400">
                    Đang mở
                  </span>
                ) : (
                  <ArrowUpRight className="h-3.5 w-3.5 text-zinc-600 transition-colors group-hover:text-zinc-300" />
                )}
              </a>
            ))}
          </div>
          <div className="mt-1.5 border-t border-white/[0.06] px-2.5 pt-2 pb-1">
            <a
              href="https://tuquet.com"
              className="flex items-center justify-between text-[11px] text-zinc-500 transition-colors hover:text-zinc-200"
            >
              <span>tuquet.com · Personal Portfolio</span>
              <ArrowUpRight className="h-3 w-3" />
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
