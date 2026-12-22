-- =============================================================================
-- Polish 2 internal / wholesale (tenant_only) products with accented Vietnamese,
-- Dark Tech cover artwork on store-media, highlights, guide, and FAQs.
-- Idempotent UPDATE by slug.
-- =============================================================================

UPDATE commerce.products
SET
  name = 'Gói Nạp Xu Trả Trước (Tặng Xu Thưởng)',
  short_description = 'Nạp Xu vào Ví nội bộ qua VietQR hoặc MoMo để thanh toán tức thì không cần chờ quét mã mỗi đơn.',
  description = 'Gói nạp số dư Ví Xu Nội Bộ dành riêng cho đối tác, đại lý và workspace thuộc hệ sinh thái Operon. Quy đổi minh bạch 1 Xu = 1.000đ, tặng thêm Xu thưởng theo hạn mức nạp và thanh toán tức thì mọi đơn hàng trên store.tuquet.com.',
  thumbnail_url = 'https://dswhacsoaxgpfnkaxnhz.supabase.co/storage/v1/object/public/store-media/products/prepaid-xu-credit-bundle.jpg',
  fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
    'badge', 'Nội bộ / Đại lý',
    'warranty_note', 'Cộng trực tiếp vào ví Workspace ngay sau khi xác nhận thanh toán.',
    'highlights', jsonb_build_array(
      'Tặng thêm 10% Xu thưởng khi nạp gói 500 Xu (thực nhận 550 Xu)',
      'Thanh toán tức thì mọi gói AI và License Key không mất thời gian chuyển khoản từng đơn',
      'Số dư không hết hạn, dùng chung trong toàn bộ Workspace',
      'Theo dõi lịch sử biến động số dư minh bạch tại /account'
    ),
    'activation_guide', jsonb_build_array(
      'Chọn mệnh giá nạp Xu phù hợp và hoàn tất đặt đơn',
      'Chuyển khoản theo mã VietQR / MoMo hiển thị tại trang thanh toán',
      'Sau khi đối soát hoàn tất, số dư Xu tự động cộng vào Ví Workspace của bạn'
    ),
    'faqs', jsonb_build_array(
      jsonb_build_object('q', 'Xu nạp vào có thời hạn sử dụng không?', 'a', 'Không. Số dư Xu trong ví Workspace được bảo lưu vô thời hạn và có thể dùng bất cứ lúc nào.'),
      jsonb_build_object('q', 'Có thể quy đổi Xu ngược lại thành tiền mặt không?', 'a', 'Ví Xu nội bộ chỉ dùng để thanh toán dịch vụ và sản phẩm số trong hệ sinh thái Operon.')
    )
  ),
  updated_at = timezone('utc'::text, now())
WHERE slug = 'prepaid-xu-credit-bundle';

UPDATE commerce.products
SET
  name = 'Proxy Dân Cư Tĩnh (Cấp Thẳng Workspace)',
  short_description = 'Tự động cấp phát và gắn trực tiếp Proxy VN ISP tĩnh vào danh sách workers.proxies của Workspace.',
  description = 'Dịch vụ Proxy dân cư tĩnh IPv4 Việt Nam dành cho đại lý và hệ thống vận hành tự động hóa trên Operon Console. Độ trễ thấp, IP sạch riêng biệt theo từng slot và gia hạn liền mạch theo tháng.',
  thumbnail_url = 'https://dswhacsoaxgpfnkaxnhz.supabase.co/storage/v1/object/public/store-media/products/residential-proxy-pack.jpg',
  fulfillment_config = COALESCE(fulfillment_config, '{}'::jsonb) || jsonb_build_object(
    'badge', 'Dành cho Đại lý',
    'warranty_note', 'Hỗ trợ đổi IP nếu lỗi đường truyền trong suốt chu kỳ 30 ngày.',
    'highlights', jsonb_build_array(
      'IP dân cư tĩnh nhà mạng Việt Nam (ISP sạch, độ tin cậy cao)',
      'Gắn trực tiếp vào workers.proxies của Workspace sau khi kích hoạt',
      'Băng thông ổn định, độ trễ thấp phù hợp tác vụ tự động hóa 24/7',
      'Gia hạn 1 chạm giữ nguyên địa chỉ IP cũ'
    ),
    'activation_guide', jsonb_build_array(
      'Đặt gói Proxy và ghi rõ Workspace cần nhận (mặc định theo tài khoản đang đăng nhập)',
      'Hệ thống ghi nhận yêu cầu và thông báo bộ phận kỹ thuật',
      'Kiểm tra trạng thái proxy trực tiếp trong Operon Console sau khi kích hoạt'
    ),
    'faqs', jsonb_build_array(
      jsonb_build_object('q', 'Proxy có bị chia sẻ với người khác không?', 'a', 'Không. Mỗi gói cấp phát IP riêng cho Workspace của bạn trong suốt thời hạn thuê.'),
      jsonb_build_object('q', 'Hết 30 ngày có gia hạn giữ nguyên IP được không?', 'a', 'Có. Bạn có thể gia hạn từ trang /account trước ngày hết hạn để giữ nguyên IP đang dùng.')
    )
  ),
  updated_at = timezone('utc'::text, now())
WHERE slug = 'residential-proxy-pack';
