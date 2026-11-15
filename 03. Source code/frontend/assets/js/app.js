/* =========================================================
   app.js – Phần dùng chung cho mọi trang
   1. Phiên đăng nhập & phân quyền
   2. Vẽ khung trang (menu trái, thanh trên) đúng như Figma
   3. Hàm định dạng (tiền, ngày, SĐT…)
   4. Hộp thoại thông báo / xác nhận
   5. Kiểm tra lỗi ô nhập
   6. Bảng + phân trang
   7. Hàm nghiệp vụ dùng chung
   ========================================================= */

/* ---------- 1. Phiên đăng nhập ---------- */
/* Phiên đăng nhập do máy chủ quản lý (cookie HttpOnly); thông tin người đang dùng nằm trong DB.data.user */
const Auth = {
  current() { return DB.data.user || null; },
  /* Gọi đầu mỗi trang: chưa đăng nhập hoặc sai vai trò thì quay về màn hình đăng nhập */
  require(roles) {
    const u = this.current();
    if (!u || (roles && !roles.includes(u.vaiTro))) {
      if (DB.matKetNoi) alert('Không kết nối được máy chủ. Hãy chạy backend (npm start) rồi mở lại trang qua http://localhost:3000');
      location.href = '../index.html'; throw new Error('Chưa đăng nhập');
    }
    return u;
  },
  /* BR-UC1-02: chuyển hướng theo vai trò */
  homeOf(u) {
    return { CHU_TRO: 'pages/tong-quan.html', NHAN_VIEN: 'pages/dien-nuoc.html', NGUOI_THUE: 'pages/thong-tin-thue.html' }[u.vaiTro];
  },
  displayName(u) {
    if (u.vaiTro === 'CHU_TRO') return u.ten;
    if (u.vaiTro === 'NHAN_VIEN') return DB.find('nhanVien', u.nhanVienId).hoTen;
    return DB.find('nguoiThue', u.nguoiThueId).hoTen;
  }
};

/* ---------- 2. Khung trang ---------- */
const MENUS = {
  CHU_TRO: [
    ['tong-quan', 'Tổng quan', 'tong'],
    ['phong', 'Phòng trọ', 'phong'],
    ['nguoi-thue', 'Người thuê', 'nt'],
    ['hop-dong', 'Hợp đồng', 'hd'],
    ['thu-tien', 'Thu tiền', 'tt'],
    ['nhan-vien', 'Nhân viên', 'nv'],
    ['bao-cao', 'Báo cáo', 'bc'],
    ['dien-nuoc-menu', 'Điện nước', 'dn']
  ],
  NHAN_VIEN: [
    ['dien-nuoc', 'Ghi chỉ số điện, nước', 'dn'],
    ['phi-dich-vu', 'Cập nhật phí dịch vụ', 'fa-solid fa-wifi']
  ],
  NGUOI_THUE: [
    ['thong-tin-thue', 'Thông tin thuê', 'hd'],
    ['thanh-toan', 'Thanh toán', 'tt']
  ]
};
/* Logo ngôi nhà xuất từ Figma (SVG) */
const LOGO_SVG = '<svg viewBox="0 11 45 42" fill="none"><path d="M44.9219 32C44.9219 33.4062 43.75 34.5 42.4219 34.5H39.9219L40 47C40 49.8125 37.8125 52.0781 35 52.0781H10C7.1875 52.0781 5 49.8125 5 47.0781V34.5H2.5C1.09375 34.5 0 33.4062 0 32C0 31.2969 0.234375 30.6719 0.78125 30.125L20.7812 12.625C21.3281 12.0781 21.9531 12 22.5 12C23.0469 12 23.6719 12.1562 24.1406 12.5469L32.5 19.8906V17C32.5 15.6719 33.5938 14.5 35 14.5H37.5C38.8281 14.5 40 15.6719 40 17V26.4531L44.0625 30.125C44.6875 30.6719 45 31.2969 44.9219 32ZM19.375 27C18.2812 27 17.5 27.8594 17.5 28.875V35.125C17.5 36.2188 18.2812 37 19.375 37H25.625C26.6406 37 27.5 36.2188 27.5 35.125V28.875C27.5 27.8594 26.6406 27 25.625 27H19.375Z" fill="#69B5C4"/></svg>';
const ROLE_NAME = { CHU_TRO: 'Chủ trọ', NHAN_VIEN: 'Nhân viên', NGUOI_THUE: 'Người thuê' };
// Các trang con thuộc mục menu nào (để tô sáng menu cha)
const MENU_OF = { 'dien-nuoc': 'dien-nuoc-menu', 'phi-dich-vu': 'dien-nuoc-menu', 'bao-cao-doanh-thu': 'bao-cao', 'bao-cao-cong-no': 'bao-cao' };

