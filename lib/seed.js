/**
 * Dữ liệu ban đầu của hệ thống — chép nguyên từ index.html bản cuối (commit e5637ef) để lần chạy đầu
 * DB có đúng nội dung đang hiển thị. Chỉ dùng khi DB trống; sau đó mọi thay đổi làm qua trang quản trị.
 * Văn bản dùng **đậm** và xuống dòng; trang hiển thị tự escape HTML.
 */
const settings = [
  ["title", "Tiêu đề trang", "KẾ HOẠCH VẬN TẢI & ĐIỀU PHỐI DỰ ÁN CTX"],
  ["title_badge", "Nhãn cạnh tiêu đề", "BẢN MÒNG - SAPA"],
  ["subtitle", "Dòng phụ dưới tiêu đề", "Kỳ Tốc Logistics Operations"],
  ["quote_pdf", "Link PDF báo giá đã đóng dấu", "Bao-gia-du-thau-CTX-Ky-Toc-Da-Dong-Dau.pdf"],
  ["diagram_summary", "Link bản vẽ xếp xe tổng hợp (tiếng Trung)", "Ban-ve-xep-xe-tong-hop-tieng-Trung.html"],
  ["vat_rate", "Thuế VAT (%)", "8"],
  ["kpi_packages", "KPI: Tổng số kiện", "917"],
  ["kpi_volume", "KPI: Tổng khối lượng", "2.000 M³"],
  ["kpi_trucks", "KPI: Số xe", "27 xe 13m7"],
  ["kpi_duration", "KPI: Thời gian vận hành (ngày)", "~ 20"],
  ["kpi_duration_note", "KPI: Ghi chú thời gian", "7–9 ngày/xe"],
  ["kpi_duration_sub", "KPI: Dòng phụ thời gian", "Toàn chiến dịch tất cả các xe • **12–15 ngày/xe** nếu kiểm hóa"],
  ["gantt_title", "Tiến độ: Tiêu đề", "TIẾN ĐỘ VẬN CHUYỂN & LẮP ĐẶT DỰ ÁN 26 CHUYẾN XE"],
  ["gantt_range", "Tiến độ: Mốc tổng", "Thủ tục HĐ: 25/11 ➔ 28/11/26 • Pick up & Vận chuyển: 30/11 ➔ 20/12/2026 • Cam kết Sapa HĐ CTX: 15/12 & 25/12/2026 • Hoàn thành lắp đặt: 24/01/2027"],
  ["logic_conclusion", "Logic điều phối: Kết luận", "KẾT LUẬN: Không thể set up kịp mở cửa đón khách trước Tết Nguyên Đán."],
  ["media_badge", "Media: Nhãn", "GHI NHẬN THỰC ĐỊA BỞI KỲ TỐC LOGISTICS"],
];

