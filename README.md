# Hệ thống thông tin điều phối CTX (Bản Mòng – Sa Pa) — Kỳ Tốc Logistics

Trang theo dõi kế hoạch vận tải dự án CTX. Toàn bộ dữ liệu (báo giá, KPI, tiến độ, 26 xe, ảnh khảo sát, thiết bị GPS) nằm trong **CSDL SQLite**; người dùng cập nhật qua **trang quản trị**, không sửa HTML.

## Thành phần

| Thành phần | File | Việc |
|---|---|---|
| Máy chủ | `server.js` | Phục vụ trang + API, khởi tạo DB, tạo tài khoản admin đầu tiên |
| CSDL | `lib/db.js`, `lib/seed.js` | Schema, định nghĩa bảng (`ENTITIES`), công thức ngày, tính tổng báo giá; dữ liệu ban đầu |
| API | `lib/api.js` | Dữ liệu công khai, đăng nhập/phiên, CRUD quản trị, tải file, nhật ký |
| GPS | `lib/gps.js`, `lib/config.js` | Đọc vị trí từ erp-csdg, danh sách thiết bị trong DB |
| Trang xem | `index.html`, `app.js`, `gps.js` | 4 tab: Tổng quan & báo giá · Dashboard xe · Khảo sát · GPS |
| Trang quản trị | `admin.html`, `admin.js` | Đăng nhập, sửa mọi bảng, tải ảnh/video, nhật ký, đổi mật khẩu |
| Kiểm tra | `test.js` | `node test.js` |

### Các bảng dữ liệu (module)
- **Cấu hình & KPI** (`settings`): tiêu đề, link PDF, VAT %, số kiện, khối lượng, thời gian…
- **Thông tin & ghi chú** (`info_items`): thông tin dự án, Lưu ý, Yêu cầu CĐT, 3 khối Logic điều phối.
- **Báo giá** (`quote_items`): thành tiền để trống thì tự tính = SL × đơn giá (SL dạng `0,090%` được). Tổng / VAT / KPI tổng chi phí **tự tính**.
- **Tiến độ Gantt** (`phases`), **Lô hàng** (`shipments`).
- **Xe** (`cars`): 7 mốc ngày. Sửa Pick up → CO +2, Hà Khẩu +5 (POL Nam Kinh) / +3, Kim Thành +1, Sapa +1; sửa Hà Khẩu → KT, Sapa nhảy; sửa KT → Sapa nhảy. Cột tự nhập trong cùng lần lưu được giữ nguyên. Công thức chạy ở server (`cascadeCarDates`).
- **Ảnh & video** (`media`), **Thiết bị GPS** (`gps_devices`).
- **Người dùng** (`users`, chỉ quyền *quản trị*), **Nhật ký** (`audit_log`): ai, lúc nào, giá trị cũ → mới.

Văn bản trong DB dùng `**đậm**` và xuống dòng; trang tự escape HTML.

### Quyền
- Không đăng nhập: chỉ xem.
- **Biên tập**: sửa dữ liệu (ở trang quản trị hoặc sửa ngày ngay trên bảng xe của trang xem).
- **Quản trị**: như biên tập + quản lý người dùng.

## Chạy

Cần Node ≥ 22.13 (có sẵn `node:sqlite`), không cần `npm install`.

```bash
node server.js          # http://localhost:8080 , quản trị: /admin.html
node test.js            # kiểm tra
```

Lần chạy đầu tạo `data/ctx.db` từ `lib/seed.js` và tài khoản `admin` (mật khẩu = `ADMIN_PASSWORD` nếu đặt, không thì sinh ngẫu nhiên và in ra log một lần).

Biến môi trường: `PORT`, `DATA_DIR` (mặc định `./data`), `ADMIN_PASSWORD`, `CSDG_URL`, `CSDG_READ_TOKEN`.

### Máy chủ 14.225.37.204
Chạy bằng systemd `ctx-dieu-phoi` tại `/opt/ctx-dieu-phoi`, cổng 11130. Dữ liệu ở `/opt/ctx-dieu-phoi/data/` (DB + `uploads/`) — **sao lưu thư mục này**, đừng xoá khi deploy.

```bash
rsync -az --delete --exclude .git --exclude .idea --exclude .claude --exclude data ./ root@14.225.37.204:/opt/ctx-dieu-phoi/
ssh root@14.225.37.204 systemctl restart ctx-dieu-phoi
```

## GPS (erp-csdg)
Thiết bị Winstar đẩy dữ liệu về erp-csdg; CTX đọc lại qua `GET {CSDG_URL}/api/iot/read/devices?codes=…` và `/api/iot/read/track?device=…&hours=…` với `Authorization: Bearer <CSDG_READ_TOKEN>`. Token phải giống `IOT_READ_TOKEN` trong `.env` của csdg. Bản đồ dùng Leaflet (cdnjs) và nền Esri nên cần Internet.

## Ghi chú
- Không còn chạy trên Vercel (SQLite cần ổ đĩa). Các file Vercel/Upstash đã bỏ.
- Ảnh/video và bản vẽ xếp xe là file thường (`hinh-anh/`, `Ban-ve-xep-xe-*.html`), không còn nhúng base64 vào `index.html` (14 MB → 52 KB).
- Không có HTTPS: đặt Caddy/nginx phía trước khi có tên miền.
