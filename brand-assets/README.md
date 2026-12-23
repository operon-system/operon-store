# Operon Brand Assets (Monochrome)

Hệ thống nhận diện **đơn sắc tối giản** (zinc / white / `#09090B`) thống nhất cho toàn bộ subdomain của hệ sinh thái Operon trên `tuquet.com` — cùng triết lý với Apple (` Store`, ` Music`, ` TV`): giữ nguyên **một biểu tượng Operon Ghost duy nhất**, phân biệt sản phẩm bằng typography (**Operon** đậm `#FAFAFA` + tên phân hệ mảnh `#A1A1AA`).

| Phân hệ / Domain | Favicon SVG | Lockup Wordmark SVG | Trạng thái |
| :--- | :--- | :--- | :--- |
| `operon.tuquet.com` / `console.tuquet.com` / `admin.tuquet.com` | `operon-favicon.svg` | `operon-ghost.svg` | Đã khớp trên `operon-system/console` |
| `store.tuquet.com` | `operon-favicon.svg` | `operon-store-lockup.svg` | Đồng bộ đầy đủ vào `apps/web/public/` + `apps/storefront/src/app/icon.svg` |
| `quiz.tuquet.com` | `operon-favicon.svg` | `operon-quiz-lockup.svg` | Favicon đã khớp; có thể dùng lockup khi cần |
| `storage.tuquet.com` | `operon-favicon.svg` | `operon-storage-lockup.svg` | Gợi ý copy `operon-favicon.svg` vào root `frontend-dist/favicon.svg` |
| `tuquet.com` (Hub) | Giữ `TN` monogram cá nhân | — | Bổ sung `public/favicons/store.tuquet.com.svg` & `quiz.tuquet.com.svg` |

## Bảng màu đơn sắc chuẩn
- **Nền tối:** `#09090B` (Surface `#111114`)
- **Ghost body (Dark):** `#FFFFFF` → `#E4E4E7` → `#D4D4D8` (mắt `#09090B`)
- **Ghost body (Light):** `#52525B` → `#3F3F46` → `#27272A` (mắt `#FAFAFA`)
- **Typography lockup:** `Operon` (`600`, `#FAFAFA`) + tên phân hệ (`400`, `#A1A1AA`)
- **Ecosystem Switcher:** Biểu tượng Ghost chỉ dùng cho header lockup, favicon và app icon; bên trong menu chuyển đổi dùng glyph đơn sắc Lucide (`Terminal`, `ShoppingBag`, `BookOpenCheck`, `Cloud`, `UserRound`) để phân biệt nhanh từng phân hệ.
