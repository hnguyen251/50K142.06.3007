# Backend – Hệ thống quản lý cho thuê phòng trọ (Nhà trọ Bác Hậu)

Node.js + Express + SQL Server. Backend vừa cung cấp API (`/api/...`) vừa phục vụ luôn giao diện trong thư mục `../frontend`,
nên chỉ cần chạy **một** máy chủ rồi mở `http://localhost:3000`.

```
QLPT/
├─ frontend/                 Giao diện HTML/CSS/JS (giống Figma)
└─ backend/
   ├─ database/
   │  ├─ 01_tao_csdl.sql     Tạo CSDL QLPhongTro + 15 bảng (theo Bảng 40–54 trong báo cáo)
   │  └─ 02_du_lieu_mau.sql  Dữ liệu mẫu giống Figma (mật khẩu mọi tài khoản: 123456, đã băm)
   ├─ src/
   │  ├─ server.js           Khởi động máy chủ, gắn các API, xử lý lỗi chung
   │  ├─ db.js               Kết nối SQL Server, hàm query() và tx() (giao dịch)
   │  ├─ phien.js            Phiên đăng nhập (cookie) + phân quyền theo vai trò
   │  ├─ du-lieu.js          Đọc CSDL, đổi sang dạng giao diện dùng, lọc theo vai trò
   │  ├─ tien-ich.js         Kiểm tra dữ liệu, băm mật khẩu, lưu ảnh, gửi thông báo
   │  ├─ tu-dong.js          Tự tạo phiếu thu mỗi kỳ, nhắc hạn thanh toán, nhắc HĐ sắp hết hạn
   │  └─ routes/             API theo từng use case
   ├─ tools/                 Script tạo CSDL và sinh dữ liệu mẫu
   ├─ uploads/               Ảnh hợp đồng scan, ảnh minh chứng chuyển khoản
   ├─ .env.example           Mẫu cấu hình
   └─ package.json
```

## 1. Cài đặt (làm 1 lần)

1. **Node.js** bản LTS (18 trở lên): https://nodejs.org
2. **SQL Server 2022 Express** và **SQL Server Management Studio (SSMS)**.
3. Cho phép đăng nhập bằng tài khoản `sa` (thư viện kết nối dùng tài khoản SQL, không dùng Windows):
   - SSMS → chuột phải tên máy chủ → *Properties* → *Security* → chọn **SQL Server and Windows Authentication mode**.
   - *Security* → *Logins* → `sa` → đặt mật khẩu, tab *Status* chọn **Login: Enabled**.
4. Bật cổng TCP 1433: mở **SQL Server Configuration Manager** → *SQL Server Network Configuration* → *Protocols for SQLEXPRESS*
   → **TCP/IP: Enabled** → *Properties* → tab *IP Addresses* → mục *IPAll*: xoá *TCP Dynamic Ports*, đặt **TCP Port = 1433**.
   Sau đó *SQL Server Services* → chuột phải **SQL Server (SQLEXPRESS)** → *Restart*.

## 2. Chạy dự án

```bash
cd backend
copy .env.example .env        # macOS/Linux: cp .env.example .env  – rồi sửa DB_PASSWORD cho đúng mật khẩu sa
npm install                   # cài express, mssql
npm run tao-csdl              # tạo CSDL + bảng + dữ liệu mẫu (hoặc mở 2 file trong database/ bằng SSMS rồi Execute)
npm start                     # máy chủ chạy ở http://localhost:3000
```

Mở trình duyệt: **http://localhost:3000** (không mở file HTML trực tiếp, vì trang cần gọi API).

| Vai trò | Tên đăng nhập | Mật khẩu |
|---|---|---|
| Chủ trọ | `chutro` | `123456` |
| Nhân viên | `NV0001` (NV0004 đã nghỉ việc → bị khoá) | `123456` |
| Người thuê | `NT0003`, `NT0001`, `NT0006`, `NT0008`… | `123456` |

Đưa dữ liệu về như ban đầu: mở `http://localhost:3000/index.html?reset=1` (cần `CHO_PHEP_KHOI_TAO=1` trong `.env`)
hoặc chạy lại `npm run tao-csdl`.

Lỗi thường gặp:
- *Failed to connect to localhost:1433* → chưa bật TCP/IP hoặc chưa Restart dịch vụ (bước 4).
- *Login failed for user 'sa'* → sai mật khẩu trong `.env` hoặc chưa bật chế độ đăng nhập SQL (bước 3).

## 3. Danh sách API

Mọi API nhận/trả JSON. Lỗi nghiệp vụ trả mã 400 dạng `{ "loi": "câu thông báo đúng đặc tả", "truong": "ô bị lỗi" }`.

