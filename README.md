# Dự Án CTX - Bảng Điều Phối Tiến Độ Chi Tiết | Kỳ Tốc Logistics

Màn hình điều hành trung tâm **100% Độc Lập (Standalone All-In-One)** phục vụ dự án vận chuyển thiết bị khu vui chơi giải trí Bản Mòng (Sa Pa, Lào Cai) từ Trung Quốc (Nam Kinh, Trung Sơn, Panyu) qua Cửa khẩu Quốc tế Kim Thành.

## 🌟 Điểm nổi bật trên `index.html` (File duy nhất - Gửi đi xem ngay mọi thiết bị)
- **100% Standalone (Tự chứa toàn bộ dữ liệu & đa phương tiện)**:
  - Tích hợp sẵn Logo Kỳ Tốc Logistics.
  - Nhúng trực tiếp toàn bộ **10 ảnh khảo sát thực tế độ nét cao** và **3 video thực địa MP4** (chuẩn base64 data URI).
  - Tích hợp sẵn toàn bộ **26 bản vẽ sơ đồ xếp xe 3D/2D (thùng rào 13m)** gồm 6 bản vẽ Lô 3 (Xe 3.1 - 3.6), 8 bản vẽ Lô 1 (Xe 1.3 - 1.10) và 12 bản vẽ Lô 2 mở trực tiếp qua cửa sổ Modal bằng `iframe.srcdoc` không cần bất kỳ file phụ nào đi kèm.
  - Bạn có thể **gửi duy nhất file `index.html` qua Zalo, Email, Drive**; người nhận chỉ cần click mở trên trình duyệt (máy tính, điện thoại, máy tính bảng) là xem được toàn bộ thông tin đầy đủ và mượt mà.
- **Chuẩn nhận diện Kỳ Tốc Logistics**: Tông màu Trắng - Cam (`#F26522`), bố cục thẻ card hiện đại, typography Plus Jakarta Sans & JetBrains Mono.
- **Điều hướng 4 Tab chuyên nghiệp**:
  1. **Tab 1: Tổng Quan & Báo Giá**: KPI dự án (2.874.640.000 đ, 1.637 m³, 950 kiện, 26 xe), Bảng báo giá chi tiết 5 hạng mục, Bảng chi phí phát sinh, Thủ tục XNK & Giấy phép Sở Văn hóa Lào Cai (hạn 15/11), Insight cấm đường Sa Pa.
  2. **Tab 2: Dashboard trạng thái xe**: Tiến độ thực hiện 26 chuyến xe (Lô 3 Decor đi sớm 03/12, Lô 1 Cầu trượt ETA 07/12, Lô 2 Game bàn giao từ 15-18/12; Dự toán lưu ca 24.000.000 đ). Tách rõ `ETA Kim Thành` và `ETA Sapa`. Bộ lọc theo lô, tìm kiếm realtime, mở xem trực tiếp 24 bản vẽ xếp xe rào 13m (6 xe Lô 3, 8 xe Lô 1 và 10 xe Lô 2) qua popup iframe.
  3. **Tab 3: Phương Án Giao Hàng & Chủ Thầu**: Quy trình vận hành 4 bước chuẩn hóa Phương án 2 qua bãi Nhà khách BQP Sa Pa kèm ảnh hiện trường từng điểm (leo đèo QL4D ban ngày về bãi Nhà khách BQP Sa Pa, tăng bo ban đêm 23:00 - 06:00 bằng xe 10T). Yêu cầu khách hàng chuẩn bị: 01 cẩu bãi Sa Pa, 01 cẩu bãi Bản Mòng, 03 xe 10T tăng bo; khung giờ nhận hàng bắt buộc từ 23h Thứ 2 đến 24h Thứ 5; chốt mặt bằng Tòa CT3.
  4. **Tab 4: Thực Tế Khảo Sát Hiện Trường**: Gallery đa phương tiện gồm 10 ảnh khảo sát thực tế độ nét cao và 03 video thực tế MP4 phát trực tiếp có thanh điều khiển âm lượng, toàn màn hình và modal phóng to Lightbox.

