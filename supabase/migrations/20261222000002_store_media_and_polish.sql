-- ============================================================================
-- operon-store v2 migration: public media bucket + accented Vietnamese copy
-- + active gateways (internal_wallet, bank_vietqr, momo_ewallet)
-- + rich product metadata (highlights, activation_guide, faqs)
-- ============================================================================

-- 1. Public Supabase Storage bucket for product covers & galleries (<= 5MB)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'store-media',
    'store-media',
    TRUE,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO UPDATE SET
    public = TRUE,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- Allow public read on store-media bucket
DO $$ BEGIN
    CREATE POLICY "store_media_public_read"
    ON storage.objects FOR SELECT
    TO anon, authenticated
    USING (bucket_id = 'store-media');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 2. Normalize payment gateways: accented Vietnamese + keep Wallet, VietQR, MoMo active
UPDATE billing.payment_gateways
SET name = 'Ví Xu Nội Bộ (Thanh toán tức thì)', sort_order = 1, is_active = TRUE
WHERE id = 'internal_wallet';

UPDATE billing.payment_gateways
SET name = 'Chuyển khoản VietQR 24/7 (Napas247)', sort_order = 2, is_active = TRUE
WHERE id = 'bank_vietqr';

UPDATE billing.payment_gateways
SET name = 'Ví Điện Tử MoMo (QR / Chuyển khoản)', sort_order = 3, is_active = TRUE
WHERE id = 'momo_ewallet';

UPDATE billing.payment_gateways
SET name = 'Thẻ Quốc Tế Stripe (Chưa cấu hình)', sort_order = 4, is_active = FALSE
WHERE id = 'stripe_card';

UPDATE billing.payment_gateways
SET name = 'USDT (TRC20 / BEP20)', sort_order = 5, is_active = FALSE
WHERE id = 'crypto_usdt';

-- 3. Normalize accented Vietnamese for existing categories
UPDATE commerce.categories SET name = 'Gói cước AI & Cloud', description = 'Thuê bao nâng cấp theo tháng (1T / 3T / 6T / 12T) kèm theo dõi hạn dùng tự động' WHERE slug = 'ai-subscriptions';
UPDATE commerce.categories SET name = 'License Vĩnh viễn', description = 'Bản quyền phần mềm mua đứt 1 lần, giao key tự động từ kho mã hóa' WHERE slug = 'perpetual-licenses';
UPDATE commerce.categories SET name = 'Tài khoản & License Key', description = 'Tài khoản số, phôi MMO (uid|pass|2fa) và mã kích hoạt giao tức thì' WHERE slug = 'accounts-keys';
UPDATE commerce.categories SET name = 'Tài nguyên Operon', description = 'Proxy dân cư, kịch bản tự động và gói mở rộng hệ sinh thái Operon' WHERE slug = 'resources';
UPDATE commerce.categories SET name = 'Tệp số & Công cụ', description = 'Bộ cài đặt, dữ liệu mẫu và tài liệu kỹ thuật tải xuống ngay' WHERE slug = 'digital-files';
UPDATE commerce.categories SET name = 'Nạp Xu Trả Trước', description = 'Nạp Xu tích lũy vào ví Tenant kèm ưu đãi thưởng Xu' WHERE slug = 'wallet-topup';