/* Icon menu sidebar: xuất SVG trực tiếp từ Figma (UC7 – 2665:662) để giống 100% */
const MENU_ICON = {
  tong: '<svg viewBox="0 0 28 28" fill="none"><path d="M20.875 7.375H15.375V12.875H20.875V7.375ZM20.875 15.625H15.375V21.125H20.875V15.625ZM12.625 12.875V7.375H7.125V12.875H12.625ZM7.125 15.625V21.125H12.625V15.625H7.125ZM7.125 4.625H20.875C22.3789 4.625 23.625 5.87109 23.625 7.375V21.125C23.625 22.6719 22.3789 23.875 20.875 23.875H7.125C5.57812 23.875 4.375 22.6719 4.375 21.125V7.375C4.375 5.87109 5.57812 4.625 7.125 4.625Z" fill="currentColor"/></svg>',
  phong: '<svg viewBox="0 0 28 28" fill="none"><path d="M15.375 4.625V23.875V25.25H14H5.75H3C2.22656 25.25 1.625 24.6484 1.625 23.875C1.625 23.1445 2.22656 22.5 3 22.5H4.375V7.24609C4.375 6.30078 5.01953 5.48438 5.92188 5.22656L13.6562 3.29297C14.043 3.20703 14.4727 3.29297 14.8164 3.55078C15.1602 3.80859 15.375 4.23828 15.375 4.625ZM12.625 14.25C12.625 13.5195 12.1523 12.875 11.5938 12.875C10.9922 12.875 10.5625 13.5195 10.5625 14.25C10.5625 15.0234 10.9922 15.625 11.5938 15.625C12.1523 15.625 12.625 15.0234 12.625 14.25ZM16.75 8.75V6H20.875C22.3789 6 23.625 7.24609 23.625 8.75V22.5H25C25.7305 22.5 26.375 23.1445 26.375 23.875C26.375 24.6484 25.7305 25.25 25 25.25H22.25C21.4766 25.25 20.875 24.6484 20.875 23.875V8.75H16.75Z" fill="currentColor"/></svg>',
  nt: '<svg viewBox="0 0 28 28" fill="none"><path d="M17.9999 14.0004C16.9719 14.0004 15.9779 13.5641 15.1999 12.7724C14.4434 12.0002 13.9814 10.9704 13.8999 9.87367C13.8129 8.70371 14.1884 7.62784 14.9569 6.84375C15.7254 6.05967 16.7999 5.63673 17.9999 5.63673C19.1914 5.63673 20.2689 6.06727 21.0348 6.84946C21.8083 7.63925 22.1848 8.71322 22.0978 9.87319C22.0143 10.9714 21.5528 12.0007 20.7978 12.772C20.0219 13.5641 19.0284 14.0004 17.9999 14.0004ZM24.5913 22.364H11.4089C11.197 22.3651 10.9876 22.3199 10.7969 22.232C10.6062 22.1441 10.4392 22.0158 10.3089 21.8569C10.1707 21.6847 10.0752 21.485 10.0296 21.2728C9.9841 21.0606 9.98966 20.8413 10.0459 20.6314C10.4669 19.0247 11.5099 17.6922 13.0619 16.7784C14.4394 15.9677 16.1929 15.521 17.9999 15.521C19.8424 15.521 21.5498 15.9487 22.9353 16.7589C24.4908 17.668 25.5353 19.0081 25.9543 20.6342C26.0099 20.8443 26.0148 21.0636 25.9688 21.2757C25.9227 21.4878 25.8268 21.6873 25.6883 21.8593C25.5581 22.0174 25.3916 22.1451 25.2014 22.2326C25.0113 22.3201 24.8026 22.365 24.5913 22.364ZM8.54991 14.1904C6.79042 14.1904 5.24343 12.6356 5.09993 10.7248C5.02893 9.74584 5.34993 8.84057 5.99993 8.17671C6.64292 7.5195 7.54992 7.15739 8.54991 7.15739C9.54991 7.15739 10.4499 7.5214 11.0964 8.18241C11.7514 8.8515 12.0714 9.75487 11.9964 10.7257C11.8529 12.636 10.3064 14.1904 8.54991 14.1904ZM11.8329 15.685C10.9534 15.2763 9.81191 15.0719 8.55041 15.0719C7.07742 15.0719 5.64693 15.4369 4.52193 16.0993C3.24644 16.8516 2.38845 17.9469 2.04195 19.2694C1.99124 19.4597 1.98644 19.6583 2.02792 19.8506C2.06939 20.0428 2.15606 20.2236 2.28145 20.3795C2.40042 20.5247 2.55284 20.642 2.72698 20.7224C2.90112 20.8028 3.09234 20.8442 3.28594 20.8433H8.83591C8.92959 20.8433 9.02028 20.8121 9.09219 20.755C9.1641 20.6979 9.21267 20.6187 9.22941 20.5311C9.23491 20.5012 9.24191 20.4712 9.24991 20.4418C9.67391 18.8232 10.6674 17.4556 12.1354 16.4586C12.1894 16.4216 12.2328 16.3724 12.2617 16.3154C12.2907 16.2585 12.3042 16.1955 12.3011 16.1323C12.2979 16.0691 12.2783 16.0077 12.2438 15.9536C12.2094 15.8994 12.1613 15.8543 12.1039 15.8223C12.0254 15.7786 11.9354 15.7325 11.8329 15.685Z" fill="currentColor"/></svg>',
  hd: '<svg viewBox="0 0 28 28" fill="none"><path d="M8.5 3.25H15.375V8.75C15.375 9.52344 15.9766 10.125 16.75 10.125H22.25V22.5C22.25 24.0469 21.0039 25.25 19.5 25.25H8.5C6.95312 25.25 5.75 24.0469 5.75 22.5V6C5.75 4.49609 6.95312 3.25 8.5 3.25ZM16.75 3.25L22.25 8.75H16.75V3.25ZM9.1875 6C8.80078 6 8.5 6.34375 8.5 6.6875C8.5 7.07422 8.80078 7.375 9.1875 7.375H11.9375C12.2812 7.375 12.625 7.07422 12.625 6.6875C12.625 6.34375 12.2812 6 11.9375 6H9.1875ZM9.1875 8.75C8.80078 8.75 8.5 9.09375 8.5 9.4375C8.5 9.82422 8.80078 10.125 9.1875 10.125H11.9375C12.2812 10.125 12.625 9.82422 12.625 9.4375C12.625 9.09375 12.2812 8.75 11.9375 8.75H9.1875ZM11.5078 19.6641L11.9375 18.2461L12.625 20.6523C12.7109 20.9102 12.9688 21.125 13.2266 21.125C13.5273 21.168 13.7852 21.0391 13.9141 20.7812L14.3008 20.0078C14.3438 19.8789 14.5156 19.75 14.6875 19.75C14.8164 19.75 14.9883 19.8789 15.0312 20.0078L15.418 20.7812C15.5469 20.9961 15.7617 21.125 16.0625 21.125H18.8125C19.1562 21.125 19.5 20.8242 19.5 20.4375C19.5 20.0938 19.1562 19.75 18.8125 19.75H16.4492L16.2773 19.4062C15.9766 18.7617 15.332 18.375 14.6875 18.375C14.2578 18.375 13.8281 18.5469 13.5273 18.8047L13.0117 17.1719C12.8828 16.6562 12.4102 16.3125 11.9375 16.3125C11.4219 16.3125 10.9492 16.6562 10.8203 17.1719L10.1758 19.2773C10.0898 19.5781 9.83203 19.75 9.53125 19.75H9.1875C8.80078 19.75 8.5 20.0938 8.5 20.4375C8.5 20.8242 8.80078 21.125 9.1875 21.125H9.53125C10.4336 21.125 11.25 20.5664 11.5078 19.6641Z" fill="currentColor"/></svg>',
  tt: '<svg viewBox="0 0 28 28" fill="none"><path d="M5.75 4.625H22.25C22.9805 4.625 23.625 5.26953 23.625 6C23.625 6.77344 22.9805 7.375 22.25 7.375H6.4375C6.05078 7.375 5.75 7.71875 5.75 8.0625C5.75 8.44922 6.05078 8.75 6.4375 8.75H22.25C23.7539 8.75 25 9.99609 25 11.5V21.125C25 22.6719 23.7539 23.875 22.25 23.875H5.75C4.20312 23.875 3 22.6719 3 21.125V7.375C3 5.87109 4.20312 4.625 5.75 4.625ZM20.875 14.9375C20.1016 14.9375 19.5 15.582 19.5 16.3125C19.5 17.0859 20.1016 17.6875 20.875 17.6875C21.6055 17.6875 22.25 17.0859 22.25 16.3125C22.25 15.582 21.6055 14.9375 20.875 14.9375Z" fill="currentColor"/></svg>',
  nv: '<svg viewBox="0 0 28 28" fill="none"><path d="M18 23V21C18 19.9391 17.5786 18.9217 16.8284 18.1716C16.0783 17.4214 15.0609 17 14 17H7C5.93913 17 4.92172 17.4214 4.17157 18.1716C3.42143 18.9217 3 19.9391 3 21V23M25 13H19M14.5 9C14.5 11.2091 12.7091 13 10.5 13C8.29086 13 6.5 11.2091 6.5 9C6.5 6.79086 8.29086 5 10.5 5C12.7091 5 14.5 6.79086 14.5 9Z" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bc: '<svg viewBox="0 0 28 28" fill="none"><path d="M6.58489 26H4.18946C3.61768 26 3.06932 25.7291 2.66502 25.2468C2.26071 24.7646 2.03357 24.1106 2.03357 23.4286V12.5714C2.03357 11.8894 2.26071 11.2354 2.66502 10.7532C3.06932 10.2709 3.61768 10 4.18946 10H6.58489C7.15667 10 7.70503 10.2709 8.10934 10.7532C8.51364 11.2354 8.74078 11.8894 8.74078 12.5714V23.4286C8.74078 24.1106 8.51364 24.7646 8.10934 25.2468C7.70503 25.7291 7.15667 26 6.58489 26ZM15.2085 26H12.813C12.2412 26 11.6929 25.7291 11.2886 25.2468C10.8843 24.7646 10.6571 24.1106 10.6571 23.4286V9.14286C10.6571 8.46087 10.8843 7.80682 11.2886 7.32458C11.6929 6.84235 12.2412 6.57143 12.813 6.57143H15.2085C15.7802 6.57143 16.3286 6.84235 16.7329 7.32458C17.1372 7.80682 17.3643 8.46087 17.3643 9.14286V23.4286C17.3643 24.1106 17.1372 24.7646 16.7329 25.2468C16.3286 25.7291 15.7802 26 15.2085 26ZM23.8105 26H21.415C20.8432 26 20.2949 25.7291 19.8906 25.2468C19.4863 24.7646 19.2591 24.1106 19.2591 23.4286V4.57143C19.2591 3.88944 19.4863 3.23539 19.8906 2.75315C20.2949 2.27092 20.8432 2 21.415 2H23.8105C24.3822 2 24.9306 2.27092 25.3349 2.75315C25.7392 3.23539 25.9663 3.88944 25.9663 4.57143V23.4286C25.9663 24.1106 25.7392 24.7646 25.3349 25.2468C24.9306 25.7291 24.3822 26 23.8105 26Z" fill="currentColor"/></svg>',
  dn: '<svg viewBox="0 0 28 28" fill="none"><path d="M14.9334 4L5.6001 16H14.0001L13.0668 24L22.4001 12H14.0001L14.9334 4Z" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>'
};
/* Icon lịch (ô ngày) và mũi tên chevron mảnh – lấy từ Figma */
const CAL_SVG = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><path d="M14.25 3H3.75C2.92157 3 2.25 3.67157 2.25 4.5V15C2.25 15.8284 2.92157 16.5 3.75 16.5H14.25C15.0784 16.5 15.75 15.8284 15.75 15V4.5C15.75 3.67157 15.0784 3 14.25 3Z" stroke="#5D8790" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/><path d="M12 1.5V4.5M6 1.5V4.5M2.25 7.5H15.75" stroke="#5D8790" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const CHEV_SVG = '<svg class="chev" width="16" height="16" viewBox="6 9 16 13" fill="none"><path d="M7 11.6675L14 19.4453L21 11.6675" stroke="#6B8E88" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

