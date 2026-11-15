/* Sinh file database/02_du_lieu_mau.sql từ dữ liệu mẫu (du-lieu-mau.js).
   Chạy: node tools/tao-du-lieu-mau.js   (mật khẩu mẫu của mọi tài khoản: 123456) */
const fs = require('fs');
const path = require('path');
const { buildSeed } = require('./du-lieu-mau');
const { bamMatKhau } = require('../src/tien-ich');

const s = buildSeed();
const out = [];
const v = x => x === null || x === undefined || x === '' ? 'NULL'
  : typeof x === 'number' ? String(x) : typeof x === 'boolean' ? (x ? '1' : '0') : `N'${String(x).replace(/'/g, "''")}'`;
const ins = (bang, obj) => out.push(`INSERT INTO ${bang} (${Object.keys(obj).join(', ')}) VALUES (${Object.values(obj).map(v).join(', ')});`);
const ma = (tt, id) => tt + String(id).padStart(4, '0');
const phongMa = id => ma('PH', id);
const tdn = x => x === 'Chủ trọ' ? 'chutro' : x;

out.push('/* 02_du_lieu_mau.sql – Dữ liệu mẫu giống Figma (sinh tự động bằng tools/tao-du-lieu-mau.js)',
  '   Mật khẩu mẫu của mọi tài khoản: 123456 (đã băm). Chạy lại file này để đưa dữ liệu về ban đầu. */',
  'USE QLPhongTro;', 'GO');
['ThongBao', 'ChiSoDienNuoc', 'LichSuHenTra', 'LanThanhToan', 'PhieuThu', 'ThanhLyHopDong', 'LichSuGiaHan', 'HopDong',
  'NguoiOCung', 'NguoiLienHe', 'NguoiThue', 'Phong', 'NhanVien', 'ChuTro', 'TaiKhoan'].forEach(b => out.push(`DELETE FROM ${b};`));

/* Tài khoản */
const mk = bamMatKhau('123456');
ins('TaiKhoan', { TenDangNhap: 'chutro', MatKhau: mk, VaiTro: 'Chủ trọ', TrangThai: 'Hoạt động' });
s.nhanVien.forEach(n => ins('TaiKhoan', { TenDangNhap: n.ma, MatKhau: mk, VaiTro: 'Nhân viên', TrangThai: n.trangThai === 'Đã nghỉ việc' ? 'Bị khoá' : 'Hoạt động' }));
s.nguoiThue.forEach(n => ins('TaiKhoan', { TenDangNhap: n.ma, MatKhau: mk, VaiTro: 'Người thuê', TrangThai: 'Hoạt động' }));
ins('ChuTro', { MaChuTro: 'CT0001', HoTen: 'Hoàng Hậu', SDT: '0905000001', NganHang: s.caiDat.nganHang, SoTaiKhoan: s.caiDat.soTaiKhoan,
  TenChuTaiKhoan: s.caiDat.chuTaiKhoan, TenDangNhap: 'chutro' });
s.nhanVien.forEach(n => ins('NhanVien', { MaNV: n.ma, HoTen: n.hoTen, CCCD: n.cccd, SDT: n.sdt, TrangThai: n.trangThai, GhiChu: n.ghiChu, TenDangNhap: n.ma }));

/* Phòng */
s.phong.forEach(p => ins('Phong', { MaPhong: phongMa(p.id), SoPhong: p.soPhong, LoaiPhong: p.loaiPhong, DienTich: p.dienTich, GiaThue: p.giaThue,
  SucChuaToiDa: p.sucChua, TrangThai: p.trangThai, GhiChu: p.ghiChu, DaXoa: p.daXoa }));

/* Người thuê + người liên hệ + người ở cùng */
let soOC = 0;
s.nguoiThue.forEach(n => {
  ins('NguoiThue', { MaNT: n.ma, HoTen: n.hoTen, CCCD: n.cccd, SDT: n.sdt, TrangThai: n.trangThai, MaPhongDuKien: phongMa(n.phongId),
    NgayDuKienNhanPhong: n.ngayDuKienNhan, GhiChu: n.ghiChu, TenDangNhap: n.ma });
  ins('NguoiLienHe', { MaNLH: ma('LH', n.id), MaNT: n.ma, HoTen: n.lienHe.hoTen, SDT: n.lienHe.sdt, QuanHe: n.lienHe.quanHe });
  n.nguoiOCung.forEach(o => ins('NguoiOCung', { MaNOC: ma('OC', ++soOC), MaNT: n.ma, HoTen: o.hoTen, CCCD: o.cccd, SDT: o.sdt,
    ChuaCoCCCD: o.chuaCoCCCD, TrangThai: o.trangThai, NgayChuyenDi: o.ngayChuyenDi }));
});

