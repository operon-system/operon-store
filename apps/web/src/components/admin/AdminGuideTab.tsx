import {
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  PackagePlus,
  KeyRound,
  ShoppingCart,
  CalendarClock,
  Landmark,
  Image as ImageIcon,
  Webhook,
} from "lucide-react"

export interface AdminOverviewStats {
  total_orders: number
  pending_orders: number
  revenue_credits: number
  estimated_profit_credits: number
  pending_subscriptions: number
  expiring_subscriptions: number
  low_stock_variants: number
  available_keys: number
  products_missing_image: number
  has_demo_bank_account: boolean
  mock_stripe_active: number
  vault_encrypted: boolean
  telegram_configured: boolean
  resend_configured: boolean
  sepay_configured: boolean
}

interface AdminGuideTabProps {
  overview: AdminOverviewStats | null
  onJump: (tab: "overview" | "orders" | "subs" | "vault" | "catalog" | "payments" | "announce") => void
}

export function AdminGuideTab({ overview, onJump }: AdminGuideTabProps) {
  const checklist = [
    {
      id: "bank",
      title: "Thay số tài khoản VietQR demo (0000123456789)",
      desc: "Khách thanh toán hiện sẽ nhận mã QR của tài khoản cấu hình tại mục Thanh toán. Hãy cập nhật STK thật của bạn trước khi chạy bán chính thức.",
      done: overview ? !overview.has_demo_bank_account : false,
      actionLabel: "Mở Thanh toán",
      onClick: () => onJump("payments"),
      warn: true,
    },
    {
      id: "gateways",
      title: "Kiểm tra cổng thanh toán đang bật",
      desc: "Khuyên dùng: Ví Xu Nội Bộ, VietQR và MoMo. Cổng Stripe giả lập nên luôn giữ ở trạng thái tắt.",
      done: overview ? overview.mock_stripe_active === 0 : false,
      actionLabel: "Quản lý cổng",
      onClick: () => onJump("payments"),
      warn: false,
    },
    {
      id: "images",
      title: "Ảnh minh họa cho toàn bộ sản phẩm",
      desc:
        overview && overview.products_missing_image > 0
          ? `Còn ${overview.products_missing_image} sản phẩm chưa có ảnh bìa 16:10.`
          : "Toàn bộ sản phẩm đang hoạt động đã có ảnh minh họa sắc nét trên store-media.",
      done: overview ? overview.products_missing_image === 0 : false,
      actionLabel: "Chỉnh sửa sản phẩm",
      onClick: () => onJump("catalog"),
      warn: false,
    },
    {
      id: "vault",
      title: "Nạp kho key mã hóa AES-256-GCM",
      desc:
        overview
          ? `Hiện có ${overview.available_keys} key sẵn sàng giao tự động (${overview.low_stock_variants} SKU dưới ngưỡng 5).`
          : "Nhập key theo từng dòng để hệ thống tự động mã hóa và giao ngay sau thanh toán.",
      done: overview ? overview.available_keys > 0 : false,
      actionLabel: "Mở Kho Key",
      onClick: () => onJump("vault"),
      warn: false,
    },
    {
      id: "sepay",
      title: "Tự động xác nhận chuyển khoản (SePay Webhook)",
      desc: overview?.sepay_configured
        ? "Đã phát hiện SEPAY_WEBHOOK_KEY — webhook tự động khớp lệnh sẵn sàng hoạt động."
        : "Chưa cấu hình SEPAY_WEBHOOK_KEY (vẫn duyệt tay 1 click ở tab Đơn hàng được ngay).",
      done: overview ? overview.sepay_configured : false,
      actionLabel: "Xem hướng dẫn SePay",
      onClick: () => onJump("payments"),
      warn: false,
    },
  ]

  const doneCount = checklist.filter((c) => c.done).length

  const guides = [
    {
      icon: <PackagePlus className="h-4 w-4 text-emerald-400" />,
      title: "1. Thêm & trang trí sản phẩm",
      steps: [
        "Vào tab Sản phẩm → bấm + Thêm sản phẩm (hoặc bấm Sửa ở sản phẩm có sẵn).",
        "Kéo thả ảnh bìa tỉ lệ 16:10 (JPEG/PNG/WEBP ≤ 5MB) — ảnh tự upload lên Supabase Storage bucket store-media.",
        "Điền Gallery ảnh phụ, Tính năng nổi bật, Hướng dẫn kích hoạt và Hỏi đáp (FAQs) để trang /p/:slug đầy đủ thuyết phục.",
        "Cập nhật Biến thể: nhập Giá bán, Giá gốc (để tự tính % giảm) và Giá vốn (để tự tính lãi gộp).",
      ],
      cta: "Đi tới Sản phẩm",
      tab: "catalog" as const,
    },
    {
      icon: <KeyRound className="h-4 w-4 text-sky-400" />,
      title: "2. Nhập kho key giao tự động",
      steps: [
        "Áp dụng cho sản phẩm loại License Key vĩnh viễn / tài khoản giao sẵn.",
        "Vào tab Kho Key → chọn SKU → dán mỗi dòng 1 key hoặc định dạng user|pass|2fa.",
        "Key được mã hóa AES-256-GCM trước khi lưu DB; tích chọn đăng Telegram nếu muốn báo restock lên Group Announcement.",
      ],
      cta: "Đi tới Kho Key",
      tab: "vault" as const,
    },
    {
      icon: <ShoppingCart className="h-4 w-4 text-amber-400" />,
      title: "3. Xử lý đơn & đổi key bảo hành",
      steps: [
        "Khi khách đặt đơn mới, bot @FlowupAI_bot bắn tin về nhóm Tu Quet - Notification.",
        "Nếu chưa gắn SePay webhook: kiểm tra app ngân hàng thấy đúng nội dung TQXXXXXX → vào Đơn hàng bấm Xác nhận đã nhận tiền.",
        "Nếu khách báo key lỗi: bấm Đổi key bảo hành ngay dưới dòng key đã giao, hệ thống tự đánh dấu key hỏng và gửi key mới qua email.",
      ],
      cta: "Đi tới Đơn hàng",
      tab: "orders" as const,
    },
    {
      icon: <CalendarClock className="h-4 w-4 text-emerald-400" />,
      title: "4. Kích hoạt & gia hạn thuê bao tháng",
      steps: [
        "Các gói AI / Workspace theo tháng sau khi thanh toán sẽ xuất hiện ở tab Gia hạn (trạng thái Chờ kích hoạt).",
        "Nâng cấp xong cho email của khách (ghi rõ trong cột TK nhận) → bấm Kích hoạt ngay, nhập ghi chú nguồn cấp / slot.",
        "Hệ thống tự cộng số tháng, đặt ngày hết hạn và gửi email xác nhận cho khách.",
      ],
      cta: "Đi tới Gia hạn",
      tab: "subs" as const,
    },
  ]

  return (
    <div className="space-y-6">
      {/* Checklist header */}
      <div className="surface-card rounded-2xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-zinc-50">
              Checklist vận hành Operon Store
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Hoàn thành các bước dưới đây để sẵn sàng nhận đơn thật tại{" "}
              <span className="mono text-zinc-200">store.tuquet.com</span>.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="mono text-xs font-semibold text-emerald-400">
              {doneCount}/{checklist.length} hoàn tất
            </span>
            <div className="h-2 w-28 overflow-hidden rounded-full bg-white/[0.08]">
              <div
                className="h-full rounded-full bg-emerald-500 transition-all"
                style={{ width: `${Math.round((doneCount / checklist.length) * 100)}%` }}
              />
            </div>
          </div>
        </div>

        <div className="mt-5 divide-y divide-white/[0.06] rounded-xl border border-white/[0.08] bg-[#0D0D10]">
          {checklist.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <div className="mt-0.5 shrink-0">
                  {item.done ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : (
                    <AlertTriangle
                      className={`h-4 w-4 ${item.warn ? "text-amber-400" : "text-zinc-500"}`}
                    />
                  )}
                </div>
                <div>
                  <div
                    className={`text-sm font-medium ${
                      item.done ? "text-zinc-300" : "text-zinc-100"
                    }`}
                  >
                    {item.title}
                  </div>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{item.desc}</p>
                </div>
              </div>
              <button
                onClick={item.onClick}
                className="btn-secondary shrink-0 self-start !px-3 !py-1.5 !text-xs sm:self-center"
              >
                {item.actionLabel}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Quick integration snapshot */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="surface-card flex items-center gap-3 rounded-xl p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03]">
            <ImageIcon className="h-4 w-4 text-emerald-400" />
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-200">Media Storage</div>
            <div className="text-[11px] text-zinc-400">
              Bucket public <code className="mono text-zinc-300">store-media</code> (5MB/ảnh)
            </div>
          </div>
        </div>
        <div className="surface-card flex items-center gap-3 rounded-xl p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03]">
            <Landmark className="h-4 w-4 text-sky-400" />
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-200">Cổng thanh toán</div>
            <div className="text-[11px] text-zinc-400">Ví Xu · VietQR · MoMo</div>
          </div>
        </div>
        <div className="surface-card flex items-center gap-3 rounded-xl p-4">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03]">
            <Webhook className="h-4 w-4 text-amber-400" />
          </div>
          <div>
            <div className="text-xs font-medium text-zinc-200">Đối soát tự động</div>
            <div className="text-[11px] text-zinc-400">
              {overview?.sepay_configured ? "SePay đã kết nối" : "Sẵn sàng gắn SePay"}
            </div>
          </div>
        </div>
      </div>

      {/* Operator Manual */}
      <div>
        <h3 className="mb-3 text-sm font-semibold text-zinc-200">Sổ tay hướng dẫn sử dụng nhanh</h3>
        <div className="grid gap-4 md:grid-cols-2">
          {guides.map((g) => (
            <div key={g.title} className="surface-card flex flex-col justify-between rounded-2xl p-5">
              <div>
                <div className="flex items-center gap-2.5 text-sm font-semibold text-zinc-100">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03]">
                    {g.icon}
                  </span>
                  {g.title}
                </div>
                <ul className="mt-3.5 space-y-2 text-xs leading-relaxed text-zinc-400">
                  {g.steps.map((step, i) => (
                    <li key={i} className="flex gap-2">
                      <span className="mono mt-0.5 text-[10px] text-zinc-500">0{i + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                onClick={() => onJump(g.tab)}
                className="mt-4 inline-flex items-center gap-1.5 self-start text-xs font-medium text-emerald-400 transition-colors hover:text-emerald-300"
              >
                {g.cta}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