function renderLayout(user, activeKey) {
  const parent = user.vaiTro === 'CHU_TRO' ? (MENU_OF[activeKey] || activeKey) : activeKey;
  const menu = MENUS[user.vaiTro].map(([k, label, icon]) =>
    `<li><a href="${k}.html" class="${k === parent ? 'active' : ''}">${MENU_ICON[icon] ? `<span class="mi">${MENU_ICON[icon]}</span>` : `<i class="${icon}"></i>`}${label}</a></li>`).join('');
  const aside = document.createElement('aside');
  aside.className = 'sidebar';
  aside.innerHTML = `
    <div class="brand">${LOGO_SVG}
      <div><b>Nhà trọ Bác Hậu</b><small>${ROLE_NAME[user.vaiTro]}</small></div></div>
    <ul class="menu">${menu}</ul>`;

  // Chuông thông báo (chấm đỏ khi có thông báo chưa đọc)
  const key = user.vaiTro === 'NGUOI_THUE' ? 'NT:' + user.nguoiThueId : user.vaiTro;
  const notices = DB.all('thongBao').filter(t => t.den === key).sort((a, b) => b.ngay.localeCompare(a.ngay));
  const unread = notices.some(t => !t.daDoc);
  const sub = user.vaiTro === 'NHAN_VIEN' ? `<small>${user.tenDangNhap} · Nhân viên</small>` : '';
  const top = document.createElement('header');
  top.className = 'topbar';
  top.innerHTML = `
    <div style="position:relative">
      <button class="bell" id="bellBtn" title="Thông báo"><i class="fa-regular fa-bell"></i>${unread ? '<span class="dot"></span>' : ''}</button>
      <div class="dropdown notice-list" id="bellMenu">
        ${notices.length ? notices.map(t => `<div class="item">${t.noiDung}<br><small>${fmtDate(t.ngay)}</small></div>`).join('') : '<div class="item">Không có thông báo</div>'}
      </div>
    </div>
    <div class="user" id="userBox"><div><b>${Auth.displayName(user)}</b>${sub}</div>
      <button class="user-chev" id="userChev" title="Tài khoản">${CHEV_SVG}</button><div class="avatar"><i class="fa-solid fa-user"></i></div>
      <div class="dropdown user-menu" id="userMenu"><button type="button" id="btnLogout"><i class="fa-solid fa-right-from-bracket"></i> Đăng xuất</button></div></div>`;
  document.body.prepend(top);
  document.body.prepend(aside);
  document.body.classList.add({ CHU_TRO: 'role-ct', NHAN_VIEN: 'role-nv', NGUOI_THUE: 'role-nt' }[user.vaiTro]);
  enhanceDates();   // mọi ô ngày hiển thị dd/mm/yyyy

  const bm = top.querySelector('#bellMenu');
  top.querySelector('#bellBtn').addEventListener('click', e => {
    e.stopPropagation(); bm.classList.toggle('open');
    if (notices.some(t => !t.daDoc)) { notices.forEach(t => t.daDoc = true); API.post('/thong-bao/da-doc', {}, { khongTaiLai: true }); }
    const d = top.querySelector('.bell .dot'); if (d) d.remove();
  });
  document.addEventListener('click', () => bm.classList.remove('open'));
  // Bấm chevron cạnh tên -> hiện "Đăng xuất"; đăng xuất thì huỷ phiên trên máy chủ rồi về trang đăng nhập
  const um = top.querySelector('#userMenu');
  top.querySelector('#userChev').addEventListener('click', e => { e.stopPropagation(); bm.classList.remove('open'); um.classList.toggle('open'); });
  document.addEventListener('click', () => um.classList.remove('open'));
  top.querySelector('#btnLogout').addEventListener('click', async e => {
    e.stopPropagation();
    try { await fetch('/api/dang-xuat', { method: 'POST', credentials: 'same-origin' }); } catch (err) { /* vẫn về trang đăng nhập */ }
    sessionStorage.clear();
    location.href = '../index.html';
  });

  Flash.show();   // hiện thông báo được gửi từ trang trước (nếu có)
}

