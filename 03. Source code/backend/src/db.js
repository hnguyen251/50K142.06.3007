/* =========================================================
   db.js – Kết nối cơ sở dữ liệu
   - Mặc định: SQL Server qua thư viện "mssql" (cấu hình trong file .env)
   - DB_DRIVER=sqlite: chỉ dùng khi chạy kiểm thử tự động (không cần SQL Server)
   Hai hàm dùng ở mọi nơi:
     query(sql, params)  -> mảng dòng kết quả
     tx(async q => {...}) -> chạy nhiều câu lệnh trong 1 giao dịch (lỗi thì huỷ hết)
   Tham số trong câu SQL viết dạng @ten, ví dụ: query('SELECT * FROM Phong WHERE MaPhong = @ma', { ma: 'PH0001' })
   ========================================================= */
const fs = require('fs');
const path = require('path');

const DRIVER = process.env.DB_DRIVER || 'mssql';
let pool = null;      // mssql
let lite = null;      // sqlite (kiểm thử)

/* Chuẩn hoá giá trị trả về cho giống nhau giữa 2 loại CSDL:
   CHAR(n) của SQL Server có dấu cách thừa ở cuối -> cắt bỏ; DATE/DATETIME -> chuỗi; BIT -> true/false */
const pad = n => String(n).padStart(2, '0');
function chuanHoa(v, ten) {
  if (v instanceof Date) {   // mssql trả Date (giờ UTC = đúng giờ đã lưu)
    const d = `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
    const t = `${pad(v.getUTCHours())}:${pad(v.getUTCMinutes())}:${pad(v.getUTCSeconds())}`;
    return /^(NgayThanhToan|NgayTao)$/.test(ten) ? `${d}T${t}` : d;
  }
  if (typeof v === 'string') return v.replace(/\s+$/, '');
  return v;
}
const BIT = /^(DaXoa|ChuaCoCCCD|DaDoc)$/;
function chuanHoaDong(row) {
  const o = {};
  for (const k of Object.keys(row)) {
    let v = chuanHoa(row[k], k);
    if (BIT.test(k)) v = !!v;
    o[k] = v;
  }
  return o;
}

async function ketNoi() {
  if (DRIVER === 'sqlite') {
    const { DatabaseSync } = require('node:sqlite');
    lite = new DatabaseSync(process.env.SQLITE_FILE || ':memory:');
    lite.exec('PRAGMA foreign_keys = ON');
    return;
  }
  const sql = require('mssql');
  pool = await new sql.ConnectionPool({
    server: process.env.DB_SERVER || 'localhost',
    port: Number(process.env.DB_PORT || 1433),
    database: process.env.DB_NAME || 'QLPhongTro',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: { encrypt: false, trustServerCertificate: true, instanceName: process.env.DB_INSTANCE || undefined },
    pool: { max: 10 }
  }).connect();
}

/* Chạy 1 câu lệnh trên một "nơi chạy" (pool hoặc transaction) */
async function chay(noiChay, cauLenh, thamSo = {}) {
  if (DRIVER === 'sqlite') {
    const ten = new Set([...cauLenh.matchAll(/@(\w+)/g)].map(m => m[1]));
    const p = {};
    for (const k of ten) {
      let v = thamSo[k];
      if (v === undefined) v = null;
      if (typeof v === 'boolean') v = v ? 1 : 0;
      p[k] = v;
    }
    const st = lite.prepare(boN(cauLenh));
    if (/^\s*(SELECT|WITH)\b/i.test(cauLenh)) return st.all(p).map(chuanHoaDong);
    st.run(p); return [];
  }
  const req = noiChay.request();
  for (const [k, v] of Object.entries(thamSo)) req.input(k, v === undefined ? null : v);
  const kq = await req.query(cauLenh);
  return (kq.recordset || []).map(chuanHoaDong);
}

const query = (cauLenh, thamSo) => chay(pool, cauLenh, thamSo);

async function tx(fn) {
  if (DRIVER === 'sqlite') {
    lite.exec('BEGIN');
    try { const kq = await fn((c, p) => chay(null, c, p)); lite.exec('COMMIT'); return kq; }
    catch (e) { lite.exec('ROLLBACK'); throw e; }
  }
  const sql = require('mssql');
  const t = new sql.Transaction(pool);
  await t.begin();
  try { const kq = await fn((c, p) => chay(t, c, p)); await t.commit(); return kq; }
  catch (e) { try { await t.rollback(); } catch (_) { /* đã huỷ */ } throw e; }
}

/* Chạy một file .sql (tách theo dòng "GO" như SSMS) */
async function chayFileSql(tenFile) {
  let noiDung = fs.readFileSync(path.join(__dirname, '..', 'database', tenFile), 'utf8');
  if (DRIVER === 'sqlite') noiDung = sangSqlite(noiDung);
  const khoi = noiDung.split(/^\s*GO\s*$/im).map(s => s.trim()).filter(Boolean);
  for (const k of khoi) {
    if (DRIVER === 'sqlite') lite.exec(k);
    else await pool.request().batch(k);
  }
}
const boN = s => s.replace(/'(?:[^']|'')*'|N(?=')/g, m => (m === 'N' ? '' : m));   // SQLite không có tiền tố N'...'
/* Chỉ dùng khi kiểm thử: bỏ các lệnh riêng của SQL Server mà SQLite không hiểu */
function sangSqlite(s) {
  return s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*IF DB_ID[^\n]*\n/gim, '')
    .replace(/^\s*USE [^\n]*\n/gim, '')
    .replace(/IF OBJECT_ID\(N'(\w+)'\) IS NOT NULL DROP TABLE \w+;/g, 'DROP TABLE IF EXISTS $1;')
    .replace(/'(?:[^']|'')*'|N(?=')/g, m => (m === 'N' ? '' : m));   // bỏ tiền tố N'...' (chỉ ngoài chuỗi)
}

/* Sinh mã mới: tiền tố + 4 chữ số, ví dụ NT0009 */
async function maMoi(q, bang, cot, tienTo) {
  const rows = await q(`SELECT ${cot} AS ma FROM ${bang} WHERE ${cot} LIKE @tt`, { tt: tienTo + '%' });
  const max = rows.reduce((m, r) => Math.max(m, Number(r.ma.slice(tienTo.length)) || 0), 0);
  return tienTo + String(max + 1).padStart(4, '0');
}

module.exports = { ketNoi, query, tx, chayFileSql, maMoi, DRIVER };
