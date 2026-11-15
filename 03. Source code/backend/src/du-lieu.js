/* =========================================================
   du-lieu.js – Đọc dữ liệu từ CSDL và đổi sang dạng giao diện dùng
   (giao diện dùng id số và tên trường tiếng Việt không dấu dạng camelCase).
   Mỗi vai trò chỉ nhận phần dữ liệu được phép xem:
     - Chủ trọ: toàn bộ
     - Nhân viên: phòng, hợp đồng, người thuê (họ tên), chỉ số điện nước
     - Người thuê: chỉ dữ liệu của chính mình
   ========================================================= */
const { query } = require('./db');
const { soCuaMa, VAI_TRO } = require('./tien-ich');

const id = soCuaMa;
const ngay = s => (s ? s.slice(0, 10) : null);
const gio = s => (s && s.length > 10 ? s.slice(11, 16) : '');
const so = v => (v === null || v === undefined ? 0 : Number(v));
/* Mã tài khoản -> khoá thông báo bên giao diện */
const nhom = (r, vt) => r === 'chutro' ? 'CHU_TRO' : vt === 'Nhân viên' ? 'NHAN_VIEN' : 'NT:' + id(r);

async function docTatCa() {
  const [tk, ct, nv, ph, nt, lh, oc, hd, gh, tl, pt, ltt, ht, cs, tb] = await Promise.all([
    'TaiKhoan', 'ChuTro', 'NhanVien', 'Phong', 'NguoiThue', 'NguoiLienHe', 'NguoiOCung', 'HopDong', 'LichSuGiaHan',
    'ThanhLyHopDong', 'PhieuThu', 'LanThanhToan', 'LichSuHenTra', 'ChiSoDienNuoc', 'ThongBao'
  ].map(b => query(`SELECT * FROM ${b}`)));
  return { tk, ct, nv, ph, nt, lh, oc, hd, gh, tl, pt, ltt, ht, cs, tb };
}