| Use case | Phương thức & đường dẫn | Vai trò |
|---|---|---|
| UC1 Đăng nhập | `POST /api/dang-nhap` | Tất cả |
| Dữ liệu cho giao diện | `GET /api/du-lieu` (lọc theo vai trò) | Đã đăng nhập |
| Đánh dấu đã đọc thông báo | `POST /api/thong-bao/da-doc` | Đã đăng nhập |
| UC2.3 Tạo phòng | `POST /api/phong` | Chủ trọ |
| UC2.4 Sửa phòng | `PUT /api/phong/:id` | Chủ trọ |
| UC2.5 Xoá phòng (xoá mềm) | `DELETE /api/phong/:id` | Chủ trọ |
| UC2.2 Nhận phòng / Báo trả / Huỷ báo trả | `POST /api/phong/:id/nhan-phong`, `/bao-tra`, `/huy-bao-tra` | Chủ trọ |
| UC3.2 Tạo người thuê (cấp tài khoản) | `POST /api/nguoi-thue/kiem-tra-cccd`, `POST /api/nguoi-thue` | Chủ trọ |
| UC3.3 Sửa người thuê | `PUT /api/nguoi-thue/:id` | Chủ trọ |
| UC4.2 Lập hợp đồng | `POST /api/hop-dong` | Chủ trọ |
| UC4.3 Gia hạn hợp đồng | `POST /api/hop-dong/:id/gia-han` | Chủ trọ |
| UC4.4 Thanh lý hợp đồng | `POST /api/hop-dong/:id/thanh-ly` | Chủ trọ |
| UC5.2 Xác nhận / từ chối thanh toán | `POST /api/phieu-thu/:id/xac-nhan`, `POST /api/lan-thanh-toan/:id/tu-choi` | Chủ trọ |
| UC5.3 Gia hạn công nợ | `POST /api/phieu-thu/:id/gia-han` | Chủ trọ |
| UC6.2–6.4 Nhân viên | `POST /api/nhan-vien/kiem-tra-cccd`, `POST /api/nhan-vien`, `PUT/DELETE /api/nhan-vien/:id` | Chủ trọ |
| UC8.1 Ghi chỉ số điện nước | `POST /api/chi-so` | Chủ trọ, Nhân viên |
| UC8.2 Cập nhật phí dịch vụ | `PUT /api/hop-dong/:id/phi-dich-vu` | Chủ trọ, Nhân viên |
| UC10 Gửi thanh toán | `POST /api/phieu-thu/:id/thanh-toan` | Người thuê |

Các use case chỉ xem (UC7 báo cáo, UC9 thông tin thuê, danh sách, chi tiết) đọc từ `GET /api/du-lieu`.

## 4. Bảo mật & quy tắc phía máy chủ

- Mật khẩu chỉ lưu dạng băm (scrypt + muối); mật khẩu 8 ký tự ngẫu nhiên chỉ trả về 1 lần khi tạo tài khoản.
- Phiên đăng nhập bằng cookie HttpOnly; mỗi API kiểm tra vai trò. Tài khoản bị khoá (nhân viên nghỉ việc) mất phiên ngay.
- Người thuê chỉ nhận được dữ liệu và chỉ thanh toán được phiếu thu của chính mình.
- Mọi quy tắc nghiệp vụ trong đặc tả được kiểm tra lại ở máy chủ (không tin dữ liệu từ trình duyệt), các thao tác nhiều bảng
  chạy trong giao dịch (lỗi giữa chừng thì huỷ toàn bộ).
- Câu lệnh SQL dùng tham số `@ten`, không ghép chuỗi → chống SQL injection.

## 5. Khác biệt so với thiết kế CSDL trong báo cáo

| Bảng | Báo cáo | Backend | Lý do |
|---|---|---|---|
| TaiKhoan.MatKhau (Bảng 40) | VARCHAR(20) | VARCHAR(100) | Lưu mật khẩu đã băm, không lưu mật khẩu thật |
| NguoiOCung (Bảng 46) | – | thêm `NgayChuyenDi DATE` | Giữ lịch sử người ở cùng đã chuyển đi (BR-UC3.3-03) |
| LanThanhToan.NgayThanhToan (Bảng 51) | DATE | DATETIME | Cần giờ để sắp xếp lần thanh toán mới nhất |

Nên cập nhật 3 dòng này trong mục 6.3 của báo cáo cho khớp.

## 6. Việc hệ thống tự chạy

Đặt `TU_DONG=1` trong `.env` để bật (mặc định tắt cho dữ liệu demo giống Figma). Khi bật, lúc khởi động và mỗi giờ:
tạo phiếu thu kỳ hiện tại cho mọi hợp đồng "Đang hiệu lực" (BR-UC5.1-01), nhắc người thuê còn 3 ngày đến hạn,
nhắc Chủ trọ hợp đồng còn ≤ 5 ngày hết hạn. Mỗi việc chỉ làm một lần (có kiểm tra trước khi tạo).
