/* =====================================================================
   01_tao_csdl.sql – Tạo cơ sở dữ liệu QLPhongTro trên SQL Server
   Theo mục 6.3 "Thiết kế vật lý của cơ sở dữ liệu" (Bảng 40 – Bảng 54).
   Khác báo cáo 3 điểm (có ghi chú [*] tại cột):
     [*1] TaiKhoan.MatKhau VARCHAR(100): lưu mật khẩu đã băm (scrypt), không lưu mật khẩu thật.
     [*2] NguoiOCung.NgayChuyenDi DATE: giữ lịch sử người ở cùng đã chuyển đi (BR-UC3.3-03).
     [*3] LanThanhToan.NgayThanhToan DATETIME: lưu cả giờ để sắp xếp lần thanh toán mới nhất.
   Chạy trong SSMS: mở file -> Execute (F5). Hoặc: npm run tao-csdl
   ===================================================================== */
IF DB_ID(N'QLPhongTro') IS NULL CREATE DATABASE QLPhongTro;
GO
USE QLPhongTro;
GO

/* Xoá bảng cũ (nếu chạy lại) – theo thứ tự ngược khoá ngoại */
IF OBJECT_ID(N'ThongBao') IS NOT NULL DROP TABLE ThongBao;
IF OBJECT_ID(N'ChiSoDienNuoc') IS NOT NULL DROP TABLE ChiSoDienNuoc;
IF OBJECT_ID(N'LichSuHenTra') IS NOT NULL DROP TABLE LichSuHenTra;
IF OBJECT_ID(N'LanThanhToan') IS NOT NULL DROP TABLE LanThanhToan;
IF OBJECT_ID(N'PhieuThu') IS NOT NULL DROP TABLE PhieuThu;
IF OBJECT_ID(N'ThanhLyHopDong') IS NOT NULL DROP TABLE ThanhLyHopDong;
IF OBJECT_ID(N'LichSuGiaHan') IS NOT NULL DROP TABLE LichSuGiaHan;
IF OBJECT_ID(N'HopDong') IS NOT NULL DROP TABLE HopDong;
IF OBJECT_ID(N'NguoiOCung') IS NOT NULL DROP TABLE NguoiOCung;
IF OBJECT_ID(N'NguoiLienHe') IS NOT NULL DROP TABLE NguoiLienHe;
IF OBJECT_ID(N'NguoiThue') IS NOT NULL DROP TABLE NguoiThue;
IF OBJECT_ID(N'Phong') IS NOT NULL DROP TABLE Phong;
IF OBJECT_ID(N'NhanVien') IS NOT NULL DROP TABLE NhanVien;
IF OBJECT_ID(N'ChuTro') IS NOT NULL DROP TABLE ChuTro;
IF OBJECT_ID(N'TaiKhoan') IS NOT NULL DROP TABLE TaiKhoan;
GO

/* Bảng 40 – TaiKhoan */
CREATE TABLE TaiKhoan (
  TenDangNhap   CHAR(10)      NOT NULL PRIMARY KEY,          -- Mã NV hoặc mã người thuê
  MatKhau       VARCHAR(100)  NOT NULL,                      -- [*1] chuỗi băm "muối:băm"
  VaiTro        NVARCHAR(20)  NOT NULL CHECK (VaiTro IN (N'Chủ trọ', N'Nhân viên', N'Người thuê')),
  TrangThai     NVARCHAR(20)  NOT NULL DEFAULT N'Hoạt động' CHECK (TrangThai IN (N'Hoạt động', N'Bị khoá'))
);

/* Bảng 41 – ChuTro */
CREATE TABLE ChuTro (
  MaChuTro        CHAR(10)      NOT NULL PRIMARY KEY,
  HoTen           NVARCHAR(50)  NOT NULL,
  SDT             CHAR(10),
  NganHang        NVARCHAR(50),
  SoTaiKhoan      CHAR(20),
  TenChuTaiKhoan  NVARCHAR(50),
  TenDangNhap     CHAR(10)      NOT NULL REFERENCES TaiKhoan(TenDangNhap)
);

/* Bảng 42 – NhanVien */
CREATE TABLE NhanVien (
  MaNV          CHAR(10)      NOT NULL PRIMARY KEY,          -- NV0001, NV0002...
  HoTen         NVARCHAR(50)  NOT NULL,
  CCCD          CHAR(12)      NOT NULL UNIQUE,
  SDT           CHAR(10)      NOT NULL,
  TrangThai     NVARCHAR(20)  NOT NULL CHECK (TrangThai IN (N'Đang làm việc', N'Đã nghỉ việc')),
  GhiChu        NVARCHAR(255),
  TenDangNhap   CHAR(10)      REFERENCES TaiKhoan(TenDangNhap)
);