/* Hợp đồng + thanh lý */
const ntMa = id => s.nguoiThue.find(n => n.id === id).ma;
let soTL = 0;
s.hopDong.forEach(h => {
  ins('HopDong', { MaHD: ma('HD', h.id), MaNT: ntMa(h.nguoiThueId), MaPhong: phongMa(h.phongId), GiaThue: h.giaThue, TienDien: h.tienDien,
    TienNuoc: h.tienNuoc, PhiWifi: h.phiWifi, PhiVeSinh: h.phiVeSinh, TienCoc: h.tienCoc, NgayBatDau: h.ngayBatDau, NgayKetThuc: h.ngayKetThuc,
    NgayDenHanThanhToan: h.ngayDenHan, AnhHopDong: 'minh-hoa:' + h.tenTepScan, NgayTraPhongDuKien: h.ngayTraDuKien, TrangThai: h.trangThai });
  if (h.thanhLy) {
    const t = h.thanhLy;
    ins('ThanhLyHopDong', { MaTL: ma('TL', ++soTL), MaHD: ma('HD', h.id), NgayTraPhong: t.ngayTra, LyDoChuyenDi: t.lyDo, TinhTrangBanGiao: t.tinhTrang,
      SoTienKhauTru: t.khauTru, LyDoKhauTru: t.lyDoKhauTru, SoTienCocHoan: t.tienCocHoan, SoTienVuotCoc: t.vuotCoc,
      KetQuaThanhLy: t.vuotCoc > 0 ? 'Khấu trừ vượt tiền cọc' : 'Hoàn cọc' });
  }
});

/* Phiếu thu + lần thanh toán + lịch sử hẹn trả */
let soHT = 0;
s.phieuThu.forEach(p => {
  const tong = p.tienPhong + p.tienDien + p.tienNuoc + p.phiWifi + p.phiVeSinh;
  const da = p.lanThanhToan.filter(l => l.trangThai === 'Đã xác nhận').reduce((a, l) => a + l.soTien, 0);
  ins('PhieuThu', { MaPT: ma('PT', p.id), MaHD: ma('HD', p.hopDongId), KyThanhToan: p.ky, NgayDenHan: p.hanThanhToan, TienPhong: p.tienPhong,
    TienDien: p.tienDien, TienNuoc: p.tienNuoc, PhiWifi: p.phiWifi, PhiVeSinh: p.phiVeSinh, SoTienDaNhan: da,
    TrangThaiThanhToan: da <= 0 ? 'Chưa thanh toán' : da < tong ? 'Còn nợ' : 'Đã thanh toán đủ', NgayHenTra: p.ngayHenTra, SoLanHenLai: p.soLanHenLai });
  p.lanThanhToan.forEach(l => ins('LanThanhToan', { MaLTT: ma('TT', l.id), MaPT: ma('PT', p.id), NgayThanhToan: `${l.ngay}T${l.gio}:00`, SoTien: l.soTien,
    PhuongThuc: l.phuongThuc, TrangThaiXacNhan: l.trangThai, NguoiThucHien: l.nguoiThucHien,
    NguoiGhiNhan: l.trangThai === 'Chờ xác nhận' ? null : 'chutro', AnhMinhChung: l.minhChung, LyDoTuChoi: l.lyDoTuChoi }));
  let truoc = p.hanThanhToan;
  p.lichSuHenTra.forEach(h => {
    ins('LichSuHenTra', { MaHT: ma('HT', ++soHT), MaPT: ma('PT', p.id), NgayHenTraTruoc: truoc, NgayHenTraMoi: h.ngay, LyDo: h.lyDo,
      SoTienConThieu: tong - da, NgayGhiNhan: h.ngayGhi });
    truoc = h.ngay;
  });
});

/* Chỉ số điện nước */
s.chiSo.forEach(c => { const [th, nam] = c.thang.split('/').map(Number);
  ins('ChiSoDienNuoc', { MaCS: ma('CS', c.id), MaPhong: phongMa(c.phongId), Thang: th, Nam: nam, ChiSoDienCu: c.dienCu, ChiSoDienMoi: c.dienMoi,
    ChiSoNuocCu: c.nuocCu, ChiSoNuocMoi: c.nuocMoi, NguoiGhi: tdn(c.nguoiGhi) }); });

/* Thông báo */
s.thongBao.forEach(t => ins('ThongBao', { MaTB: ma('TB', t.id), TenDangNhap: t.den === 'CHU_TRO' ? 'chutro' : ntMa(Number(t.den.slice(3))),
  LoaiThongBao: t.den === 'CHU_TRO' ? 'Thanh toán chờ xác nhận' : 'Nhắc hạn thanh toán', NoiDung: t.noiDung, MaDoiTuong: null,
  NgayTao: t.ngay + 'T08:00:00', DaDoc: t.daDoc }));
out.push('GO', '');

fs.writeFileSync(path.join(__dirname, '..', 'database', '02_du_lieu_mau.sql'), out.join('\n'));
console.log('Đã tạo database/02_du_lieu_mau.sql:', out.length, 'dòng');