/* Thông báo chuyển trang: lưu lại để trang sau hiện popup (VD: tạo phòng xong -> về danh sách -> hiện "Tạo ... thành công!") */
const Flash = {
  set(type, msg, extra) { sessionStorage.setItem('qlpt-flash', JSON.stringify({ type, msg, extra })); },
  show() {
    let f = null;
    try { f = JSON.parse(sessionStorage.getItem('qlpt-flash')); } catch (e) { }
    if (!f) return;
    sessionStorage.removeItem('qlpt-flash');
    Modal.alert(f.type, f.msg, f.extra);
  }
};

/* ---------- 3. Định dạng ---------- */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => [...(root || document).querySelectorAll(sel)];
const qs = name => new URLSearchParams(location.search).get(name);

const num = n => (Number(n) || 0).toLocaleString('vi-VN');
function fmtMoney(n) { return num(n) + ' đ'; }        // 1.500.000 đ
function fmtMoneyRoom(n) { return num(n) + 'đ'; }     // 2.500.000đ (màn hình Phòng trọ)
function fmtVND(n) { return num(n) + ' VNĐ'; }       // 1.500.000 VNĐ (màn hình Người thuê)
function fmtFee(n, unit) { return Number(n) === 0 ? 'Miễn phí' : fmtMoney(n) + (unit || ''); }
function fmtDate(iso) { if (!iso) return '—'; const [y, m, d] = iso.split('-'); return `${d}/${m}/${y}`; }
function fmtPhone(s) { return s ? String(s).replace(/(\d{4})(\d{3})(\d{3})/, '$1 $2 $3') : '—'; }
function toISO(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
function todayISO() { return toISO(new Date()); }
function nowTime() { const d = new Date(); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); }
function addDays(iso, n) { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return toISO(d); }
/* Cộng tháng, giữ ngày cuối tháng: 31/10 + 3 tháng = 31/01 */
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const last = new Date(y, m - 1 + n + 1, 0).getDate();
  return toISO(new Date(y, m - 1 + n, Math.min(d, last)));
}
function daysBetween(a, b) { return Math.round((new Date(b + 'T00:00:00') - new Date(a + 'T00:00:00')) / 86400000); }
function currentPeriod() { const d = new Date(); return String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear(); }
function periodKey(p) { return p.slice(3) + p.slice(0, 2); }      // "10/2026" -> "202610" để sắp xếp
/* Ô tiền: tự thêm dấu chấm khi gõ số (2500000 -> 2.500.000); gõ chữ thì giữ nguyên để báo "không hợp lệ" */
function moneyInput(el) {
  el.addEventListener('input', () => {
    const s = el.value.trim();
    if (!/^-?[\d.]*$/.test(s)) return;
    const neg = s.startsWith('-'), v = s.replace(/\D/g, '');
    el.value = v ? (neg ? '-' : '') + Number(v).toLocaleString('vi-VN') : (neg ? '-' : '');
  });
}
function parseMoney(s) { s = String(s || '').trim(); if (!/^-?[\d.\s]+$/.test(s)) return NaN; return Number(s.replace(/[.\s]/g, '')); }
/* Bỏ dấu tiếng Việt + chữ thường: tìm "nguyen" vẫn ra "Nguyễn" */
function normalizeVN(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[đĐ]/g, 'd').toLowerCase().trim(); }
function esc(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

/* Nhãn trạng thái có màu */
const PILL_COLOR = {
  'Đang ở': 'green', 'Đang thuê': 'green', 'Đang hiệu lực': 'green', 'Đã thanh toán đủ': 'green', 'Đã thanh toán': 'green', 'Đã xác nhận': 'green', 'Đang làm việc': 'green', 'Đã ghi': 'green',
  'Trống': 'blue',
  'Sắp trống': 'yellow', 'Sắp hết hạn': 'yellow', 'Còn nợ': 'yellow',
  'Quá hạn': 'red', 'Chưa thanh toán': 'red', 'Đã từ chối': 'red',
  'Dự kiến thuê': 'purple', 'Chờ nhận phòng': 'purple', 'Chờ xác nhận': 'purple', 'Chưa ghi': 'purple', 'Đang giữ chỗ': 'purple',
  'Đã trả phòng': 'grey', 'Đã thanh lý': 'grey', 'Đã nghỉ việc': 'grey', 'Đã chuyển đi': 'grey'
};
function pill(status, dot) { return `<span class="pill ${PILL_COLOR[status] || 'grey'}${dot === false ? '' : ' dot'}">${status}</span>`; }

/* ---------- 4. Hộp thoại ---------- */
const Modal = {
  _open(html, wide) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="modal ${wide ? 'wide' : ''}">${html}</div>`;
    document.body.appendChild(ov);
    return ov;
  },
  /* type: success | error | warning. Chỉ đóng khi bấm "Đóng" */
  alert(type, msg, extra, btnText) {
    const icon = { success: 'fa-circle-check', error: 'fa-circle-xmark', warning: 'fa-triangle-exclamation' }[type];
    return new Promise(res => {
      const ico = type === 'success' ? OK_SVG : `<i class="fa-regular ${icon}"></i>`;   // dấu tích xanh lá lấy từ Figma
      const ov = this._open(`<div class="ico ${type}">${ico}</div><p class="msg">${msg}</p>
        ${extra ? `<div class="extra">${extra}</div>` : ''}
        <div class="btns"><button class="btn btn-dong" data-close>${btnText || 'Đóng'}</button></div>`);
      ov.querySelector('[data-close]').onclick = () => { ov.remove(); res(); };
    });
  },
  /* Hộp xác nhận, trả về true khi bấm "Xác nhận". cancelFirst: nút Hủy đứng trước (theo Figma từng màn) */
  confirm(msg, cancelFirst) {
    return new Promise(res => {
      const ok = '<button class="btn btn-primary" data-ok>Xác nhận</button>', no = '<button class="btn" data-cancel>Hủy</button>';
      const ov = this._open(`<div class="ico">${WARN_SVG}</div><p class="msg">${msg}</p>
        <div class="btns">${cancelFirst ? no + ok : ok + no}</div>`);
      ov.querySelector('.modal').classList.add('confirm');
      ov.querySelector('[data-ok]').onclick = () => { ov.remove(); res(true); };
      ov.querySelector('[data-cancel]').onclick = () => { ov.remove(); res(false); };
    });
  },
  custom(html, wide) { return this._open(html, wide); }
};
/* Icon thành công: dấu tích trong vòng tròn xanh lá (xuất từ Figma) */
const OK_SVG = '<svg width="48" height="48" viewBox="0 0 48 48" fill="none"><path d="M44 22.1597V23.9997C43.9975 28.3126 42.601 32.5091 40.0187 35.9634C37.4363 39.4177 33.8066 41.9447 29.6707 43.1675C25.5349 44.3904 21.1145 44.2435 17.0689 42.7489C13.0234 41.2543 9.56931 38.4919 7.22192 34.8739C4.87453 31.2558 3.75958 26.9759 4.04335 22.6724C4.32712 18.3689 5.99441 14.2724 8.79656 10.9939C11.5987 7.71537 15.3856 5.43049 19.5924 4.48002C23.7992 3.52955 28.2005 3.9644 32.14 5.71973M44 7.99973L24 28.0197L18 22.0197" stroke="#2DB376" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
/* Icon cảnh báo: tam giác vàng, dấu chấm than đen (giống Figma) */
const WARN_SVG = '<svg viewBox="0 0 44 40"><path d="M19.4 2.6a3 3 0 0 1 5.2 0l18.6 32.4A3 3 0 0 1 40.6 39.5H3.4A3 3 0 0 1 .8 35L19.4 2.6z" fill="#FFD43B"/><rect x="20" y="12" width="4" height="15" rx="2" fill="#1F1F1F"/><circle cx="22" cy="32" r="2.3" fill="#1F1F1F"/></svg>';
const SYS_ERR = 'Đã xảy ra lỗi hệ thống.<br>Vui lòng thử lại sau!';

/* ---------- 5. Lỗi ô nhập ---------- */
function setErr(id, msg) {
  const input = document.getElementById(id);
  const field = input.closest('.field');
  field.classList.add('has-error');
  let e = field.querySelector(':scope > .err');
  if (!e) { e = document.createElement('div'); e.className = 'err'; field.appendChild(e); }
  e.textContent = msg;
  return false;
}
function clearErrs(root) {
  $$('.field.has-error', root).forEach(f => f.classList.remove('has-error'));
  $$('.err', root).forEach(e => e.textContent = '');
}
/* Ô có thuộc tính required mà bỏ trống -> "Không được để trống!" */
function checkRequired(root) {
  let ok = true;
  $$('[required]', root).forEach(el => {
    if (!el.disabled && el.offsetParent !== null && String(el.value).trim() === '') { setErr(el.id, 'Không được để trống!'); ok = false; }
  });
  return ok;
}
const RE_CCCD = /^\d{12}$/, RE_SDT = /^0\d{9}$/;
const digits = s => String(s || '').replace(/\s/g, '');

/* ---------- 6. Bảng + phân trang ‹ 1 2 3 › ---------- */
function renderTable(tbody, rows, rowHTML, cols, emptyTitle, emptyText, pageSize, luonHienTrang) {
  pageSize = pageSize || 10;
  const pagerEl = tbody.closest('.table-wrap').querySelector('.pager');
  let page = 1;
  const draw = () => {
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="${cols}" class="empty"><b>${emptyTitle}</b>${emptyText || ''}</td></tr>`;
      if (pagerEl) pagerEl.innerHTML = '';
      return;
    }
    const pages = Math.ceil(rows.length / pageSize);
    page = Math.min(page, pages);
    tbody.innerHTML = rows.slice((page - 1) * pageSize, page * pageSize).map((r, i) => rowHTML(r, (page - 1) * pageSize + i + 1)).join('');
    if (pagerEl) {
      pagerEl.innerHTML = pages > 1 || luonHienTrang ? `<button data-p="${page - 1}" ${page === 1 ? 'disabled' : ''}>‹</button>` +
        Array.from({ length: pages }, (_, i) => `<button data-p="${i + 1}" class="${i + 1 === page ? 'active' : ''}">${i + 1}</button>`).join('') +
        `<button data-p="${page + 1}" ${page === pages ? 'disabled' : ''}>›</button>` : '';
      $$('button', pagerEl).forEach(b => b.onclick = () => { page = Number(b.dataset.p); draw(); });
    }
  };
  draw();
}
/* Ô thông tin chỉ đọc: nhãn nhỏ + giá trị */
const item = (k, v) => `<div><small>${k}</small><b>${v ?? '—'}</b></div>`;