/* Bảng 43 – Phong */
CREATE TABLE Phong (
  MaPhong       CHAR(10)      NOT NULL PRIMARY KEY,
  SoPhong       NVARCHAR(10)  NOT NULL UNIQUE,
  LoaiPhong     NVARCHAR(50)  NOT NULL,
  DienTich      FLOAT         NOT NULL CHECK (DienTich > 0),
  GiaThue       MONEY         NOT NULL CHECK (GiaThue > 0),
  SucChuaToiDa  INT           NOT NULL CHECK (SucChuaToiDa > 0),
  TrangThai     NVARCHAR(20)  NOT NULL CHECK (TrangThai IN (N'Đang ở', N'Sắp trống', N'Trống')),
  GhiChu        NVARCHAR(255),
  DaXoa         BIT           NOT NULL DEFAULT 0
);

/* Bảng 44 – NguoiThue */
CREATE TABLE NguoiThue (
  MaNT                 CHAR(10)      NOT NULL PRIMARY KEY,   -- NT0001, NT0002...
  HoTen                NVARCHAR(50)  NOT NULL,
  CCCD                 CHAR(12)      NOT NULL UNIQUE,
  SDT                  CHAR(10)      NOT NULL,
  TrangThai            NVARCHAR(20)  NOT NULL CHECK (TrangThai IN (N'Dự kiến thuê', N'Đang thuê', N'Đã trả phòng')),
  MaPhongDuKien        CHAR(10)      REFERENCES Phong(MaPhong),   -- phòng giữ chỗ / đang ở
  NgayDuKienNhanPhong  DATE,
  GhiChu               NVARCHAR(255),
  TenDangNhap          CHAR(10)      REFERENCES TaiKhoan(TenDangNhap)
);

/* Bảng 45 – NguoiLienHe */
CREATE TABLE NguoiLienHe (
  MaNLH   CHAR(10)      NOT NULL PRIMARY KEY,
  MaNT    CHAR(10)      NOT NULL REFERENCES NguoiThue(MaNT) ON DELETE CASCADE,
  HoTen   NVARCHAR(50)  NOT NULL,
  SDT     CHAR(10)      NOT NULL,
  QuanHe  NVARCHAR(20)  NOT NULL
);

/* Bảng 46 – NguoiOCung */
CREATE TABLE NguoiOCung (
  MaNOC         CHAR(10)      NOT NULL PRIMARY KEY,
  MaNT          CHAR(10)      NOT NULL REFERENCES NguoiThue(MaNT) ON DELETE CASCADE,
  HoTen         NVARCHAR(50)  NOT NULL,
  CCCD          CHAR(12),
  SDT           CHAR(10),
  ChuaCoCCCD    BIT           NOT NULL DEFAULT 0,
  TrangThai     NVARCHAR(20)  NOT NULL CHECK (TrangThai IN (N'Đang ở', N'Đã chuyển đi')),
  NgayChuyenDi  DATE                                         -- [*2]
);

/* Bảng 47 – HopDong */
CREATE TABLE HopDong (
  MaHD                 CHAR(10)      NOT NULL PRIMARY KEY,
  MaNT                 CHAR(10)      NOT NULL REFERENCES NguoiThue(MaNT),
  MaPhong              CHAR(10)      NOT NULL REFERENCES Phong(MaPhong),
  GiaThue              MONEY         NOT NULL CHECK (GiaThue >= 0),
  TienDien             MONEY         NOT NULL CHECK (TienDien >= 0),
  TienNuoc             MONEY         NOT NULL CHECK (TienNuoc >= 0),
  PhiWifi              MONEY         NOT NULL CHECK (PhiWifi >= 0),
  PhiVeSinh            MONEY         NOT NULL CHECK (PhiVeSinh >= 0),
  TienCoc              MONEY         NOT NULL CHECK (TienCoc >= 0),
  NgayBatDau           DATE          NOT NULL,
  NgayKetThuc          DATE          NOT NULL,
  NgayDenHanThanhToan  INT           NOT NULL CHECK (NgayDenHanThanhToan BETWEEN 1 AND 31),
  AnhHopDong           NVARCHAR(255),
  NgayTraPhongDuKien   DATE,
  TrangThai            NVARCHAR(20)  NOT NULL CHECK (TrangThai IN (N'Chờ nhận phòng', N'Đang hiệu lực', N'Đã thanh lý')),
  CHECK (NgayKetThuc > NgayBatDau)
);

/* Bảng 48 – LichSuGiaHan */
CREATE TABLE LichSuGiaHan (
  MaGH            CHAR(10)  NOT NULL PRIMARY KEY,
  MaHD            CHAR(10)  NOT NULL REFERENCES HopDong(MaHD),
  NgayGiaHan      DATE      NOT NULL,
  NgayKetThucCu   DATE      NOT NULL,
  NgayKetThucMoi  DATE      NOT NULL
);

/* Bảng 49 – ThanhLyHopDong */
CREATE TABLE ThanhLyHopDong (
  MaTL              CHAR(10)       NOT NULL PRIMARY KEY,
  MaHD              CHAR(10)       NOT NULL UNIQUE REFERENCES HopDong(MaHD),
  NgayTraPhong      DATE           NOT NULL,
  LyDoChuyenDi      NVARCHAR(255)  NOT NULL,
  TinhTrangBanGiao  NVARCHAR(255),
  SoTienKhauTru     MONEY          NOT NULL DEFAULT 0,
  LyDoKhauTru       NVARCHAR(255),
  SoTienCocHoan     MONEY          NOT NULL DEFAULT 0,
  SoTienVuotCoc     MONEY          NOT NULL DEFAULT 0,
  KetQuaThanhLy     NVARCHAR(100)
);

