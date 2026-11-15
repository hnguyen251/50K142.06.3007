/* =========================================================
   data.js – Lấy dữ liệu từ backend (Node.js + Express + SQL Server)
   ---------------------------------------------------------
   - Khi mở trang: gọi GET /api/du-lieu để lấy dữ liệu người đang đăng nhập
     được phép xem (máy chủ đọc từ SQL Server và lọc theo vai trò).
     Các trang đọc dữ liệu qua DB.all() / DB.find() như trước.
   - Khi lưu: các trang gọi API.post/put/del(...). Máy chủ kiểm tra lại
     toàn bộ quy tắc nghiệp vụ, ghi vào SQL Server, rồi trang tải lại dữ liệu.
   ========================================================= */

const API_GOC = '/api';

/* Gọi API đồng bộ (chỉ dùng lúc mở trang, để các trang dùng được dữ liệu ngay) */
function goiDongBo(method, url, body) {
  const x = new XMLHttpRequest();
  x.open(method, API_GOC + url, false);
  if (body) x.setRequestHeader('Content-Type', 'application/json');
  try { x.send(body ? JSON.stringify(body) : null); } catch (e) { return { status: 0, data: null }; }
  let data = null; try { data = JSON.parse(x.responseText); } catch (e) { }
  return { status: x.status, data };
}

const RONG = { user: null, phong: [], nguoiThue: [], hopDong: [], phieuThu: [], nhanVien: [], chiSo: [], taiKhoan: [], thongBao: [], caiDat: {} };

const DB = {
  data: null,
  load() {
    const r = goiDongBo('GET', '/du-lieu');
    this.data = r.status === 200 && r.data ? r.data : Object.assign({}, RONG);
    this.matKetNoi = r.status === 0;
    return this.data;
  },
  /* Tải lại sau khi lưu; cập nhật ngay trên các đối tượng cũ để biến trong trang vẫn trỏ đúng */
  reload() {
    const r = goiDongBo('GET', '/du-lieu');
    if (r.status !== 200 || !r.data) return;
    for (const [bang, moi] of Object.entries(r.data)) {
      const cu = this.data[bang];
      if (!Array.isArray(moi) || !Array.isArray(cu) || !moi.every(x => x && x.id !== undefined)) { this.data[bang] = moi; continue; }
      const theoId = new Map(cu.map(x => [x.id, x]));
      this.data[bang] = moi.map(x => { const o = theoId.get(x.id); if (!o) return x; for (const k of Object.keys(o)) delete o[k]; return Object.assign(o, x); });
    }
  },
  all(table) { return this.data[table] || []; },
  find(table, id) { return this.all(table).find(x => x.id === Number(id)); }
};
DB.load();

/* ---------- Gọi API ghi dữ liệu ----------
   Thành công: tải lại dữ liệu, trả về kết quả. Lỗi: hiện thông báo (dưới ô nhập nếu máy chủ chỉ ra ô bị lỗi,
   hoặc hộp thoại lỗi) rồi trả về null để trang dừng lại. */
const API = {
  async goi(method, url, body, tuyChon = {}) {
    let res, data = null;
    try {
      res = await fetch(API_GOC + url, { method, credentials: 'same-origin',
        headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
      data = await res.json().catch(() => null);
    } catch (e) {
      await Modal.alert('error', 'Không kết nối được máy chủ. Vui lòng kiểm tra backend đã chạy chưa!'); return null;
    }
    if (res.status === 401 && !tuyChon.khongChuyenTrang) { location.href = (location.pathname.includes('/pages/') ? '../' : '') + 'index.html'; return null; }
    if (!res.ok) {
      const loi = (data && data.loi) || 'Đã xảy ra lỗi hệ thống. Vui lòng thử lại sau!';
      const o = data && data.truong && document.getElementById(data.truong);
      if (tuyChon.traLoi) return { loi, truong: data && data.truong };
      if (data && data.truong === 'oc' && document.getElementById('ocErr')) document.getElementById('ocErr').textContent = loi;
      else if (o && o.closest('.field') && o.offsetParent !== null) setErr(data.truong, loi);
      else await Modal.alert('error', loi);
      return null;
    }
    if (!tuyChon.khongTaiLai) DB.reload();
    return data || {};
  },
  post(url, body, t) { return this.goi('POST', url, body || {}, t); },
  put(url, body, t) { return this.goi('PUT', url, body || {}, t); },
  del(url, t) { return this.goi('DELETE', url, null, t); }
};

// Mở index.html?reset=1 để đưa dữ liệu về như ban đầu (máy chủ cần bật CHO_PHEP_KHOI_TAO=1)
if (new URLSearchParams(location.search).get('reset') === '1') { goiDongBo('POST', '/he-thong/khoi-tao-lai'); DB.load(); }