/** [section, label, body] — label chỉ dùng cho project_info. */
const info = [
  ["project_info", "Thông tin đơn hàng", "Trò chơi hội chợ, Máy chơi game trả thưởng và Bảng led tín hiệu"],
  ["project_info", "Tuyến vận chuyển", "Pick up tại NCC- trả hàng tại chân dự án Bản Mòng"],
  ["project_info", "Line vận chuyển", "Đường bộ"],
  ["project_info", "Tổng khối lượng hàng dự kiến", "**2000 M3**"],
  ["project_info", "Phương án vận chuyển", "• **Đầu Trung Quốc:** Xe 13m7 lấy hàng từ NCC chạy thẳng sang cửa khẩu Kim Thành\n• **Đầu Việt Nam:** 1 xe 13m7 chia thành 3-4 xe 8 tấn chạy từ Kim Thành lên đến chân dự án Bản Mòng"],
  ["project_info", "Phương án thông quan", "Thông quan qua cửa khẩu Kim Thành, xin giấy phép nhập khẩu và làm thẩm định nội dung tại sở văn hóa Lào Cai"],
  ["project_info", "Thời gian vận chuyển toàn chặng dự kiến/ xe", "• **7-9 ngày** trong điều kiện không kiểm hóa\n• **12-15 ngày** nếu kiểm hóa xuất khẩu/ nhập khẩu"],
  ["project_info", "Thời gian xin giấy phép nhập khẩu", "**10-15 ngày làm việc** kể từ ngày nộp đơn"],
  ["project_info", "Thời gian thẩm định nội dung", "**30 ngày làm việc** kể từ ngày hàng về"],
  ["notes", "", "Đây là chi phí tổng, không phát sinh thêm, kể cả các phát sinh như: Phát sinh thêm số lượng xe, phát sinh lưu ca xe do kiểm hóa, do tắc biên"],
  ["notes", "", "Chỉ chưa bao gồm phí lưu ca trong trường hợp Kỳ Tốc đã báo trước CTX lịch nhận hàng trước 24h kể từ ngày ETD của cont đó và đã được xác nhận nhưng CTX phát sinh không nhận được hàng theo lịch đó"],
  ["requests", "", "Chốt gói dịch vụ để đảm bảo nộp giấy phép xin nhập khẩu cho lô hàng máy chơi game trả thưởng trước ngày 15/11"],
  ["requests", "", "Đảm bảo cẩu tự hành 15 tấn và công nhân để nhận hàng tại điểm dự án Bản Mòng"],
  ["logic_project", "", "Ngày **03/12/2026** sơn sàn Epoxy ở tầng 3 khô ➔ **Thời điểm bắt đầu nhận được hàng** tại công trình."],
  ["logic_install", "", "**Đèn Decor** cần lắp đặt trước tiên."],
  ["logic_install", "", "Không thể lắp đặt song song **Đèn Decor** với **Arcade Game và Gooest** ngay từ đầu."],
  ["logic_install", "", "Theo thời gian lắp đặt dự kiến của **UNIS**: Sau khi lắp đặt **Đèn Decor 15 ngày** thì có thể lắp đặt song song **Đèn Decor** với **Arcade Game và Gooest**."],
  ["logic_install", "", "Thời gian lắp đặt dự kiến lô **Arcade Game và Gooest** là **35 ngày**."],
  ["logic_gov", "", "Cơ quan nhà nước chỉ làm việc đến hết ngày **29/01/2027**."],
  ["logic_gov", "", "Cơ quan nhà nước làm việc trở lại sau Tết vào ngày **15/02/2027**."],
  ["logic_gov", "", "Thời gian xin giấy phép nhập khẩu: **10 ngày làm việc**."],
  ["logic_gov", "", "Từ bước thẩm định đến ra kết quả là: **15 ngày làm việc**."],
];

