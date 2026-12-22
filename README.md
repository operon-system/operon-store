# Operon Store

Cửa hàng sản phẩm số của hệ sinh thái **Operon** — live tại **[https://store.tuquet.com](https://store.tuquet.com)**.

## Kiến trúc hiện tại (100% Free Stack)

| Lớp | Công nghệ | Triển khai |
| :--- | :--- | :--- |
| **Storefront & Merchant Studio** (`apps/web`) | Vite 6 + React 19 + TypeScript + Tailwind CSS (Dark Tech / shadcn) | Cloudflare Pages (`operon-store.pages.dev` → `store.tuquet.com`) |
| **Serverless Store API** (`supabase/functions/store-api`) | Supabase Edge Function (Deno + `postgres` + Web Crypto AES-256-GCM) | Supabase Cloud (`dswhacsoaxgpfnkaxnhz`) |
| **Database, Billing & Media** (`supabase/migrations/`) | PostgreSQL (`commerce.*`, `billing.*`, `public.*`) + Storage bucket `store-media` | Supabase Cloud |
| **Thông báo & Email** | Telegram Bot (`@FlowupAI_bot`, 2 group: Notification & Announcement) + Resend (`tuquet.com`) | Edge Function Secrets |
| **MedusaJS v2 Starter** (`apps/backend`, `apps/storefront`) | Giữ nguyên starter Medusa v2.25.1 + Next.js 16.5.1 | Sẵn sàng triển khai khi gắn host Node.js (Cloud Run / VPS / Railway) |

## Tính năng chính trên `store.tuquet.com` (v2)

- **Storefront (`/`):** Giao diện Dark Tech (`#09090B` / `#111114` / `#10B981`), Split Editorial Hero, bộ lọc danh mục & sắp xếp, thẻ sản phẩm 16:10 đồng bộ ảnh bìa từ `store-media`, responsive mobile với menu drawer.
- **Trang chi tiết sản phẩm (`/p/:slug`):** Trang riêng thay thế popup — gallery ảnh, chọn gói kỳ hạn/bản quyền tự động tính giá/tháng & % tiết kiệm, 3 tab (*Tính năng & Chi tiết*, *Cách nhận & Kích hoạt*, *Hỏi đáp*), sản phẩm liên quan. Không bắt khách nhập email trước khi thêm giỏ hàng.
- **Checkout (`/checkout`):** Guest Checkout (trả `claim_token`) & Operon ID (Supabase Auth), checkbox mặc định bật *"Dùng chung email nhận đơn để kích hoạt gói"*, 3 cổng thanh toán hoạt động (**Ví Xu Nội Bộ**, **VietQR 24/7**, **MoMo**), giữ chỗ đơn 15 phút & polling tự động.
- **Tra cứu đơn (`/lookup`):** Tra cứu bằng `order_code` + `claim_token` cho khách vãng lai.
- **Tài khoản (`/account`):** Đăng nhập Operon ID, xem Ví Xu, quản lý gói thuê bao (nút gia hạn 1 chạm), xem/copy key đã mua.
- **Merchant Studio (`/admin` — yêu cầu `platform_role = superadmin`):**
  - **Bắt đầu:** Checklist 5 bước vận hành live + sổ tay hướng dẫn từng bước.
  - **Tổng quan:** KPI doanh thu, lãi gộp ước tính, đơn chờ duyệt, gói chờ kích hoạt, trạng thái tích hợp.
  - **Đơn hàng:** Duyệt thanh toán thủ công (`billing.settle_payment_intent`), xem & **Đổi key bảo hành** trực tiếp.
  - **Gia hạn:** Kích hoạt / cộng tháng / ghi chú nội bộ và gửi email xác nhận cho khách.
  - **Kho Key:** Nhập key hàng loạt mã hóa **AES-256-GCM** + tùy chọn đăng restock lên Group Announcement.
  - **Sản phẩm:** Full Product Studio CMS (tạo/sửa/ẩn/xóa sản phẩm & biến thể, kéo thả upload ảnh lên `store-media`, gallery, highlights, hướng dẫn kích hoạt, FAQs, xem trước thẻ live, tính lãi gộp & biên %).
  - **Thanh toán:** Quản lý tài khoản ngân hàng VietQR (chọn BIN Napas + preview QR live + cảnh báo STK demo `0000123456789`), bật/tắt cổng, sửa số ví MoMo, hướng dẫn gắn SePay Webhook *(chỉ `admin`)*.
  - **Phân quyền:** Quản lý danh sách tài khoản, gán vai trò (`admin` / `merchant` / `reseller` / `customer`), cấu hình `%` chiết khấu đại lý, khóa/mở tài khoản *(chỉ `admin`)*.
  - **Thông báo TG:** Gửi bản tin vào kênh `Tu Quet - Announcement`.

## Phân quyền RBAC (`app_metadata.store_role`)

| Vai trò | Phạm vi |
| :--- | :--- |
| **`admin`** (`platform_role=superadmin`) | Toàn quyền Merchant Studio (bao gồm đổi STK VietQR, SePay, cổng thanh toán và phân quyền tài khoản) |
| **`merchant`** | Vận hành hàng ngày: sản phẩm, ảnh bìa, kho key, duyệt đơn, đổi key bảo hành, gia hạn, thông báo TG (chặn `403` ở Thanh toán & Phân quyền) |
| **`reseller`** | Xem sản phẩm nội bộ (`tenant_only`), hưởng chiết khấu đại lý `%` cấu hình server-side (chặn `403` ở `/admin`) |
| **`customer`** | Mua sắm công khai, quản lý Ví Xu, đơn hàng và gia hạn cá nhân (chặn `403` ở `/admin` & SP nội bộ) |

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
