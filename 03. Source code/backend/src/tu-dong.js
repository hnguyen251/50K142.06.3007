/* =========================================================
   tu-dong.js – Công việc hệ thống tự chạy (bật bằng TU_DONG=1 trong .env)
   1. BR-UC5.1-01: tạo phiếu thu kỳ hiện tại cho mọi hợp đồng "Đang hiệu lực"
      (tiền phòng, điện, nước, phí dịch vụ lấy theo hợp đồng tại thời điểm tạo; ngày đến hạn theo hợp đồng).
   2. Nhắc người thuê khi còn 3 ngày đến hạn / hẹn trả mà chưa trả đủ.
   3. Nhắc Chủ trọ hợp đồng sắp hết hạn (còn ≤ 5 ngày).
   Chạy khi khởi động máy chủ và lặp lại mỗi giờ; mỗi việc chỉ làm 1 lần (kiểm tra trước khi tạo).
   ========================================================= */
const { query, tx, maMoi } = require('./db');
const { homNay, kyHienTai, soNgay, fmtNgay, fmtTien, toISO, guiThongBao } = require('./tien-ich');

async function taoPhieuThu() {
  const ky = kyHienTai(), [th, nam] = ky.split('/').map(Number);
  const dau = toISO(new Date(nam, th - 1, 1)), cuoi = toISO(new Date(nam, th, 0));
  const hds = await query(`SELECT * FROM HopDong WHERE TrangThai = N'Đang hiệu lực' AND NgayBatDau <= @cuoi AND NgayKetThuc >= @dau`, { dau, cuoi });
  let tao = 0;
  for (const h of hds) {
    const [co] = await query('SELECT MaPT FROM PhieuThu WHERE MaHD = @hd AND KyThanhToan = @ky', { hd: h.MaHD, ky });
    if (co) continue;
    const han = toISO(new Date(nam, th - 1, Math.min(h.NgayDenHanThanhToan, new Date(nam, th, 0).getDate())));
    await tx(async q => {
      const ma = await maMoi(q, 'PhieuThu', 'MaPT', 'PT');
      await q(`INSERT INTO PhieuThu (MaPT, MaHD, KyThanhToan, NgayDenHan, TienPhong, TienDien, TienNuoc, PhiWifi, PhiVeSinh,
                 SoTienDaNhan, TrangThaiThanhToan, NgayHenTra, SoLanHenLai)
               VALUES (@ma, @hd, @ky, @han, @phong, @dien, @nuoc, @wifi, @vs, 0, N'Chưa thanh toán', NULL, 0)`,
        { ma, hd: h.MaHD, ky, han, phong: h.GiaThue, dien: h.TienDien, nuoc: h.TienNuoc, wifi: h.PhiWifi, vs: h.PhiVeSinh });
    });
    tao++;
  }
  return tao;
}

/* Đã gửi thông báo loại này cho đối tượng này trong hôm nay chưa? */
async function daGuiHomNay(tdn, loai, maDT) {
  const r = await query(`SELECT NgayTao FROM ThongBao WHERE TenDangNhap = @t AND LoaiThongBao = @l AND MaDoiTuong = @d`, { t: tdn, l: loai, d: maDT });
  return r.some(x => x.NgayTao.slice(0, 10) === homNay());
}

async function nhacHan() {
  const ds = await query(`SELECT p.MaPT, p.KyThanhToan, p.NgayDenHan, p.NgayHenTra, h.MaNT,
                            p.TienPhong + p.TienDien + p.TienNuoc + p.PhiWifi + p.PhiVeSinh - p.SoTienDaNhan AS ConThieu
                          FROM PhieuThu p JOIN HopDong h ON h.MaHD = p.MaHD
                          WHERE p.TrangThaiThanhToan <> N'Đã thanh toán đủ' AND h.TrangThai <> N'Đã thanh lý'`);
  for (const p of ds) {
    const han = p.NgayHenTra || p.NgayDenHan;
    if (soNgay(homNay(), han) !== 3 || await daGuiHomNay(p.MaNT, 'Nhắc hạn thanh toán', p.MaPT)) continue;
    await tx(q => guiThongBao(q, p.MaNT, 'Nhắc hạn thanh toán',
      `Còn 3 ngày đến hạn thanh toán · Kỳ ${p.KyThanhToan} · Số tiền còn thiếu: ${fmtTien(p.ConThieu)} · Hạn: ${fmtNgay(han)}.`, p.MaPT));
  }
  const hds = await query(`SELECT h.MaHD, h.NgayKetThuc, ph.SoPhong, n.HoTen FROM HopDong h JOIN Phong ph ON ph.MaPhong = h.MaPhong
                           JOIN NguoiThue n ON n.MaNT = h.MaNT WHERE h.TrangThai = N'Đang hiệu lực' AND h.NgayTraPhongDuKien IS NULL`);
  for (const h of hds) {
    const con = soNgay(homNay(), h.NgayKetThuc);
    if (con < 0 || con > 5 || await daGuiHomNay('chutro', 'Hợp đồng sắp hết hạn', h.MaHD)) continue;
    await tx(q => guiThongBao(q, 'chutro', 'Hợp đồng sắp hết hạn', `Hợp đồng phòng ${h.SoPhong} (${h.HoTen}) sẽ hết hạn ngày ${fmtNgay(h.NgayKetThuc)}.`, h.MaHD));
  }
}

async function chayMotLan() {
  try {
    const n = await taoPhieuThu();
    await nhacHan();
    if (n) console.log(`[tự động] Đã tạo ${n} phiếu thu kỳ ${kyHienTai()}`);
  } catch (e) { console.error('[tự động] Lỗi:', e.message); }
}
function batDau() { chayMotLan(); setInterval(chayMotLan, 60 * 60 * 1000); }

module.exports = { batDau, chayMotLan, taoPhieuThu };