-- 4. Rich merchandising content (highlights, activation_guide, faqs) + accented copy
UPDATE commerce.products
SET
    name = 'Google Workspace Business + Gemini AI',
    short_description = 'Email tên miền riêng kèm Gemini tích hợp Docs, Sheets, Meet. Gia hạn linh hoạt theo tháng.',
    fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
        'delivery_mode', 'subscription_months',
        'requires_input', true,
        'input_label', 'Email hoặc tên miền Workspace cần nâng cấp',
        'input_placeholder', 'vd: admin@congty.com',
        'warranty_note', 'Bảo hành & hỗ trợ kỹ thuật trọn thời hạn gói',
        'badge', 'Phổ biến nhất',
        'highlights', jsonb_build_array(
            'Email doanh nghiệp theo tên miền riêng + Google Drive dung lượng lớn',
            'Tích hợp Gemini AI trực tiếp trong Gmail, Docs, Sheets, Slides và Meet',
            'Quản lý tập trung nhiều nhân sự, phân quyền bảo mật 2 lớp',
            'Cộng dồn thời hạn tự động khi gia hạn trên gói đang dùng',
            'Nhắc gia hạn trước 7 / 3 / 1 ngày, không lo gián đoạn công việc'
        ),
        'activation_guide', jsonb_build_array(
            'Chọn gói thời hạn phù hợp (1, 3 hoặc 12 tháng) và bấm Mua ngay.',
            'Hoàn tất thanh toán qua VietQR, Ví Xu hoặc MoMo tại trang Checkout.',
            'Kỹ thuật nhận cảnh báo Telegram tức thì, kích hoạt và gửi email xác nhận kèm ngày hết hạn.'
        ),
        'faqs', jsonb_build_array(
            jsonb_build_object('q', 'Có giữ nguyên dữ liệu cũ khi gia hạn không?', 'a', 'Có. Hệ thống cộng dồn số tháng trực tiếp trên tài khoản/domain hiện tại, không mất dữ liệu.'),
            jsonb_build_object('q', 'Thời gian kích hoạt mất bao lâu?', 'a', 'Thông thường từ 5 đến 30 phút trong giờ làm việc sau khi thanh toán khớp.')
        )
    )
WHERE slug = 'google-workspace-gemini';

UPDATE commerce.products
SET
    name = 'Gói AI Pro Workspace',
    short_description = 'Truy cập mô hình AI cao cấp phục vụ viết lách, nghiên cứu và lập trình. Gia hạn 1 chạm.',
    fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
        'delivery_mode', 'subscription_months',
        'requires_input', true,
        'input_label', 'Email tài khoản nhận gói AI',
        'input_placeholder', 'vd: ban@gmail.com',
        'warranty_note', 'Đảm bảo đủ số ngày sử dụng đã đăng ký',
        'badge', 'Gia hạn nhanh',
        'highlights', jsonb_build_array(
            'Giới hạn sử dụng cao cho các mô hình suy luận & sáng tạo mới nhất',
            'Tối ưu cho coding, phân tích tài liệu dài, viết nội dung và nghiên cứu',
            'Theo dõi ngày hết hạn rõ ràng trong mục Tài khoản Operon',
            'Thanh toán VietQR 0đ phí giao dịch, hỗ trợ gia hạn cộng dồn'
        ),
        'activation_guide', jsonb_build_array(
            'Chọn chu kỳ 1 / 3 / 6 tháng và thêm vào giỏ hàng.',
            'Nhập email nhận đơn ở trang Checkout (dùng chung email kích hoạt nếu tiện).',
            'Sau khi xác nhận thanh toán, gói chuyển sang Đang hoạt động và gửi mail thông báo.'
        ),
        'faqs', jsonb_build_array(
            jsonb_build_object('q', 'Nếu gói sắp hết hạn thì gia hạn thế nào?', 'a', 'Vào mục Tài khoản → Gói thuê bao → bấm nút Gia hạn thêm ngay cạnh gói của bạn.')
        )
    )
WHERE slug = 'ai-pro-workspace-seat';