/* ---------- 7. Hàm nghiệp vụ dùng chung ---------- */
const Biz = {
  phong(id) { return DB.find('phong', id); },
  soPhong(id) { const p = DB.find('phong', id); return p ? p.soPhong : '—'; },
  nguoiThue(id) { return DB.find('nguoiThue', id); },
  hopDong(id) { return DB.find('hopDong', id); },
  phongHienCo() { return DB.all('phong').filter(p => !p.daXoa); },

  /* Số người đang ở = người thuê + người ở cùng chưa chuyển đi */
  soNguoi(n) { return 1 + n.nguoiOCung.filter(o => o.trangThai !== 'Đã chuyển đi').length; },
  soNguoiO(phongId) {
    return DB.all('nguoiThue').filter(n => n.phongId === phongId && n.trangThai === 'Đang thuê').reduce((s, n) => s + this.soNguoi(n), 0);
  },
  nguoiGiuCho(phongId) { return DB.all('nguoiThue').find(n => n.phongId === phongId && n.trangThai === 'Dự kiến thuê'); },
  hdChoNhan(phongId) { return DB.all('hopDong').find(h => h.phongId === phongId && h.trangThai === 'Chờ nhận phòng'); },
  hdHieuLuc(phongId) { return DB.all('hopDong').find(h => h.phongId === phongId && h.trangThai === 'Đang hiệu lực'); },
  hdCuaNguoi(ntId) { return DB.all('hopDong').filter(h => h.nguoiThueId === ntId).sort((a, b) => b.ngayBatDau.localeCompare(a.ngayBatDau)); },

  /* Nhãn hợp đồng: Đang hiệu lực + Sắp hết hạn (còn ≤ 5 ngày) / Quá hạn */
  nhanHopDong(h) {
    if (h.trangThai !== 'Đang hiệu lực') return [h.trangThai];
    const con = daysBetween(todayISO(), h.ngayKetThuc);
    if (con < 0) return ['Đang hiệu lực', 'Quá hạn'];
    if (con <= 5) return ['Đang hiệu lực', 'Sắp hết hạn'];
    return ['Đang hiệu lực'];
  },
  pillsHopDong(h) { return this.nhanHopDong(h).map(s => pill(s)).join(''); },
  giaHanDuoc(h) { return this.nhanHopDong(h).length > 1 && !h.ngayTraDuKien; },
  thanhLyDuoc(h) { return ['Đang hiệu lực', 'Chờ nhận phòng'].includes(h.trangThai); },

  /* Phiếu thu */
  tongTien(p) { return p.tienPhong + p.tienDien + p.tienNuoc + p.phiWifi + p.phiVeSinh; },
  daThu(p) { return p.lanThanhToan.filter(l => l.trangThai === 'Đã xác nhận').reduce((s, l) => s + l.soTien, 0); },
  conThieu(p) { return this.tongTien(p) - this.daThu(p); },
  trangThaiPhieu(p) {
    const thu = this.daThu(p);
    if (thu <= 0) return 'Chưa thanh toán';
    return thu < this.tongTien(p) ? 'Còn nợ' : 'Đã thanh toán đủ';
  },
  lanChoXacNhan(p) { return p.lanThanhToan.find(l => l.trangThai === 'Chờ xác nhận'); },
  lanCuoi(p) { return [...p.lanThanhToan].sort((a, b) => (b.ngay + b.gio).localeCompare(a.ngay + a.gio))[0]; },
  /* Cột "Trạng thái xác nhận": trạng thái của lần thanh toán gần nhất */
  trangThaiXacNhan(p) { const l = this.lanCuoi(p); return l ? l.trangThai : null; },
  hanHienTai(p) { return p.ngayHenTra || p.hanThanhToan; },
  /* Hiện thêm mã hợp đồng dưới kỳ khi người thuê có phiếu thu ở nhiều hợp đồng */
  nhieuHopDong(ntId) { return new Set(DB.all('phieuThu').filter(p => this.hopDong(p.hopDongId).nguoiThueId === ntId).map(p => p.hopDongId)).size > 1; },

  /* Thông báo do máy chủ tự tạo khi xử lý API (xác nhận, từ chối, gia hạn...), giao diện không cần gửi */
  guiThongBao() { },
  /* Đọc ảnh người dùng chọn thành chuỗi dataURL để lưu và xem trước */
  docAnh(file) { return new Promise(res => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(file); }); }
};

