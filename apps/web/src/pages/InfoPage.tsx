import { ArrowLeft, BookOpen, FileText, ShieldCheck, ArrowRight } from "lucide-react"

export type InfoPageKind = "warranty" | "terms" | "guide"

interface InfoPageProps {
  kind: InfoPageKind
  navigate: (path: string) => void
}

const TABS: Array<{ id: InfoPageKind; path: string; label: string; icon: React.ReactNode }> = [
  { id: "warranty", path: "/warranty", label: "Chính sách bảo hành", icon: <ShieldCheck className="h-4 w-4" /> },
  { id: "guide", path: "/guide", label: "Hướng dẫn mua & kích hoạt", icon: <BookOpen className="h-4 w-4" /> },
  { id: "terms", path: "/terms", label: "Điều khoản dịch vụ", icon: <FileText className="h-4 w-4" /> },
]

export function InfoPage({ kind, navigate }: InfoPageProps) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 pb-20">
      <button
        onClick={() => navigate("/")}
        className="inline-flex items-center gap-1.5 text-sm text-zinc-400 transition-colors hover:text-zinc-100"
      >
        <ArrowLeft className="h-4 w-4" />
        Quay lại cửa hàng
      </button>

      <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => {
          const active = t.id === kind
          return (
            <button
              key={t.id}
              onClick={() => navigate(t.path)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? "bg-zinc-50 text-zinc-950"
                  : "border border-white/[0.08] bg-white/[0.02] text-zinc-400 hover:border-white/20 hover:text-zinc-100"
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          )
        })}
      </div>

      {kind === "warranty" && (
        <article className="surface-card space-y-6 rounded-2xl p-6 sm:p-8">
          <header>
            <div className="mono text-[11px] uppercase tracking-wider text-zinc-400">
              Operon Store · Warranty Policy
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
              Chính sách bảo hành &amp; đổi trả
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Cam kết bảo vệ quyền lợi người mua minh bạch cho cả hai dòng sản phẩm: License Key vĩnh viễn và gói thuê bao AI / Cloud theo tháng.
            </p>
          </header>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-5">
              <h2 className="text-sm font-semibold text-zinc-100">1. License Key vĩnh viễn</h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
                <li>• Bảo hành 1 đổi 1 nếu key báo lỗi khi kích hoạt lần đầu đúng hướng dẫn.</li>
                <li>• Key bảo hành mới được xuất trực tiếp từ kho mã hóa AES-256-GCM và gửi lại qua email đơn hàng.</li>
                <li>• Vui lòng lưu lại Mã đơn hàng và Claim Token (hoặc đăng nhập Operon ID) để đối chiếu nhanh.</li>
              </ul>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-5">
              <h2 className="text-sm font-semibold text-zinc-100">2. Gói thuê bao theo tháng</h2>
              <ul className="mt-3 space-y-2 text-xs leading-relaxed text-zinc-400">
                <li>• Bảo hành xuyên suốt đúng thời hạn gói đã đặt (1, 3, 6 hoặc 12 tháng).</li>
                <li>• Trường hợp gián đoạn do lỗi nhà cung cấp: hỗ trợ cấp lại slot/kích hoạt lại hoặc hoàn phần thời gian chưa sử dụng.</li>
                <li>• Hỗ trợ gia hạn cộng dồn giữ nguyên lịch sử dữ liệu trước ngày hết hạn.</li>
              </ul>
            </div>
          </div>

          <section className="space-y-2.5 border-t border-white/[0.08] pt-6">
            <h2 className="text-sm font-semibold text-zinc-100">3. Các trường hợp từ chối bảo hành</h2>
            <ul className="space-y-1.5 text-xs leading-relaxed text-zinc-400">
              <li>• Tự ý thay đổi thông tin bảo mật/email quản trị trái với hướng dẫn của gói dùng chung.</li>
              <li>• Chia sẻ key kích hoạt vượt quá số lượng thiết bị quy định của biến thể đã mua.</li>
              <li>• Vi phạm điều khoản sử dụng của nền tảng gốc dẫn tới khóa tài khoản.</li>
            </ul>
          </section>

          <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4 text-xs">
            <span className="text-zinc-400">
              Cần kiểm tra đơn hàng hoặc yêu cầu đổi key bảo hành?
            </span>
            <button onClick={() => navigate("/lookup")} className="btn-secondary !px-3.5 !py-1.5 !text-xs">
              Tra cứu đơn ngay <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </section>
        </article>
      )}

      {kind === "guide" && (
        <article className="surface-card space-y-6 rounded-2xl p-6 sm:p-8">
          <header>
            <div className="mono text-[11px] uppercase tracking-wider text-zinc-400">
              Operon Store · Buying Guide
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
              Hướng dẫn mua hàng &amp; nhận key
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-zinc-400">
              Không bắt buộc đăng ký tài khoản khi mua lẻ. Toàn bộ quy trình gói gọn trong 4 bước rõ ràng.
            </p>
          </header>

          <ol className="space-y-3">
            {[
              {
                n: "01",
                title: "Chọn sản phẩm và gói phù hợp",
                desc: "Mở trang chi tiết từng sản phẩm (/p/:slug) để đọc tính năng, điều kiện bảo hành và chọn thời hạn (1–12 tháng) hoặc số lượng thiết bị (1 PC / 5 PC). Bạn không cần nhập email ở bước này.",
              },
              {
                n: "02",
                title: "Điền email nhận đơn tại trang Thanh toán",
                desc: "Nhập email để nhận hóa đơn, key hoặc xác nhận kích hoạt. Với gói thuê bao theo tháng, mặc định hệ thống dùng chung email nhận đơn để nâng cấp (chỉ bỏ chọn nếu bạn mua hộ).",
              },
              {
                n: "03",
                title: "Hoàn tất thanh toán",
                desc: "Chọn Ví Xu Nội Bộ (tức thì khi đăng nhập), Chuyển khoản VietQR 24/7 hoặc Ví MoMo. Đơn được giữ chỗ và giữ key kho trong 15 phút.",
              },
              {
                n: "04",
                title: "Nhận hàng & theo dõi gia hạn",
                desc: "Key giao sẵn hiển thị ngay trên màn hình sau khi xác nhận và gửi qua email. Gói thuê bao theo tháng được kích hoạt và quản lý ngày hết hạn tại trang /account hoặc tra cứu lại tại /lookup bằng Claim Token.",
              },
            ].map((s) => (
              <li key={s.n} className="flex gap-4 rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4">
                <span className="mono mt-0.5 text-xs font-semibold text-zinc-500">{s.n}</span>
                <div>
                  <h2 className="text-sm font-semibold text-zinc-100">{s.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400">{s.desc}</p>
                </div>
              </li>
            ))}
          </ol>

          <div className="flex flex-wrap gap-2.5 pt-2">
            <button onClick={() => navigate("/")} className="btn-primary !px-4 !py-2 !text-xs">
              Xem danh mục sản phẩm
            </button>
            <button onClick={() => navigate("/lookup")} className="btn-secondary !px-4 !py-2 !text-xs">
              Tra cứu đơn đã đặt
            </button>
          </div>
        </article>
      )}

      {kind === "terms" && (
        <article className="surface-card space-y-5 rounded-2xl p-6 sm:p-8">
          <header>
            <div className="mono text-[11px] uppercase tracking-wider text-zinc-400">
              Operon Store · Terms of Service
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-zinc-50">
              Điều khoản sử dụng
            </h1>
            <p className="mt-2 text-xs text-zinc-500">Cập nhật lần cuối: 22/12/2026</p>
          </header>

          <div className="space-y-4 text-xs leading-relaxed text-zinc-400">
            <section className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4">
              <h2 className="text-sm font-semibold text-zinc-100">1. Phạm vi dịch vụ</h2>
              <p className="mt-1.5">
                Operon Store (<span className="mono text-zinc-200">store.tuquet.com</span>) phân phối sản phẩm số, gói cước AI/Cloud và bản quyền phần mềm trong hệ sinh thái Operon. Thông tin chi tiết từng sản phẩm, thời hạn và lưu ý kỹ thuật được công bố trực tiếp tại trang chi tiết sản phẩm.
              </p>
            </section>
            <section className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4">
              <h2 className="text-sm font-semibold text-zinc-100">2. Thanh toán &amp; Đơn vị quy đổi</h2>
              <p className="mt-1.5">
                Đơn vị nội bộ <strong className="text-zinc-200">Xu</strong> được quy đổi minh bạch <strong className="text-zinc-200">1 Xu = 1.000đ</strong>. Đơn hàng ở trạng thái chờ thanh toán được giữ chỗ trong 15 phút; sau thời hạn này hệ thống có thể tự giải phóng key giữ kho.
              </p>
            </section>
            <section className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4">
              <h2 className="text-sm font-semibold text-zinc-100">3. Bảo mật dữ liệu khách hàng</h2>
              <p className="mt-1.5">
                Toàn bộ key và tài khoản trong kho được mã hóa bằng chuẩn <span className="mono text-zinc-200">AES-256-GCM</span> trước khi lưu trữ. Email khách hàng chỉ được sử dụng để giao hàng, thông báo bảo hành và nhắc lịch gia hạn.
              </p>
            </section>
            <section className="rounded-xl border border-white/[0.08] bg-[#0D0D10] p-4">
              <h2 className="text-sm font-semibold text-zinc-100">4. Trách nhiệm sử dụng</h2>
              <p className="mt-1.5">
                Người mua cam kết sử dụng sản phẩm số đúng mục đích hợp pháp và tuân thủ chính sách của nền tảng gốc. Mọi hành vi lạm dụng, gian lận thanh toán hoặc spam hệ thống sẽ dẫn tới khóa quyền truy cập tài khoản.
              </p>
            </section>
          </div>
        </article>
      )}
    </div>
  )
}