UPDATE commerce.products
SET
    name = 'Microsoft 365 + Copilot Business',
    short_description = 'Bộ ứng dụng Office cloud kèm Copilot AI cho Word, Excel, PowerPoint, Outlook.',
    fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
        'delivery_mode', 'subscription_months',
        'requires_input', true,
        'input_label', 'Email / Tenant Microsoft 365',
        'input_placeholder', 'vd: user@congty.onmicrosoft.com',
        'warranty_note', 'Hỗ trợ đổi lỗi kích hoạt trong suốt thời hạn',
        'badge', 'Đội nhóm / B2B',
        'highlights', jsonb_build_array(
            'Bộ Word, Excel, PowerPoint, Outlook bản desktop & web luôn mới nhất',
            'Copilot AI tóm tắt email, tạo slide, viết hàm Excel tự động',
            '1 TB OneDrive cloud bảo mật cao cho mỗi người dùng',
            'Phù hợp văn phòng, agency và doanh nghiệp vừa và nhỏ'
        ),
        'activation_guide', jsonb_build_array(
            'Chọn gói 1 tháng hoặc 12 tháng tiết kiệm rồi bấm Mua ngay.',
            'Thanh toán qua VietQR, Ví Xu hoặc MoMo tại bước Checkout.',
            'Nhận thông báo kích hoạt qua email và quản lý thời hạn trực tiếp trên hệ thống.'
        ),
        'faqs', jsonb_build_array(
            jsonb_build_object('q', 'Mua nhiều seat cho công ty có được giảm giá không?', 'a', 'Có. Bạn có thể tăng số lượng hoặc liên hệ Telegram hỗ trợ để nhận báo giá theo số lượng.')
        )
    )
WHERE slug = 'microsoft-365-copilot';

UPDATE commerce.products
SET
    name = 'Office LTSC Professional Plus 2024',
    short_description = 'Bản quyền Office mua đứt vĩnh viễn cho Windows. Nhận key tự động 24/7 ngay sau thanh toán.',
    fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
        'delivery_mode', 'license_key',
        'is_perpetual', true,
        'warranty_days', 365,
        'warranty_note', 'Bảo hành kích hoạt 1 đổi 1 trong 12 tháng',
        'badge', 'Giao tự động',
        'highlights', jsonb_build_array(
            'Mua 1 lần dùng vĩnh viễn, không tốn phí thuê bao hàng tháng',
            'Đầy đủ Word, Excel, PowerPoint, Outlook, Access, OneNote',
            'Key lưu trữ mã hóa AES-256-GCM trong kho, cấp phát nguyên tử không trùng lặp',
            'Nhận key tức thì ngay sau khi thanh toán khớp và xem lại bất cứ lúc nào'
        ),
        'activation_guide', jsonb_build_array(
            'Chọn phiên bản 1 PC hoặc Combo 5 PC và bấm Mua ngay.',
            'Thanh toán qua VietQR hoặc Ví Xu (Ví Xu nhận key sau 1 giây).',
            'Copy key trong màn hình hoàn tất đơn hoặc mục Tài khoản → Đơn hàng để kích hoạt.'
        ),
        'faqs', jsonb_build_array(
            jsonb_build_object('q', 'Key có dùng lại được sau khi cài lại Win không?', 'a', 'Hỗ trợ kích hoạt theo chính sách từng lô sản phẩm; bạn có thể tra cứu lại key đã mua trong lịch sử đơn hàng.')
        )
    )
WHERE slug = 'office-ltsc-2024';

UPDATE commerce.products
SET
    name = 'Windows 11 Pro Retail Key',
    short_description = 'License kích hoạt Windows 11 Pro vĩnh viễn, nhận mã tự động tức thì 24/7.',
    fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
        'delivery_mode', 'license_key',
        'is_perpetual', true,
        'warranty_days', 365,
        'warranty_note', 'Bảo hành 1 đổi 1 nếu key lỗi khi kích hoạt lần đầu',
        'badge', 'Bán chạy',
        'highlights', jsonb_build_array(
            'Kích hoạt bản quyền Windows 11 Pro chính thức trực tuyến',
            'Mở khóa đầy đủ BitLocker, Remote Desktop, Hyper-V, Group Policy',
            'Giao key tự động 24/7 qua màn hình đơn hàng và email',
            'Cập nhật bảo mật Windows Update đầy đủ'
        ),
        'activation_guide', jsonb_build_array(
            'Thêm vào giỏ hoặc bấm Mua ngay.',
            'Hoàn tất thanh toán để hệ thống tự động rút key từ kho mã hóa.',
            'Vào Settings → System → Activation → Change product key và dán mã đã nhận.'
        ),
        'faqs', jsonb_build_array(
            jsonb_build_object('q', 'Có nâng cấp thẳng từ Windows 11 Home lên Pro được không?', 'a', 'Được, chỉ cần nhập key Pro trong mục Activation hoặc ngắt mạng nhập key nâng cấp mặc định rồi kích hoạt online.')
        )
    )