/* ---------- 8. Ô ngày dd/mm/yyyy ----------
   Đổi mọi <input type="date"> thành ô chữ hiển thị dd/mm/yyyy (kèm nút mở lịch).
   Code các trang vẫn đọc/ghi .value theo dạng yyyy-mm-dd như cũ nên không phải sửa. */
function enhanceDates(root) {
  const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  $$('input[type=date]:not(.dp-native)', root).forEach(el => {
    const wrap = document.createElement('div'); wrap.className = 'date-wrap';
    el.parentNode.insertBefore(wrap, el); wrap.appendChild(el);
    const nat = document.createElement('input'); nat.type = 'date'; nat.className = 'dp-native'; nat.tabIndex = -1;
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'dp-btn';
    btn.innerHTML = el.dataset.icon === 'chevron' ? CHEV_SVG : CAL_SVG;   // icon lấy từ Figma
    wrap.append(nat, btn);
    const iso = el.getAttribute('value') || '';
    el.type = 'text'; el.maxLength = 10; el.autocomplete = 'off';
    if (!el.placeholder) el.placeholder = 'dd/mm/yyyy';
    Object.defineProperty(el, 'value', {
      get() {
        const t = proto.get.call(el).trim();
        if (!t) return '';
        let m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
        if (m) return `${m[3]}-${m[2]}-${m[1]}`;
        m = t.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? t : '0000-00-00';          // gõ sai định dạng -> coi là ngày không hợp lệ
      },
      set(v) { proto.set.call(el, v ? (/^\d{4}-\d{2}-\d{2}$/.test(v) ? fmtDate(v) : v) : ''); }
    });
    if (iso) el.value = iso;
    // Gõ số tự chèn dấu "/": 15112026 -> 15/11/2026
    el.addEventListener('input', () => {
      const raw = proto.get.call(el);
      if (/^[\d/]*$/.test(raw)) { const d = raw.replace(/\D/g, '').slice(0, 8); proto.set.call(el, [d.slice(0, 2), d.slice(2, 4), d.slice(4)].filter(Boolean).join('/')); }
    });
    btn.onclick = () => { nat.value = /^\d{4}-/.test(el.value) && el.value !== '0000-00-00' ? el.value : ''; try { nat.showPicker(); } catch (e) { nat.click(); } };
    if (el.dataset.icon === 'chevron') el.addEventListener('click', () => btn.click());   // ô kiểu Figma: bấm vào là mở lịch
    nat.onchange = () => { el.value = nat.value; el.dispatchEvent(new Event('input', { bubbles: true })); };
  });
}

