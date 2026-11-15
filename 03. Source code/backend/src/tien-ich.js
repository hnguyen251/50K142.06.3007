/* =========================================================
   tien-ich.js – Hàm dùng chung cho các API
   ========================================================= */
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { query, maMoi } = require('./db');

/* ---------- Lỗi nghiệp vụ: trả về { loi, truong } cho giao diện hiển thị ---------- */
class LoiNghiepVu extends Error {
  constructor(thongBao, truong, ma = 400) { super(thongBao); this.truong = truong; this.ma = ma; }
}
const loi = (thongBao, truong, ma) => { throw new LoiNghiepVu(thongBao, truong, ma); };

/* Bọc hàm xử lý async để lỗi tự chuyển tới middleware xử lý lỗi */
const bat = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/* ---------- Ngày giờ (theo giờ máy chủ) ---------- */
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const homNay = () => toISO(new Date());
const bayGio = () => { const d = new Date(); return `${toISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };
const kyHienTai = () => { const d = new Date(); return pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
const laNgay = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !isNaN(new Date(s + 'T00:00:00'));
const congNgay = (iso, n) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return toISO(d); };
const soNgay = (a, b) => Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000);
const fmtNgay = iso => iso ? iso.slice(0, 10).split('-').reverse().join('/') : '';
const fmtTien = n => Number(n || 0).toLocaleString('vi-VN').replace(/,/g, '.') + ' đ';

/* ---------- Kiểm tra dữ liệu nhập ---------- */
const RE_CCCD = /^\d{12}$/, RE_SDT = /^0\d{9}$/;
const chuoi = v => (v === undefined || v === null ? '' : String(v)).trim();
const batBuoc = (v, truong) => { if (!chuoi(v)) loi('Không được để trống!', truong); return chuoi(v); };
const soTien = v => (typeof v === 'number' ? v : Number(String(v).replace(/\./g, '').replace(/\s|đ/g, '')));
const boDau = s => chuoi(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

/* ---------- Mật khẩu: băm bằng scrypt (có muối), không lưu mật khẩu thật ---------- */
function bamMatKhau(mk) {
  const muoi = crypto.randomBytes(8).toString('hex');
  return muoi + ':' + crypto.scryptSync(mk, muoi, 32).toString('hex');
}
function kiemMatKhau(mk, daBam) {
  const [muoi, bam] = String(daBam || '').split(':');
  if (!muoi || !bam) return false;
  const a = crypto.scryptSync(mk, muoi, 32), b = Buffer.from(bam, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
/* Mật khẩu 8 ký tự ngẫu nhiên (bỏ các ký tự dễ nhầm 0/O, 1/l/I) */
function matKhauNgauNhien() {
  const c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(8), b => c[b % c.length]).join('');
}

/* ---------- Vai trò: tên lưu trong CSDL <-> mã dùng trong code ---------- */
const VAI_TRO = { 'Chủ trọ': 'CHU_TRO', 'Nhân viên': 'NHAN_VIEN', 'Người thuê': 'NGUOI_THUE' };
const TEN_VAI_TRO = { CHU_TRO: 'Chủ trọ', NHAN_VIEN: 'Nhân viên', NGUOI_THUE: 'Người thuê' };

/* Mã dạng NT0003 -> id số 3 (giao diện dùng id số trên đường dẫn ?id=3) */
const soCuaMa = ma => (ma ? Number(String(ma).replace(/^\D+/, '')) : null);
const maCuaSo = (tienTo, id) => tienTo + String(Number(id)).padStart(4, '0');

/* ---------- Lưu ảnh tải lên (ảnh hợp đồng, minh chứng) ----------
   Giao diện gửi ảnh dạng chuỗi base64 (data:image/png;base64,...). Chỉ nhận JPG/PNG, tối đa 5 MB. */
const THU_MUC_ANH = path.join(__dirname, '..', 'uploads');
function luuAnh(dataUrl, thuMuc, tenGoc, truong) {
  const m = /^data:image\/(png|jpe?g);base64,(.+)$/i.exec(dataUrl || '');
  if (!m) loi('Chỉ chấp nhận tệp hình ảnh JPG, JPEG, PNG!', truong);
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > 5 * 1024 * 1024) loi('Ảnh vượt quá dung lượng cho phép (5 MB)!', truong);
  const ten = Date.now() + '_' + (chuoi(tenGoc) || 'anh.' + m[1]).replace(/[^\w.\-]/g, '_').slice(-80);
  fs.mkdirSync(path.join(THU_MUC_ANH, thuMuc), { recursive: true });
  fs.writeFileSync(path.join(THU_MUC_ANH, thuMuc, ten), buf);
  return `/uploads/${thuMuc}/${ten}`;
}

/* ---------- Thông báo trong hệ thống (chuông) ---------- */
async function guiThongBao(q, tenDangNhap, loai, noiDung, maDoiTuong) {
  const ma = await maMoi(q, 'ThongBao', 'MaTB', 'TB');
  await q(`INSERT INTO ThongBao (MaTB, TenDangNhap, LoaiThongBao, NoiDung, MaDoiTuong, NgayTao, DaDoc)
           VALUES (@ma, @tdn, @loai, @nd, @dt, @ngay, 0)`,
    { ma, tdn: tenDangNhap, loai, nd: String(noiDung).slice(0, 255), dt: maDoiTuong || null, ngay: bayGio() });
}

/* ---------- Phiếu thu: tính lại số tiền đã nhận + trạng thái thanh toán (BR-UC5.1-03) ---------- */
async function capNhatPhieuThu(q, maPT) {
  const [p] = await q(`SELECT TienPhong + TienDien + TienNuoc + PhiWifi + PhiVeSinh AS Tong FROM PhieuThu WHERE MaPT = @ma`, { ma: maPT });
  const [s] = await q(`SELECT COALESCE(SUM(SoTien), 0) AS Da FROM LanThanhToan WHERE MaPT = @ma AND TrangThaiXacNhan = N'Đã xác nhận'`, { ma: maPT });
  const da = Number(s.Da), tong = Number(p.Tong);
  const tt = da <= 0 ? 'Chưa thanh toán' : da < tong ? 'Còn nợ' : 'Đã thanh toán đủ';
  await q(`UPDATE PhieuThu SET SoTienDaNhan = @da, TrangThaiThanhToan = @tt WHERE MaPT = @ma`, { da, tt, ma: maPT });
  return { tong, da, conThieu: tong - da, trangThai: tt };
}

module.exports = {
  LoiNghiepVu, loi, bat, homNay, bayGio, kyHienTai, laNgay, congNgay, soNgay, fmtNgay, fmtTien, toISO,
  RE_CCCD, RE_SDT, chuoi, batBuoc, soTien, boDau, bamMatKhau, kiemMatKhau, matKhauNgauNhien,
  VAI_TRO, TEN_VAI_TRO, soCuaMa, maCuaSo, luuAnh, guiThongBao, capNhatPhieuThu, query
};