WHERE slug = 'windows-11-pro-retail';

UPDATE commerce.products
SET
    name = 'Tài khoản Via Xác Minh 2FA (Giao Tức Thì)',
    short_description = 'Phôi tài khoản định dạng uid|pass|2fa|email, kiểm tra kỹ và bảo hành 24h.',
    fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
        'delivery_mode', 'license_key',
        'format', 'uid|pass|2fa|email',
        'warranty_hours', 24,
        'warranty_note', 'Bảo hành đăng nhập lần đầu trong 24 giờ',
        'badge', 'Giao tức thì',
        'highlights', jsonb_build_array(
            'Xuất kho tự động theo định dạng chuẩn uid|pass|2fa|email',
            'Mỗi tài khoản xuất ra duy nhất 1 lần, bảo vệ bằng khóa giao dịch DB',
            'Hỗ trợ đổi mới nhanh qua Telegram nếu lỗi đăng nhập lần đầu'
        ),
        'activation_guide', jsonb_build_array(
            'Chọn số lượng cần mua và bấm Mua ngay.',
            'Thanh toán bằng VietQR, MoMo hoặc Ví Xu.',
            'Nhận danh sách tài khoản trong mục Tra cứu đơn hoặc Tài khoản Operon.'
        ),
        'faqs', jsonb_build_array(
            jsonb_build_object('q', 'Định dạng trả về như thế nào?', 'a', 'Mỗi dòng 1 tài khoản theo cấu trúc uid|pass|2fa|email để dễ copy hoặc import vào tool.')
        )
    )
WHERE slug = 'via-account-2fa-verified';

UPDATE commerce.products
SET
    name = 'Bộ Dữ Liệu Canvas & WebGL Fingerprint',
    short_description = 'Tệp ZIP chứa 500 mẫu thông số phần cứng thực tế tối ưu cho trình duyệt antidetect.',
    fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
        'delivery_mode', 'digital_file',
        'delivery', 'signed_download',
        'warranty_note', 'Hỗ trợ tải lại tối đa 5 lần trong 7 ngày',
        'badge', 'Tệp tải về',
        'highlights', jsonb_build_array(
            '500 hồ sơ thông số GPU / Canvas / WebGL thu thập thực tế',
            'Đóng gói chuẩn JSON trong tệp ZIP dễ nhập vào hệ sinh thái Operon',
            'Link tải ký bảo mật (signed URL), giới hạn lượt tải an toàn'
        ),
        'activation_guide', jsonb_build_array(
            'Bấm Mua ngay và hoàn tất thanh toán.',
            'Nhận quyền tải tệp trong màn hình hoàn tất đơn hoặc mục Tài khoản.',
            'Giải nén và import trực tiếp vào workspace Operon.'
        ),
        'faqs', jsonb_build_array(
            jsonb_build_object('q', 'Link tải có hạn sử dụng không?', 'a', 'Link tải có hiệu lực 168 giờ (7 ngày) và tối đa 5 lượt tải kể từ khi hoàn tất đơn.')
        )
    )
WHERE slug = 'stealth-fingerprints-pack';

UPDATE commerce.product_variants SET name = 'Gói Tiêu Chuẩn (1 Tài khoản)' WHERE sku = 'VIA-2FA-STD';
UPDATE commerce.product_variants SET name = 'Bản Đầy Đủ 500 Profiles (.zip)' WHERE sku = 'FP-PACK-500-ZIP';
UPDATE commerce.product_variants SET name = 'Proxy VN ISP Tĩnh (30 Ngày)' WHERE sku = 'PROXY-VN-ISP-30D';
UPDATE commerce.product_variants SET name = 'Gói 500 Xu (+50 Xu Thưởng = 550 Xu)' WHERE sku = 'XU-PACK-500-BONUS50';
