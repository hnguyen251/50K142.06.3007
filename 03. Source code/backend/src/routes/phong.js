/* UC2 Quản lý phòng: tạo, sửa, xoá (mềm), cập nhật trạng thái (nhận phòng / báo trả / huỷ báo trả) */
const router = require('express').Router();
const { query, tx, maMoi } = require('../db');
const { bat, loi, chuoi, batBuoc, soTien, boDau, homNay, laNgay, maCuaSo } = require('../tien-ich');
const { can } = require('../phien');

router.use(can('CHU_TRO'));

const layPhong = async (q, id) => {
  const [p] = await q('SELECT * FROM Phong WHERE MaPhong = @ma AND DaXoa = 0', { ma: maCuaSo('PH', id) });
  if (!p) loi('Không tìm thấy phòng!', null, 404);
  return p;
};
/* Số người đang ở = người thuê "Đang thuê" + người ở cùng chưa chuyển đi */
async function soNguoiDangO(q, maPhong) {
  const nt = await q(`SELECT MaNT FROM NguoiThue WHERE MaPhongDuKien = @ma AND TrangThai = N'Đang thuê'`, { ma: maPhong });
  let tong = 0;
  for (const n of nt) {
    const [r] = await q(`SELECT COUNT(*) AS c FROM NguoiOCung WHERE MaNT = @nt AND TrangThai = N'Đang ở'`, { nt: n.MaNT });
    tong += 1 + Number(r.c);
  }
  return tong;
}

/* Kiểm tra dữ liệu biểu mẫu phòng (UC2.3 / UC2.4) */
async function docBieuMau(body, maPhongDangSua) {
  const soPhong = batBuoc(body.soPhong, 'soPhong'), loaiPhong = batBuoc(body.loaiPhong, 'loaiPhong');
  batBuoc(body.dienTich, 'dienTich'); batBuoc(body.giaThue, 'giaThue'); batBuoc(body.sucChua, 'sucChua');
  const dienTich = Number(String(body.dienTich).replace(',', '.')), giaThue = soTien(body.giaThue), sucChua = Number(body.sucChua);
  if (!(dienTich > 0)) loi('Diện tích không hợp lệ!', 'dienTich');                                   // 5a
  if (!(giaThue > 0)) loi('Giá thuê không hợp lệ!', 'giaThue');                                       // 5b
  if (!Number.isInteger(sucChua) || sucChua <= 0) loi('Sức chứa tối đa không hợp lệ!', 'sucChua');    // 5c
  // 6a: không trùng số phòng (không phân biệt hoa/thường, dấu) với phòng chưa xoá
  const ds = await query('SELECT MaPhong, SoPhong FROM Phong WHERE DaXoa = 0');
  if (ds.some(p => boDau(p.SoPhong) === boDau(soPhong) && p.MaPhong !== maPhongDangSua)) loi('Phòng này đã tồn tại!', 'soPhong');
  return { soPhong, loaiPhong, dienTich, giaThue, sucChua, ghiChu: chuoi(body.ghiChu) };
}

/* POST /api/phong – UC2.3 Tạo thông tin phòng (phòng mới luôn "Trống") */
router.post('/', bat(async (req, res) => {
  const d = await docBieuMau(req.body);
  // Số phòng trùng với phòng đã xoá mềm = cùng một phòng thực tế: mở lại bản ghi cũ để giữ lịch sử thuê
  const [cu] = await query('SELECT MaPhong FROM Phong WHERE SoPhong = @s AND DaXoa = 1', { s: d.soPhong });
  const ma = cu ? cu.MaPhong : await maMoi(query, 'Phong', 'MaPhong', 'PH');
  if (cu) await query(`UPDATE Phong SET LoaiPhong = @loaiPhong, DienTich = @dienTich, GiaThue = @giaThue, SucChuaToiDa = @sucChua,
                       TrangThai = N'Trống', GhiChu = @ghiChu, DaXoa = 0 WHERE MaPhong = @ma`, Object.assign({ ma }, d));
  else await query(`INSERT INTO Phong (MaPhong, SoPhong, LoaiPhong, DienTich, GiaThue, SucChuaToiDa, TrangThai, GhiChu, DaXoa)
                    VALUES (@ma, @soPhong, @loaiPhong, @dienTich, @giaThue, @sucChua, N'Trống', @ghiChu, 0)`, Object.assign({ ma }, d));
  res.json({ ok: true, ma, thongBao: 'Tạo thông tin phòng thành công!' });
}));

/* PUT /api/phong/:id – UC2.4 Chỉnh sửa thông tin phòng */
router.put('/:id', bat(async (req, res) => {
  const p = await layPhong(query, req.params.id);
  const d = await docBieuMau(req.body, p.MaPhong);
  if (d.sucChua < await soNguoiDangO(query, p.MaPhong)) loi('Sức chứa tối đa không được nhỏ hơn số người đang ở!', 'sucChua');   // 7a
  await query(`UPDATE Phong SET SoPhong = @soPhong, LoaiPhong = @loaiPhong, DienTich = @dienTich, GiaThue = @giaThue,
               SucChuaToiDa = @sucChua, GhiChu = @ghiChu WHERE MaPhong = @ma`, Object.assign({ ma: p.MaPhong }, d));
  res.json({ ok: true, thongBao: 'Cập nhật thông tin phòng thành công!' });
}));