/* Bảng 50 – PhieuThu */
CREATE TABLE PhieuThu (
  MaPT                CHAR(10)      NOT NULL PRIMARY KEY,
  MaHD                CHAR(10)      NOT NULL REFERENCES HopDong(MaHD),
  KyThanhToan         CHAR(7)       NOT NULL,                -- "10/2026"
  NgayDenHan          DATE          NOT NULL,
  TienPhong           MONEY         NOT NULL,
  TienDien            MONEY         NOT NULL,
  TienNuoc            MONEY         NOT NULL,
  PhiWifi             MONEY         NOT NULL,
  PhiVeSinh           MONEY         NOT NULL,
  SoTienDaNhan        MONEY         NOT NULL DEFAULT 0,
  TrangThaiThanhToan  NVARCHAR(20)  NOT NULL DEFAULT N'Chưa thanh toán'
                      CHECK (TrangThaiThanhToan IN (N'Chưa thanh toán', N'Còn nợ', N'Đã thanh toán đủ')),
  NgayHenTra          DATE,
  SoLanHenLai         INT           NOT NULL DEFAULT 0 CHECK (SoLanHenLai BETWEEN 0 AND 2),
  UNIQUE (MaHD, KyThanhToan)                                 -- mỗi hợp đồng 1 phiếu thu / kỳ
);

/* Bảng 51 – LanThanhToan */
CREATE TABLE LanThanhToan (
  MaLTT             CHAR(10)       NOT NULL PRIMARY KEY,
  MaPT              CHAR(10)       NOT NULL REFERENCES PhieuThu(MaPT),
  NgayThanhToan     DATETIME       NOT NULL,                 -- [*3]
  SoTien            MONEY          NOT NULL CHECK (SoTien > 0),
  PhuongThuc        NVARCHAR(20)   NOT NULL CHECK (PhuongThuc IN (N'Tiền mặt', N'Chuyển khoản')),
  TrangThaiXacNhan  NVARCHAR(20)   NOT NULL CHECK (TrangThaiXacNhan IN (N'Chờ xác nhận', N'Đã xác nhận', N'Đã từ chối')),
  NguoiThucHien     NVARCHAR(50)   NOT NULL,
  NguoiGhiNhan      CHAR(10)       REFERENCES TaiKhoan(TenDangNhap) ON DELETE SET NULL,
  AnhMinhChung      NVARCHAR(255),
  LyDoTuChoi        NVARCHAR(255)
);

/* Bảng 52 – LichSuHenTra */
CREATE TABLE LichSuHenTra (
  MaHT             CHAR(10)       NOT NULL PRIMARY KEY,
  MaPT             CHAR(10)       NOT NULL REFERENCES PhieuThu(MaPT),
  NgayHenTraTruoc  DATE,
  NgayHenTraMoi    DATE           NOT NULL,
  LyDo             NVARCHAR(255),
  SoTienConThieu   MONEY          NOT NULL,
  NgayGhiNhan      DATE           NOT NULL
);

/* Bảng 53 – ChiSoDienNuoc */
CREATE TABLE ChiSoDienNuoc (
  MaCS          CHAR(10)  NOT NULL PRIMARY KEY,
  MaPhong       CHAR(10)  NOT NULL REFERENCES Phong(MaPhong),
  Thang         INT       NOT NULL CHECK (Thang BETWEEN 1 AND 12),
  Nam           INT       NOT NULL,
  ChiSoDienCu   INT       NOT NULL CHECK (ChiSoDienCu >= 0),
  ChiSoDienMoi  INT       NOT NULL,
  ChiSoNuocCu   INT       NOT NULL CHECK (ChiSoNuocCu >= 0),
  ChiSoNuocMoi  INT       NOT NULL,
  NguoiGhi      CHAR(10)  REFERENCES TaiKhoan(TenDangNhap) ON DELETE SET NULL,
  UNIQUE (MaPhong, Thang, Nam),                              -- mỗi phòng 1 bản ghi / tháng
  CHECK (ChiSoDienMoi >= ChiSoDienCu AND ChiSoNuocMoi >= ChiSoNuocCu)
);

/* Bảng 54 – ThongBao */
CREATE TABLE ThongBao (
  MaTB          CHAR(10)       NOT NULL PRIMARY KEY,
  TenDangNhap   CHAR(10)       NOT NULL REFERENCES TaiKhoan(TenDangNhap) ON DELETE CASCADE,
  LoaiThongBao  NVARCHAR(50)   NOT NULL,
  NoiDung       NVARCHAR(255)  NOT NULL,
  MaDoiTuong    CHAR(10),
  NgayTao       DATETIME       NOT NULL,
  DaDoc         BIT            NOT NULL DEFAULT 0
);
GO