/* ---------- 9. Ô thả xuống tự vẽ (thay danh sách mặc định của trình duyệt) ----------
   Thẻ <select> gốc vẫn giữ nguyên (ẩn, trong suốt) làm nguồn dữ liệu, nên code các trang
   đọc/ghi .value như cũ. Phần hiển thị và danh sách được vẽ lại theo Figma:
   nền trắng, viền mảnh, bo góc, bóng nhẹ, mục đang chọn tô xanh teal, mục không chọn được bị làm mờ. */
function dongBoSelect(sel, ve) {
  // Khi trang gán .value / .selectedIndex bằng code hoặc thay danh sách option -> vẽ lại
  const pv = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value');
  const pi = Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'selectedIndex');
  Object.defineProperty(sel, 'value', { get() { return pv.get.call(sel); }, set(v) { pv.set.call(sel, v); ve(); } });
  Object.defineProperty(sel, 'selectedIndex', { get() { return pi.get.call(sel); }, set(v) { pi.set.call(sel, v); ve(); } });
  sel.addEventListener('change', ve);
  new MutationObserver(ve).observe(sel, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
}
const dongHetDanhSach = except => $$('.cselect.open, .csel.open').forEach(x => x !== except && x.classList.remove('open'));
document.addEventListener('click', () => dongHetDanhSach());