/* DELETE /api/phong/:id – UC2.5 Xoá phòng (xoá mềm để giữ lịch sử thuê) */
router.delete('/:id', bat(async (req, res) => {
  const p = await layPhong(query, req.params.id);
  if (p.TrangThai !== 'Trống') loi('Không thể xoá phòng vì phòng chưa trống!');
  const [cho] = await query(`SELECT MaHD FROM HopDong WHERE MaPhong = @ma AND TrangThai = N'Chờ nhận phòng'`, { ma: p.MaPhong });
  if (cho) loi('Không thể xoá phòng vì phòng đã có hợp đồng chờ nhận phòng!');
  const [giu] = await query(`SELECT MaNT FROM NguoiThue WHERE MaPhongDuKien = @ma AND TrangThai = N'Dự kiến thuê'`, { ma: p.MaPhong });
  if (giu) loi('Không thể xoá phòng vì phòng đang được giữ chỗ cho người thuê dự kiến!');
  await query('UPDATE Phong SET DaXoa = 1 WHERE MaPhong = @ma', { ma: p.MaPhong });
  res.json({ ok: true, thongBao: 'Xoá phòng thành công!' });
}));

/* POST /api/phong/:id/nhan-phong – UC2.2: Trống -> Đang ở khi người thuê nhận phòng theo hợp đồng chờ nhận */
router.post('/:id/nhan-phong', bat(async (req, res) => {
  await tx(async q => {
    const p = await layPhong(q, req.params.id);
    const [hd] = await q(`SELECT * FROM HopDong WHERE MaPhong = @ma AND TrangThai = N'Chờ nhận phòng'`, { ma: p.MaPhong });
    if (p.TrangThai !== 'Trống' || !hd) loi('Không thể xác nhận nhận phòng vì phòng hoặc hợp đồng đã thay đổi!');   // 3a
    await q(`UPDATE Phong SET TrangThai = N'Đang ở' WHERE MaPhong = @ma`, { ma: p.MaPhong });
    await q(`UPDATE HopDong SET TrangThai = N'Đang hiệu lực' WHERE MaHD = @hd`, { hd: hd.MaHD });
    await q(`UPDATE NguoiThue SET TrangThai = N'Đang thuê', MaPhongDuKien = @ma WHERE MaNT = @nt`, { ma: p.MaPhong, nt: hd.MaNT });
  });
  res.json({ ok: true, thongBao: 'Cập nhật trạng thái phòng thành công!' });
}));

/* POST /api/phong/:id/bao-tra { ngayTra } – UC2.2: Đang ở -> Sắp trống */
router.post('/:id/bao-tra', bat(async (req, res) => {
  const ngayTra = batBuoc(req.body.ngayTra, 'ngayTra');
  if (!laNgay(ngayTra) || ngayTra < homNay()) loi('Ngày trả phòng dự kiến không hợp lệ!', 'ngayTra');
  await tx(async q => {
    const p = await layPhong(q, req.params.id);
    if (p.TrangThai !== 'Đang ở') loi('Chỉ ghi nhận báo trả cho phòng đang ở!');
    await q(`UPDATE Phong SET TrangThai = N'Sắp trống' WHERE MaPhong = @ma`, { ma: p.MaPhong });
    await q(`UPDATE HopDong SET NgayTraPhongDuKien = @n WHERE MaPhong = @ma AND TrangThai = N'Đang hiệu lực'`, { n: ngayTra, ma: p.MaPhong });
  });
  res.json({ ok: true, thongBao: 'Ghi nhận báo trả phòng thành công!' });
}));

/* POST /api/phong/:id/huy-bao-tra – UC2.2: Sắp trống -> Đang ở (khoá khi phòng đã được giữ chỗ – BR15) */
router.post('/:id/huy-bao-tra', bat(async (req, res) => {
  await tx(async q => {
    const p = await layPhong(q, req.params.id);
    if (p.TrangThai !== 'Sắp trống') loi('Phòng chưa được báo trả!');
    const [giu] = await q(`SELECT MaNT FROM NguoiThue WHERE MaPhongDuKien = @ma AND TrangThai = N'Dự kiến thuê'`, { ma: p.MaPhong });
    if (giu) loi('Không thể hủy báo trả phòng vì phòng đang được giữ chỗ cho người thuê dự kiến!');
    await q(`UPDATE Phong SET TrangThai = N'Đang ở' WHERE MaPhong = @ma`, { ma: p.MaPhong });
    await q(`UPDATE HopDong SET NgayTraPhongDuKien = NULL WHERE MaPhong = @ma AND TrangThai = N'Đang hiệu lực'`, { ma: p.MaPhong });
  });
  res.json({ ok: true, thongBao: 'Hủy báo trả phòng thành công!' });
}));

module.exports = router;
module.exports.soNguoiDangO = soNguoiDangO;