## 📄 Tài liệu gốc dự án
- 📊 **[Màn hình điều hành chính 100% Độc lập (index.html)](file:///c:/Users/Admin/Desktop/CTX/index.html)**
- 📘 **[Kế hoạch & 2 Phương án Vận hành (Markdown): PHUONG_AN_VAN_HANH_CTX_KIM_THANH_SAPA.md](file:///c:/Users/Admin/Desktop/CTX/PHUONG_AN_VAN_HANH_CTX_KIM_THANH_SAPA.md)**
- 📋 **[Kế hoạch Xếp Xe Mới (Markdown): Dự án CTX - Điều phối chi tiết.md](file:///c:/Users/Admin/Desktop/CTX/Dự án CTX - Điều phối chi tiết.md)**

## 🛰️ Tab 4: Theo dõi GPS xe (thiết bị Winstar, đọc dữ liệu từ erp-csdg)
Bản đồ vị trí mới nhất của từng thiết bị GPS/IoT, gom cụm khi gần nhau, trạng thái đang chạy / đứng yên / mất tín hiệu (>2 giờ), cảnh báo, pin, nhiệt độ, đường đi 6 giờ – 7 ngày. Tự cập nhật mỗi 30 giây.

**Chỉ hiển thị các thiết bị đã được cấu hình**: nhập mã thiết bị (`deviceno` Winstar gửi) ở đầu cột bên trái rồi bấm Thêm, có thể gán luôn cho một xe (1.1 … 3.6). Danh sách lưu ở server (local: `data/device-map.json`; Vercel: Redis).

### Nguồn dữ liệu: erp-csdg
Thiết bị Winstar đã đẩy dữ liệu về erp-csdg (bảng `iot_events`), nên CTX **không nhận push riêng** mà đọc lại từ csdg qua hai endpoint chỉ đọc (thêm trong repo erp-csdg: `apps/web/app/api/iot/read/{devices,track}`):
- `GET {CSDG_URL}/api/iot/read/devices?codes=A,B` — chỉ trả đúng các mã được hỏi.
- `GET {CSDG_URL}/api/iot/read/track?device=A&hours=24` — đường đi của một thiết bị.

Cả hai cần header `Authorization: Bearer <token>`. Token phải **giống nhau ở hai nơi**:
1. `CSDG_READ_TOKEN` (cố định trong [api/_lib/config.js](api/_lib/config.js)), cùng `CSDG_URL`.
2. `IOT_READ_TOKEN` trong `.env` của erp-csdg trên server (xem `.env.example` của csdg). Để trống thì csdg trả 503.

Phải deploy erp-csdg bản mới có endpoint trên thì tab mới có dữ liệu. Chưa có thì tab hiện thông báo nói rõ lỗi (token sai / csdg chưa bật / chưa deploy).

### Chạy local
```bash
node server.js   # http://localhost:8080
```

### Deploy Vercel
- File tĩnh (`index.html`, `gps.js`, …) được phục vụ trực tiếp; các API nằm ở thư mục [api/](api) và chạy thành Vercel Functions (logic dùng chung ở `api/_lib/core.js`, cùng code với `server.js` local). `server.js` không đưa lên Vercel (`.vercelignore`).
- Vercel không giữ file/RAM giữa các lần gọi nên danh sách thiết bị phải ở **Upstash Redis**: vào Vercel → Storage / Marketplace → thêm **Upstash Redis** cho project → Vercel tự tạo `KV_REST_API_URL` và `KV_REST_API_TOKEN` → **Redeploy**. Chưa nối Redis thì API trả 503 kèm hướng dẫn này.
- Token csdg nằm trong `api/_lib/config.js` (không dùng `.env`); thư mục `api/` không bị phục vụ như file tĩnh. Giữ repo private, hoặc chuyển sang biến môi trường Vercel sau. Chỉ thông tin Redis (bí mật) lấy từ biến môi trường.
- Chưa có xác thực cho các API `/api/gps/*` của CTX: ai có link đều xem được vị trí và sửa danh sách thiết bị.

Bản đồ dùng Leaflet từ cdnjs và nền Esri nên cần Internet.