/* a) Ô chọn trong biểu mẫu: <select class="input"> */
function enhanceSelect(sel) {
  if (sel.dataset.csel) return; sel.dataset.csel = 1;
  const wrap = document.createElement('div'); wrap.className = 'csel';
  if (sel.dataset.list) wrap.classList.add('list-' + sel.dataset.list);
  sel.parentNode.insertBefore(wrap, sel); wrap.appendChild(sel);
  const box = document.createElement('div'); box.className = 'csel-box'; box.tabIndex = 0;
  const list = document.createElement('div'); list.className = 'csel-list';
  wrap.append(box, list);
  const ve = () => {
    const o = sel.options[sel.selectedIndex];
    const ph = !o || (o.value === '' && (o.disabled || o.hidden));
    box.classList.toggle('ph', ph); box.classList.toggle('dis', sel.disabled);
    box.innerHTML = `<span>${o ? o.text : ''}</span>${CHEV_SVG}`;
    list.innerHTML = [...sel.options].map((x, i) => x.hidden ? '' :
      `<div data-i="${i}" class="${i === sel.selectedIndex ? 'sel' : ''} ${x.disabled ? 'dis' : ''}">${x.text}</div>`).join('');
  };
  list.addEventListener('click', e => {
    e.stopPropagation();
    const d = e.target.closest('[data-i]'); if (!d || d.classList.contains('dis')) return;
    sel.selectedIndex = Number(d.dataset.i); wrap.classList.remove('open');
    sel.dispatchEvent(new Event('change', { bubbles: true }));
  });
  box.addEventListener('click', e => {
    e.stopPropagation(); if (sel.disabled) return;
    dongHetDanhSach(wrap); wrap.classList.toggle('open');
    const s = list.querySelector('.sel'); if (s) list.scrollTop = s.offsetTop - 40;
  });
  dongBoSelect(sel, ve); ve();
}
function enhanceSelects(root) { $$('select.input', root).forEach(enhanceSelect); }

/* b) Bộ lọc trên thanh công cụ: <label class="filter"><span>Nhãn:</span><select></label>
   variant: 'teal' (Thu tiền: mục chọn nền xanh, chữ đậm) hoặc 'soft' (mục chọn nền xanh nhạt, chữ thường) */
function customSelect(label, variant) {
  if (label.classList.contains('cselect')) return;
  const sel = label.querySelector('select'), cap = label.querySelector('span');
  label.classList.add('cselect', variant);
  const btn = document.createElement('div'); btn.className = 'cs-btn';
  const list = document.createElement('div'); list.className = 'cs-list';
  cap.remove(); label.append(btn, list);
  const ve = () => {
    const o = sel.options[sel.selectedIndex];
    btn.innerHTML = `<span><span class="cs-cap">${cap.textContent}</span> <b>${o ? o.text : ''}</b></span>${CHEV_SVG}`;
    list.innerHTML = [...sel.options].map((x, i) => `<div data-i="${i}" class="${i === sel.selectedIndex ? 'sel' : ''}">${x.text}</div>`).join('');
  };
  list.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    const d = e.target.closest('[data-i]'); if (!d) return;
    sel.selectedIndex = Number(d.dataset.i); label.classList.remove('open');
    sel.dispatchEvent(new Event('change'));
  });
  label.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); dongHetDanhSach(label); label.classList.toggle('open'); });
  dongBoSelect(sel, ve); ve();
}

/* c) Ô số điện thoại: chỉ nhận chữ số, tối đa 10 số (CCCD đã giới hạn 12 số bằng maxlength) */
const LA_O_SDT = el => el.matches && el.matches('input.input') && !el.readOnly &&
  (/sdt/i.test(el.id) || /^s\d+$/.test(el.id) || el.dataset.phone !== undefined);
document.addEventListener('input', e => {
  const el = e.target; if (!LA_O_SDT(el)) return;
  const d = el.value.replace(/\D/g, '').slice(0, 10);
  if (el.value !== d) el.value = d;
});
document.addEventListener('focusin', e => {   // bỏ dấu cách của số đã định dạng sẵn để sửa cho dễ
  const el = e.target; if (LA_O_SDT(el) && /\s/.test(el.value)) el.value = el.value.replace(/\D/g, '').slice(0, 10);
});

/* Sau khi trang dựng xong: đổi mọi ô chọn và bộ lọc sang kiểu Figma; ô mới thêm sau cũng tự đổi */
document.addEventListener('DOMContentLoaded', () => {
  enhanceSelects(document);
  $$('.toolbar label.filter').forEach(l => customSelect(l, 'soft'));
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    if (n.matches('select.input')) enhanceSelect(n); else enhanceSelects(n);
    if (n.querySelector && n.querySelector('input[type=date]:not(.dp-native)')) enhanceDates(n);
  }))).observe(document.body, { childList: true, subtree: true });
});

/* Dòng "nhãn ....... giá trị" trong popup (tài khoản mới cấp) */
const kv = (k, v) => `<div class="kv"><span>${k}</span><b>${v}</b></div>`;