/* Đổi toàn bộ bảng sang dạng giao diện */
function doiDang(d) {
  const tenTk = Object.fromEntries(d.tk.map(t => [t.TenDangNhap, t.VaiTro]));

  // Hợp đồng: mã hiển thị HĐ<số phòng>-<thứ tự> (ví dụ HĐ203-02) theo ngày bắt đầu trong từng phòng
  const soPhong = Object.fromEntries(d.ph.map(p => [p.MaPhong, p.SoPhong]));
  const thuTu = {};
  [...d.hd].sort((a, b) => a.NgayBatDau.localeCompare(b.NgayBatDau) || a.MaHD.localeCompare(b.MaHD)).forEach(h => {
    const k = h.MaPhong; thuTu[k] = (thuTu[k] || 0) + 1; h._ma = 'HĐ' + String(soPhong[k]).replace(/^\D+/, '') + '-' + String(thuTu[k]).padStart(2, '0');
  });

  const hopDong = d.hd.map(h => {
    const t = d.tl.find(x => x.MaHD === h.MaHD);
    const anh = h.AnhHopDong || '';
    const laMinhHoa = anh.startsWith('minh-hoa:');
    return {
      id: id(h.MaHD), maHD: h.MaHD, ma: h._ma, nguoiThueId: id(h.MaNT), phongId: id(h.MaPhong),
      ngayBatDau: ngay(h.NgayBatDau), ngayKetThuc: ngay(h.NgayKetThuc), trangThai: h.TrangThai,
      giaThue: so(h.GiaThue), tienDien: so(h.TienDien), tienNuoc: so(h.TienNuoc), phiWifi: so(h.PhiWifi), phiVeSinh: so(h.PhiVeSinh),
      tienCoc: so(h.TienCoc), ngayDenHan: h.NgayDenHanThanhToan,
      banScan: laMinhHoa ? '' : anh, tenTepScan: laMinhHoa ? anh.slice(9) : anh.replace(/^.*\/\d+_/, ''),
      ngayTraDuKien: ngay(h.NgayTraPhongDuKien),
      lichSuGiaHan: d.gh.filter(g => g.MaHD === h.MaHD).sort((a, b) => a.MaGH.localeCompare(b.MaGH))
        .map(g => ({ ngay: ngay(g.NgayGiaHan), cu: ngay(g.NgayKetThucCu), moi: ngay(g.NgayKetThucMoi) })),
      thanhLy: t ? { ngayTra: ngay(t.NgayTraPhong), lyDo: t.LyDoChuyenDi, tinhTrang: t.TinhTrangBanGiao || '', khauTru: so(t.SoTienKhauTru),
        lyDoKhauTru: t.LyDoKhauTru || '', tienCocHoan: so(t.SoTienCocHoan), vuotCoc: so(t.SoTienVuotCoc), ketQua: t.KetQuaThanhLy || '' } : null
    };
  });

  const phong = d.ph.map(p => {
    // Ngày trả phòng dự kiến lưu ở hợp đồng đang hiệu lực của phòng
    const h = d.hd.find(x => x.MaPhong === p.MaPhong && x.TrangThai === 'Đang hiệu lực');
    return { id: id(p.MaPhong), maPhong: p.MaPhong, soPhong: p.SoPhong, loaiPhong: p.LoaiPhong, dienTich: so(p.DienTich), giaThue: so(p.GiaThue),
      sucChua: p.SucChuaToiDa, trangThai: p.TrangThai, ghiChu: p.GhiChu || '', ngayTraDuKien: h ? ngay(h.NgayTraPhongDuKien) : null, daXoa: p.DaXoa };
  });

  const nguoiThue = d.nt.map(n => {
    const l = d.lh.find(x => x.MaNT === n.MaNT) || {};
    return {
      id: id(n.MaNT), ma: n.MaNT, hoTen: n.HoTen, cccd: n.CCCD, sdt: n.SDT, phongId: id(n.MaPhongDuKien), trangThai: n.TrangThai,
      lienHe: { hoTen: l.HoTen || '', sdt: l.SDT || '', quanHe: l.QuanHe || '' },
      ngayDuKienNhan: ngay(n.NgayDuKienNhanPhong), ghiChu: n.GhiChu || '',
      nguoiOCung: d.oc.filter(o => o.MaNT === n.MaNT).sort((a, b) => a.MaNOC.localeCompare(b.MaNOC)).map(o => ({
        hoTen: o.HoTen, cccd: o.CCCD || '', chuaCoCCCD: o.ChuaCoCCCD, sdt: o.SDT || '', trangThai: o.TrangThai, ngayChuyenDi: ngay(o.NgayChuyenDi)
      }))
    };
  });

  const phieuThu = d.pt.map(p => ({
    id: id(p.MaPT), maPT: p.MaPT, hopDongId: id(p.MaHD), ky: p.KyThanhToan, tienPhong: so(p.TienPhong), tienDien: so(p.TienDien),
    tienNuoc: so(p.TienNuoc), phiWifi: so(p.PhiWifi), phiVeSinh: so(p.PhiVeSinh), hanThanhToan: ngay(p.NgayDenHan),
    ngayHenTra: ngay(p.NgayHenTra), soLanHenLai: p.SoLanHenLai,
    lichSuHenTra: d.ht.filter(h => h.MaPT === p.MaPT).sort((a, b) => a.MaHT.localeCompare(b.MaHT))
      .map(h => ({ ngay: ngay(h.NgayHenTraMoi), lyDo: h.LyDo || '', ngayGhi: ngay(h.NgayGhiNhan) })),
    lanThanhToan: d.ltt.filter(l => l.MaPT === p.MaPT).sort((a, b) => a.NgayThanhToan.localeCompare(b.NgayThanhToan)).map(l => ({
      id: id(l.MaLTT), ngay: ngay(l.NgayThanhToan), gio: gio(l.NgayThanhToan), soTien: so(l.SoTien), phuongThuc: l.PhuongThuc,
      trangThai: l.TrangThaiXacNhan, nguoiThucHien: l.NguoiThucHien, nguoiGhiNhan: l.NguoiGhiNhan === 'chutro' ? 'Chủ trọ' : (l.NguoiGhiNhan || ''),
      minhChung: l.AnhMinhChung || '', lyDoTuChoi: l.LyDoTuChoi || ''
    }))
  }));

  const nhanVien = d.nv.map(v => ({ id: id(v.MaNV), ma: v.MaNV, hoTen: v.HoTen, cccd: v.CCCD, sdt: v.SDT, trangThai: v.TrangThai, ghiChu: v.GhiChu || '' }));

  const chiSo = d.cs.map(c => ({
    id: id(c.MaCS), phongId: id(c.MaPhong), thang: String(c.Thang).padStart(2, '0') + '/' + c.Nam,
    dienCu: c.ChiSoDienCu, dienMoi: c.ChiSoDienMoi, nuocCu: c.ChiSoNuocCu, nuocMoi: c.ChiSoNuocMoi,
    nguoiGhi: c.NguoiGhi === 'chutro' ? 'Chủ trọ' : (c.NguoiGhi || '')
  }));

  const chuTro = d.ct[0] || {};
  const taiKhoan = d.tk.map(t => {
    const vt = VAI_TRO[t.VaiTro];
    const o = { tenDangNhap: t.TenDangNhap, vaiTro: vt, trangThai: t.TrangThai };
    if (vt === 'CHU_TRO') o.ten = chuTro.HoTen;
    if (vt === 'NHAN_VIEN') o.nhanVienId = id(t.TenDangNhap);
    if (vt === 'NGUOI_THUE') o.nguoiThueId = id(t.TenDangNhap);
    return o;
  });

  const thongBao = d.tb.map(t => ({ id: id(t.MaTB), den: nhom(t.TenDangNhap, tenTk[t.TenDangNhap]), tenDangNhap: t.TenDangNhap,
    noiDung: t.NoiDung, ngay: ngay(t.NgayTao), thoiGian: t.NgayTao, daDoc: t.DaDoc }))
    .sort((a, b) => b.thoiGian.localeCompare(a.thoiGian));

  const caiDat = { nganHang: chuTro.NganHang || '', soTaiKhoan: chuTro.SoTaiKhoan || '', chuTaiKhoan: chuTro.TenChuTaiKhoan || '' };
  return { phong, nguoiThue, hopDong, phieuThu, nhanVien, chiSo, taiKhoan, thongBao, caiDat };
}