/** [stt, level (0 mục chính / 1 mục con), name, qty, unit, unit_price, amount (null = tự tính qty × đơn giá), note] */
const quote = [
  ["1", 0, "Cước vận chuyển Nam Kinh- Kim Thành", "2", "Xe 13m7", 92120000, null, ""],
  ["2", 0, "Cước vận chuyển Trung Sơn- Kim Thành", "25", "Xe 13m7", 64842000, null, ""],
  ["3", 0, "Cước vận chuyển Kim Thành- Bản Mòng", "27", "Xe 13m7", 10000000, null, ""],
  ["4", 0, "Chi phí khai báo + hiện trường + sang tải Trung quốc và Việt Nam", "27", "Xe 13m7", 23040000, null, ""],
  ["4.1", 1, "Chi phí khai báo đầu TQ", "27", "Xe 13m7", 2400000, null, ""],
  ["4.2", 1, "Chi phí thông quan đầu TQ", "27", "Xe 13m7", 2640000, null, ""],
  ["4.3", 1, "Chi phí chuyển đầu xe đầu TQ", "27", "Xe 13m7", 4000000, null, ""],
  ["4.4", 1, "Chi phí lưu ca xe đầu TQ", "27", "Xe 13m7", 6000000, null, "Tính 3 ca theo vận hành thường đạt"],
  ["4.5", 1, "Chi phí khai báo đầu VN", "27", "Xe 13m7", 2000000, null, ""],
  ["4.6", 1, "Chi phí thông quan đầu VN", "27", "Xe 13m7", 4000000, null, "Hàng nhiều mã, 1 xe trên 20 mã hàng"],
  ["4.7", 1, "Chi phí vé, bến bãi", "27", "Xe 13m7", 2000000, null, ""],
  ["5", 0, "Dự trù chi phí kiểm hóa đầu nhập", "15", "Xe 13m7", 5000000, null, "Kiểm 12 xe bắt buộc và dự trù kiểm 10% là 3 xe"],
  ["6", 0, "Dự trù chi phí kiểm hóa đầu xuất", "5", "Xe 13m7", 18000000, null, "- Tỷ lệ kiểm đầu xuất là 20%, dự kiến thời gian kiểm mất 5-7 ngày\n- Phát sinh nhiều hơn không thu thêm, phát sinh ít hơn trừ thẳng trực tiếp vào chi phí"],
  ["7", 0, "Dự trù lưu ca xe", "13", "Ca", 2000000, null, "Báo giá trên đã có dự phòng 3 ca nên chỉ dự trù thêm 0,5 ca/ xe"],
  ["8", 0, "Chi phí xin giấy phép nhập khẩu và thẩm định nội dung", "1", "Gói", 150000000, null, ""],
  ["9", 0, "Bảo hiểm", "0,090%", "Gói", 47845930990, null, ""],
  ["", 0, "**Chiết khấu dự án**", "", "", null, -31431338, ""],
];

/** Tiến độ (Gantt): [label, meta, bar_text, bar_left %, bar_width %, right_text, style: neutral | s1 | s2] */
const phases = [
  ["Thủ tục: Kí HĐ • Bảo lãnh • Tạm ứng", "", "Kí HĐ: 25/11/26 • Bảo lãnh: 27/11/26 • Tạm ứng: 28/11/26", 0, 22, "Hoàn tất: 28/11/26", "neutral"],
  ["Lô 1 • Cầu trượt (Slide) (Xe 1.1 – 1.2)", "(2 xe • Nam Kinh • 1 day)", "Pick up: 30/11/26 • CO: 02/12 • Hà Khẩu: 04/12 • KT: 05/12 • Sapa: 8/12/2026 • Lắp đặt: 11/12/2026 – 31-12-2026", 10, 52, "Cam kết HĐ: 15/12 • Xong: 31-12-2026", "s1"],
  ["Lô 1 • Đồ trang trí (Decor) (Xe 3.1 – 3.6)", "(6 xe • Trung Sơn • 2 days)", "Pick up: 04-05/12 • CO: 06/12 • Hà Khẩu: 06-08/12 • KT: 07-09/12 • Sapa: 08-10/12 • Lắp: 11/12/2026 – 05-01-2027", 16, 54, "Cam kết HĐ: 15/12 • Xong: 05-01-2027", "s1"],
  ["Lô 1 • Trò chơi hội chợ (Ride) (Xe 1.3 – 1.10)", "(8 xe • Trung Sơn • 2 days)", "Pick up: 06-08/12 • CO: 19/12 • Hà Khẩu: 09-11/12 • KT: 10-12/12 • Sapa: 11-13/12 • Lắp: 12/12/2026 – 09-01-2027", 20, 56, "Cam kết HĐ: 15/12 • Xong: 09-01-2027", "s1"],
  ["Lô 2 • Máy chơi game trả thưởng (Xe 2.1 – 2.10)", "(10 xe • Panyu & TS • 2 days)", "Pick up: 10-11/12 • CO: 13/12 • Hà Khẩu: 11-13/12 • KT: 14/12 • Sapa: 18-20/12 • Lắp: 25/12/2026 – 24/1/2027", 30, 70, "Cam kết HĐ: 25/12 • Xong: 24/1/2027", "s2"],
];

/** [id, name, description] */
const shipments = [
  [1, "Shipment 1", "Slide, Ride, Decor"],
  [2, "Shipment 2", "Máy chơi game trả thưởng"],
];

