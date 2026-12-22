# Operon Store

Cửa hàng sản phẩm số của hệ sinh thái **Operon** — live tại **[https://store.tuquet.com](https://store.tuquet.com)**.

## Kiến trúc hiện tại (100% Free Stack)

| Lớp | Công nghệ | Triển khai |
| :--- | :--- | :--- |
| **Storefront & Admin UI** (`apps/web`) | Vite 6 + React 19 + TypeScript + Tailwind CSS | Cloudflare Pages (`operon-store.pages.dev` → `store.tuquet.com`) |
| **Serverless Store API** (`supabase/functions/store-api`) | Supabase Edge Function (Deno + `postgres` + Web Crypto AES-256-GCM) | Supabase Cloud (`dswhacsoaxgpfnkaxnhz`) |
| **Database & Billing** (`supabase/migrations/`) | PostgreSQL trên Supabase (`commerce.*`, `billing.*`, `public.*`) | Supabase Cloud |
| **Thông báo & Email** | Telegram Bot (`@FlowupAI_bot`, 2 group: Notification & Announcement) + Resend (`tuquet.com`) | Edge Function Secrets |
| **MedusaJS v2 Starter** (`apps/backend`, `apps/storefront`) | Giữ nguyên starter Medusa v2.25.1 + Next.js 16.5.1 | Sẵn sàng triển khai khi gắn host Node.js (Cloud Run / VPS / Railway) |

## Tính năng chính trên `store.tuquet.com`

- **Storefront (`/`):** Lọc danh mục (`Gói cước AI & Cloud`, `License Vĩnh viễn`, ...), tìm kiếm, modal chọn biến thể (`1T / 3T / 6T / 12T` hoặc `1 PC / 5 PC`), ô nhập email/domain cần nâng cấp, giỏ hàng slide-over.
- **Checkout (`/checkout`):** Hỗ trợ **Guest Checkout** (trả `claim_token`) & **Supabase Auth** (Ví Xu nội bộ `internal_wallet`), sinh ảnh **VietQR động** kèm mã chuyển khoản `TQ...` và tự động polling trạng thái đơn.
- **Tra cứu đơn (`/lookup`):** Tra cứu bằng `order_code` + `claim_token` cho khách không đăng nhập.
- **Tài khoản (`/account`):** Đăng nhập Operon ID (Supabase Auth), xem Ví Xu, quản lý gói đang thuê bao (nút gia hạn 1 chạm), xem & copy key đã mua.
- **Quản trị (`/admin` — yêu cầu `platform_role = superadmin`):**
  - KPI tổng quan (doanh thu, lãi gộp ước tính, đơn chờ duyệt, gói chờ kích hoạt, trạng thái tích hợp).
  - Duyệt thanh toán thủ công (`billing.settle_payment_intent` → tự động xuất key / tạo gói thuê bao → gửi email Resend & Telegram Notification).
  - Quản lý gia hạn gói (`pending_provision` → `active`, cộng tháng, gửi email xác nhận).
  - Kho Key mã hóa **AES-256-GCM** (import hàng loạt theo dòng + tùy chọn đăng thông báo Restock).
  - Danh sách sản phẩm & biến thể kèm giá vốn / giá bán / lãi ước tính.
  - Gửi thông báo vào kênh `Tu Quet - Announcement`.

## Phát triển local (`apps/web`)

```bash
cd apps/web
cp .env.example .env.local
# Điền VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_STORE_API_URL
npm install
npm run dev
```

## Deploy Supabase Edge Function

```bash
npx supabase functions deploy store-api --remote=dswhacsoaxgpfnkaxnhz --no-verify-jwt --yes
```

## Deploy Cloudflare Pages

```bash
npm --prefix apps/web run build
npx wrangler pages deploy apps/web/dist --project-name operon-store --branch main
```