/* Dữ liệu gửi cho giao diện theo vai trò người đăng nhập */
async function duLieuCho(user) {
  const all = doiDang(await docTatCa());
  const ban = all.taiKhoan.find(t => t.tenDangNhap === user.tenDangNhap);
  const out = { user: ban, caiDat: all.caiDat };
  if (user.vaiTro === 'CHU_TRO') {
    return Object.assign(out, all, { thongBao: all.thongBao.filter(t => t.den === 'CHU_TRO'), user: ban });
  }
  if (user.vaiTro === 'NHAN_VIEN') {
    const nhan = all.nguoiThue.map(n => ({ id: n.id, ma: n.ma, hoTen: n.hoTen, phongId: n.phongId, trangThai: n.trangThai, nguoiOCung: [] }));
    return Object.assign(out, {
      phong: all.phong, hopDong: all.hopDong.map(h => Object.assign({}, h, { banScan: '', thanhLy: null })), nguoiThue: nhan, chiSo: all.chiSo,
      nhanVien: all.nhanVien.filter(v => v.ma === user.tenDangNhap), phieuThu: [],
      taiKhoan: [ban], thongBao: all.thongBao.filter(t => t.tenDangNhap === user.tenDangNhap)
    });
  }
  // Người thuê: chỉ hợp đồng, phiếu thu, phòng của mình
  const ntId = ban.nguoiThueId;
  const hds = all.hopDong.filter(h => h.nguoiThueId === ntId);
  const idHD = new Set(hds.map(h => h.id));
  const idPhong = new Set(hds.map(h => h.phongId));
  const toi = all.nguoiThue.find(n => n.id === ntId);
  if (toi) idPhong.add(toi.phongId);
  return Object.assign(out, {
    phong: all.phong.filter(p => idPhong.has(p.id)), hopDong: hds, nguoiThue: toi ? [toi] : [],
    phieuThu: all.phieuThu.filter(p => idHD.has(p.hopDongId)), nhanVien: [], chiSo: [],
    taiKhoan: [ban], thongBao: all.thongBao.filter(t => t.den === 'NT:' + ntId)
  });
}

module.exports = { duLieuCho };
