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

## 🛰️ Tab 4: Theo dõi GPS xe (thiết bị Winstar, chuyển từ màn Theo dõi container của erp-csdg)
Bản đồ vị trí mới nhất của từng thiết bị GPS/IoT, gom cụm khi gần nhau, trạng thái đang chạy / đứng yên / mất tín hiệu (>2 giờ), cảnh báo, pin, nhiệt độ, đường đi 6 giờ – 7 ngày. **Chỉ hiển thị các thiết bị đã được cấu hình**: nhập mã thiết bị (`deviceno` Winstar gửi) ở đầu cột bên trái rồi bấm Thêm, có thể gán luôn cho một xe (1.1 … 3.6). Push của thiết bị chưa cấu hình bị server bỏ qua (vẫn trả `code 0` cho Winstar) nên không được lưu; thiết bị bỏ khỏi danh sách cũng ngừng được lưu thêm. Danh sách lưu ở server (local: `data/device-map.json`; Vercel: Redis). Tự cập nhật mỗi 30 giây.

### Chạy local
```bash
node server.js   # http://localhost:8080 — dữ liệu lưu ở data/ (file, đã ignore khỏi git)
```

### Deploy Vercel
- File tĩnh (`index.html`, `gps.js`, …) được phục vụ trực tiếp; các API nằm ở thư mục [api/](api) và chạy thành Vercel Functions (logic dùng chung ở `api/_lib/core.js`, cùng code với `server.js` local). `server.js` không đưa lên Vercel (`.vercelignore`).
- Vercel không giữ file/RAM giữa các lần gọi nên dữ liệu phải ở **Upstash Redis**: vào Vercel → Storage / Marketplace → thêm **Upstash Redis** cho project → Vercel tự tạo `KV_REST_API_URL` và `KV_REST_API_TOKEN` → **Redeploy**. Chưa nối Redis thì API trả 503 kèm hướng dẫn này.
- `appKey`/`appSecret` đang **cố định trong [api/_lib/config.js](api/_lib/config.js)** (không dùng `.env`); thư mục `api/` không bị phục vụ như file tĩnh. Giữ repo private, hoặc chuyển sang biến môi trường Vercel sau. Chỉ thông tin Redis (bí mật) lấy từ biến môi trường.
- Chưa có xác thực cho các API đọc/ghi `/api/gps/*`: ai có link đều xem được vị trí và sửa danh sách thiết bị.

Đăng ký với Winstar 3 URL (host là domain Vercel, ví dụ `https://ctx-dieu-phoi-one.vercel.app`):
- `https://<host>/api/iot/push/location?appKey=…&appSecret=…` (vị trí + cảm biến)
- `https://<host>/api/iot/push/alarm?appKey=…&appSecret=…` (cảnh báo)
- `https://<host>/api/iot/push/fence?appKey=…&appSecret=…` (ra/vào trạm)

Bản đồ dùng Leaflet từ cdnjs và nền Esri nên cần Internet.