/** [code, shipment, item, pol, diagram, pickup, co, eta_hk, eta_kt, eta_sp, inst_start, inst_end] — ngày tính theo công thức cũ với mốc gốc 08/12/2026. */
const cars = [
  ["1.1", 1, "Slide", "南京 - Nam Kinh", "", "2026-11-30", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-08", "2026-12-11", "2026-12-31"],
  ["1.2", 1, "Slide", "南京 - Nam Kinh", "", "2026-11-30", "2026-12-02", "2026-12-05", "2026-12-06", "2026-12-08", "2026-12-11", "2026-12-31"],
  ["1.3", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe1__tq_13m_rao.html", "2026-12-06", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-11", "2027-01-05"],
  ["1.4", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe2__tq_13m_rao.html", "2026-12-06", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-11", "2027-01-05"],
  ["1.5", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe3__tq_13m_rao.html", "2026-12-06", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-11", "2027-01-05"],
  ["1.6", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe4__tq_13m_rao.html", "2026-12-07", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-11", "2027-01-05"],
  ["1.7", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe5__tq_13m_rao.html", "2026-12-07", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-11", "2027-01-05"],
  ["1.8", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe6__tq_13m_rao.html", "2026-12-07", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-11", "2027-01-05"],
  ["1.9", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe7__tq_13m_rao.html", "2026-12-08", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-11", "2027-01-05"],
  ["1.10", 1, "Ride", "中山 - Trung sơn", "Ban-ve-xep-xe-PL21359260__xe8__tq_13m_rao.html", "2026-12-08", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-11", "2027-01-05"],
  ["3.1", 1, "Decor", "中山 - Trung sơn", "Ban-ve-xep-xe-PL22269720__xe1__tq_13m_rao.html", "2026-12-04", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-12", "2027-01-05"],
  ["3.2", 1, "Decor", "中山 - Trung sơn", "Ban-ve-xep-xe-PL22269720__xe2__tq_13m_rao.html", "2026-12-04", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-12", "2027-01-05"],
  ["3.3", 1, "Decor", "中山 - Trung sơn", "Ban-ve-xep-xe-PL22269720__xe3__tq_13m_rao.html", "2026-12-04", "2026-12-06", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-12", "2027-01-05"],
  ["3.4", 1, "Decor", "中山 - Trung sơn", "Ban-ve-xep-xe-PL22269720__xe4__tq_13m_rao.html", "2026-12-05", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-12", "2027-01-05"],
  ["3.5", 1, "Decor", "中山 - Trung sơn", "Ban-ve-xep-xe-PL22269720__xe5__tq_13m_rao.html", "2026-12-05", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-12", "2027-01-05"],
  ["3.6", 1, "Decor", "中山 - Trung sơn", "Ban-ve-xep-xe-PL22269720__xe6__tq_13m_rao.html", "2026-12-05", "2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-12", "2027-01-05"],
  ["2.1", 2, "Máy chơi game trả thưởng", "中山 - Trung Sơn", "Ban-ve-xep-xe-PL73786303__xe1__tq_13m_rao.html", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-18", "2026-12-21", "2027-01-20"],
  ["2.2", 2, "Máy chơi game trả thưởng", "中山 - Trung Sơn", "Ban-ve-xep-xe-PL73786303__xe2__tq_13m_rao.html", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-18", "2026-12-21", "2027-01-20"],
  ["2.3", 2, "Máy chơi game trả thưởng", "中山 - Trung Sơn", "Ban-ve-xep-xe-PL73786303__xe3__tq_13m_rao.html", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-18", "2026-12-21", "2027-01-20"],
  ["2.4", 2, "Máy chơi game trả thưởng", "中山 - Trung Sơn", "Ban-ve-xep-xe-PL73786303__xe4__tq_13m_rao.html", "2026-12-11", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-19", "2026-12-21", "2027-01-20"],
  ["2.5", 2, "Máy chơi game trả thưởng", "中山 - Trung Sơn", "Ban-ve-xep-xe-PL73786303__xe5__tq_13m_rao.html", "2026-12-11", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-19", "2026-12-21", "2027-01-20"],
  ["2.6", 2, "Máy chơi game trả thưởng", "中山 - Trung Sơn", "Ban-ve-xep-xe-PL73786303__xe6__tq_13m_rao.html", "2026-12-11", "2026-12-13", "2026-12-14", "2026-12-15", "2026-12-19", "2026-12-21", "2027-01-20"],
  ["2.7", 2, "Máy chơi game trả thưởng", "番禺 - Panyu", "Ban-ve-xep-xe-PL73786303__xe7__tq_13m_rao.html", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-20", "2026-12-21", "2027-01-20"],
  ["2.8", 2, "Máy chơi game trả thưởng", "番禺 - Panyu", "Ban-ve-xep-xe-PL73786303__xe8__tq_13m_rao.html", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-20", "2026-12-21", "2027-01-20"],
  ["2.9", 2, "Máy chơi game trả thưởng", "番禺 - Panyu", "Ban-ve-xep-xe-PL73786303__xe9__tq_13m_rao.html", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-20", "2026-12-21", "2027-01-20"],
  ["2.10", 2, "Máy chơi game trả thưởng", "番禺 - Panyu", "Ban-ve-xep-xe-PL73786303__xe10__tq_13m_rao.html", "2026-12-10", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-20", "2026-12-21", "2027-01-20"],
];

/** Ảnh/video khảo sát: kind, file, tag, title, caption */
const media = [
  {
    "kind": "image",
    "file": "hinh-anh/Bản đồ/Annotation 2026-10-31 122137.jpg",
    "tag": "🗺️ Bản Đồ Vệ Tinh",
    "title": "Bản Đồ Tuyến QL4D: Kim Thành ➔ Sa Pa ➔ Bản Mòng",
    "caption": "Hành trình 45.6km từ TP. Lào Cai vượt đèo QL4D lên Sa Pa và rẽ dốc xuống thung lũng Bản Mòng."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Bãi Kim Thành/1793332170969_8280567781290022502_g3794004449775197483_8f4179ae6e09ea6b0bb59133308f5557.jpg",
    "tag": "🏢 Bãi Cửa Khẩu",
    "title": "Mặt Bằng Sân Bãi Bê Tông Kim Thành Logistics",
    "caption": "Sân bãi bê tông chịu lực rộng lớn, các làn đỗ container 40ft/45ft và xe tải rào 15.5m thuận lợi."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Bãi Kim Thành/1793414658523_5150800829646320375_g3794004449775197483_c862d9d8d5a15830d758f10837e6161f.jpg",
    "tag": "🏢 Kho Mái Che",
    "title": "Bên Trong Nhà Kho Mái Che Kim Thành Logistics",
    "caption": "Nhà kho khung thép kín, bảo vệ thiết bị điện tử, bảng mạch máy game tuyệt đối khỏi mưa ẩm."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Bãi Kim Thành/1793414658559_5150800829646320375_g3794004449775197483_9e12aadf2fea6e8cd81074e5a6fc561b.jpg",
    "tag": "🏢 Cầu Nâng Hạ",
    "title": "Cầu Bến Bốc Xếp Chuyên Dụng Tại Kim Thành",
    "caption": "Khu vực cầu nâng hạ hàng hóa cho xe tải rào và xe thùng kín tác nghiệp bốc dỡ an toàn."
  },
  {
    "kind": "video",
    "file": "hinh-anh/Bãi Kim Thành/1793414658503_5150800829646320375_g3794004449775197483.mp4",
    "tag": "🎬 Video Thực Địa 1",
    "title": "[Video] Khảo Sát Sàn Kho Có Mái Che Kim Thành",
    "caption": "Video quay không gian bên trong kho thép, xe cẩu tự hành hoạt động bốc dỡ thiết bị sang xe tải."
  },
  {
    "kind": "video",
    "file": "hinh-anh/Bãi Kim Thành/1793414658549_5150800829646320375_g3794004449775197483.mp4",
    "tag": "🎬 Video Thực Địa 2",
    "title": "[Video] Bốc Xếp Tại Cầu Nâng Bãi Kim Thành",
    "caption": "Video ghi nhận giao thông nội bộ bằng phẳng, xe tải 10T và xe cont 15.5m lưu thông thuận tiện."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Bãi Nhà khách bộ Quốc Phòng/1793336349676_8280567781290022502_g3794004449775197483_a83051335ad97a9761d4fe3918b4c001.jpg",
    "tag": "🏨 Bãi Sa Pa",
    "title": "Đường Tiếp Cận Bãi Sau Nhà Khách BQP Sa Pa",
    "caption": "Tuyến đường nhựa rộng rãi, xe khách lớn và xe cont 15.5m lưu thông thuận lợi, sát trung tâm thị xã."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Bãi Nhà khách bộ Quốc Phòng/1793336349871_8280567781290022502_g3794004449775197483_242c3b871fb3782d685326c84ddd5e42.jpg",
    "tag": "🏨 Kho Đệm 5km",
    "title": "Mặt Bằng Bãi Quay Đầu Sau Nhà Khách BQP Sa Pa",
    "caption": "Bãi đất phẳng rộng rãi, xe cont 15.5m quay đầu thoải mái và tổ chức sang tải sang xe 10T."
  },
  {
    "kind": "video",
    "file": "hinh-anh/Bãi Nhà khách bộ Quốc Phòng/1793336370254_5150800829646320375_g3794004449775197483.mp4",
    "tag": "🎬 Video Thực Địa 3",
    "title": "[Video] Hành Trình Khảo Sát Bãi Sau BQP Sa Pa",
    "caption": "Video hành trình ô tô kiểm tra độ dốc, cua và mặt đường trước khi xe cont tiến vào bãi trung chuyển."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Công trình Bảng Mòng/1793340722309_5150800829646320375_g3794004449775197483_900ce8ac17503a0cee75aa1da3499eb2.jpg",
    "tag": "🏗️ Dốc Vào Bản",
    "title": "Đường Dốc Bê Tông Vào Công Trình Bản Mòng",
    "caption": "Tuyến dốc núi có hộ lan mềm, cua gấp chỉ cho phép xe tải dưới 10T lưu thông an toàn trong ca đêm."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Công trình Bảng Mòng/1793340722355_5150800829646320375_g3794004449775197483_28dfb30388838f1ea5fcd9df7419208f.jpg",
    "tag": "🏗️ Cẩu Tháp Dự Án",
    "title": "Cần Cẩu Tháp Hiện Trường \"a CTX project\"",
    "caption": "Cần cẩu tháp hiện trường và bãi tập kết vật tư sẵn sàng tiếp nhận thiết bị từ xe tải 10T tăng bo."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Công trình Bảng Mòng/1793340722372_5150800829646320375_g3794004449775197483_6aca1246eefba3981cfe6677de793c5f.jpg",
    "tag": "🏗️ Điểm Đích Dự Án",
    "title": "Toàn Cảnh Tổ Hợp Khu Vui Chơi CTX Bản Mòng",
    "caption": "Các dãy villa mái xanh đặc trưng và cần cẩu tháp vươn cao giữa thung lũng Bản Mòng, Sa Pa."
  },
  {
    "kind": "image",
    "file": "hinh-anh/Ảnh cấm đường/1793411900628_5150800829646320375_g3794004449775197483_479863bde70bbc361f4aa830079a309e.jpg",
    "tag": "⛔ Biển Cấm Thực Tế",
    "title": "Biển Cấm Tải 10T & Cấm Giờ Tại 042 Thạch Sơn",
    "caption": "Căn cứ pháp lý gốc: Biển tròn cấm xe tải >10T, biển phụ cấm 6h-23h và cấm ban ngày cuối tuần."
  }
];

module.exports = { settings, info, quote, phases, shipments, cars, media };
