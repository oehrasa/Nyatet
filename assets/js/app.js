/* ==========================================================
   NYATET. — logika bersama untuk semua halaman
   ========================================================== */
const STORE_KEY = "dataKeuanganElegan"; // sama dengan versi lama → data lama tetap terbaca
const CORRUPT_KEY = STORE_KEY + "_corrupt"; // menyimpan nilai corrupt agar tidak hilang
const MAX_SNAPSHOTS = 10;
const SNAPSHOT_PATH = "nyatet-snapshots.json";
const SNAPSHOT_DIR = "DATA";
const ICON = "assets/icons/";

// Validasi data transaksi: array; tiap item punya id (int), type (income/expense),
// date ("YYYY-MM-DD"), amount (number), desc (string), category (sesuai type).
function isValidData(list) {
  if (!Array.isArray(list)) return false;
  const cats = {};
  Object.keys(CATEGORIES).forEach((k) => cats[k] = new Set(CATEGORIES[k].map((c) => c.name)));
  for (const x of list) {
    if (!x || typeof x !== "object") return false;
    if (typeof x.id !== "number" || !Number.isInteger(x.id)) return false;
    if (x.type !== "income" && x.type !== "expense") return false;
    if (typeof x.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return false;
    if (typeof x.amount !== "number" || !Number.isFinite(x.amount)) return false;
    if (typeof x.desc !== "string") return false;
    if (typeof x.category !== "string" || !cats[x.type] || !cats[x.type].has(x.category)) return false;
  }
  return true;
}

// Perbaiki data yang masih bisa dipulihkan: kategori tidak dikenal -> "Lainnya",
// desc yang tidak berupa string -> kategori. Jika ada field wajib yang tidak
// bisa dipulihkan (id, type, date, amount), data tetap dianggap rusak.
function repairData(list) {
  if (!Array.isArray(list)) return null;
  const cats = {};
  Object.keys(CATEGORIES).forEach((k) => cats[k] = new Set(CATEGORIES[k].map((c) => c.name)));
  const out = [];
  for (const x of list) {
    if (!x || typeof x !== "object") return null;
    if (typeof x.id !== "number" || !Number.isInteger(x.id)) return null;
    if (x.type !== "income" && x.type !== "expense") return null;
    if (typeof x.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(x.date)) return null;
    if (typeof x.amount !== "number" || !Number.isFinite(x.amount)) return null;
    let category = x.category;
    if (typeof category !== "string" || !cats[x.type] || !cats[x.type].has(category)) category = "Lainnya";
    let desc = x.desc;
    if (typeof desc !== "string") desc = category;
    out.push({ id: x.id, type: x.type, date: x.date, amount: x.amount, desc: desc, category: category });
  }
  return out;
}

// Kembalikan list yang valid; jika belum valid, coba perbaiki; null jika tidak bisa.
function coerceData(list) {
  if (isValidData(list)) return list;
  return repairData(list);
}

let dataCorrupt = false;

// Nilai mentah (corrupt) yang disimpan di kunci terpisah, untuk export.
function rawCorrupt() {
  try { return localStorage.getItem(CORRUPT_KEY); } catch (e) { return null; }
}

const Store = {
  get() {
    if (dataCorrupt) return [];
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (raw === null) return [];
      const parsed = JSON.parse(raw);
      // Data yang tidak lolos validasi: coba perbaiki dulu (kategori/desc),
      // lalu tulis kembali data yang sudah diperbaiki.
      const fixed = coerceData(parsed);
      if (!fixed) throw new Error("invalid data");
      if (fixed !== parsed) {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(fixed)); } catch (e) {}
      }
      return fixed;
    } catch (e) {
      // JSON rusak: simpan nilai mentah di kunci terpisah, blokir tulis,
      // dan tawarkan pemulihan dari snapshot terbaru.
      try { localStorage.setItem(CORRUPT_KEY, localStorage.getItem(STORE_KEY)); } catch (e2) {}
      dataCorrupt = true;
      return [];
    }
  },
  set(list) {
    if (dataCorrupt) return false;
    if (!isValidData(list)) return false;
    if (list.length === 0) snapshotCurrent();
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(list));
      if (list.length > 0) rememberSnapshot(list).catch(() => {});
      return true;
    } catch (e) { return false; }
  },
  restore(list) {
    const valid = coerceData(list);
    if (!valid) return false;
    snapshotCurrent();
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(valid));
      dataCorrupt = false;
      try { localStorage.removeItem(CORRUPT_KEY); } catch (e) {}
      if (valid.length > 0) rememberSnapshot(valid).catch(() => {});
      return true;
    } catch (e) { return false; }
  },
  isCorrupt() { return dataCorrupt; },
  clearCorrupt() {
    try { localStorage.removeItem(CORRUPT_KEY); } catch (e) {}
    dataCorrupt = false;
  },
  pref(key, val) {
    try {
      if (val === undefined) return localStorage.getItem("nyatet_" + key);
      localStorage.setItem("nyatet_" + key, val);
    } catch (e) { return null; }
  },
};

// Simpan snapshot data saat ini sebelum data ditimpa (reset atau restore),
// supaya data sebelum reset/restore tidak hilang dari daftar snapshot.
// Dihindari duplikat bila data itu sudah menjadi snapshot terbaru.
async function snapshotCurrent() {
  try {
    const cur = Store.get();
    if (!cur || cur.length === 0) return;
    const snaps = await loadSnapshots();
    if (snaps && snaps.length && JSON.stringify(snaps[snaps.length - 1]) === JSON.stringify(cur)) return;
    await rememberSnapshot(cur);
  } catch (e) {}
}

const CATEGORIES = {
  expense: [
    { name: "Makanan", icon: "cat-food.svg", color: "#f97316" },
    { name: "Transport", icon: "cat-transport.svg", color: "#0ea5e9" },
    { name: "Belanja", icon: "cat-shopping.svg", color: "#ec4899" },
    { name: "Tagihan", icon: "cat-bill.svg", color: "#8b5cf6" },
    { name: "Lainnya", icon: "cat-other-out.svg", color: "#64748b" },
  ],
  income: [
    { name: "Gaji", icon: "cat-salary.svg", color: "#16a34a" },
    { name: "Bonus", icon: "cat-bonus.svg", color: "#e11d48" },
    { name: "Investasi", icon: "cat-invest.svg", color: "#0a5fd6" },
    { name: "Lainnya", icon: "cat-other-in.svg", color: "#0d9488" },
  ],
};

const findCat = (trx) =>
  CATEGORIES[trx.type].find((c) => c.name === trx.category) ||
  CATEGORIES[trx.type][CATEGORIES[trx.type].length - 1];

const rupiah = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 0 }).format(n);

const rupiahShort = (n) => {
  const a = Math.abs(n), s = n < 0 ? "-" : "";
  if (a >= 1e9) return s + "Rp " + (a / 1e9).toFixed(1).replace(".", ",") + " M";
  if (a >= 1e6) return s + "Rp " + (a / 1e6).toFixed(1).replace(".", ",") + " jt";
  if (a >= 1e3) return s + "Rp " + Math.round(a / 1e3) + " rb";
  return s + "Rp " + a;
};

const parseDate = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const dateText = (s) => parseDate(s).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" });
const dateShort = (s) => parseDate(s).toLocaleDateString("id-ID", { day: "numeric", month: "short" });
const todayISO = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10); };

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const balanceOf = (list) => list.reduce((t, x) => (x.type === "income" ? t + x.amount : t - x.amount), 0);
const totals = (list) => list.reduce((t, x) => { t[x.type === "income" ? "inc" : "exp"] += x.amount; return t; }, { inc: 0, exp: 0 });

/* ---------- Snapshot data (10 terakhir) ----------
   Backend: Capacitor Filesystem (directory "DATA") di Android,
   IndexedDB di PWA. */
function isNativePlatform() {
  return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
}
function getFsPlugin() {
  return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.Filesystem) || null;
}
function openIndexedDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("nyatet-snapshots", 1);
    req.onupgradeneeded = () => { const db = req.result; if (!db.objectStoreNames.contains("snapshots")) db.createObjectStore("snapshots"); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function loadSnapshots() {
  if (isNativePlatform() && getFsPlugin()) {
    try {
      const res = await getFsPlugin().readFile({ path: SNAPSHOT_PATH, directory: SNAPSHOT_DIR, encoding: "utf8" });
      return JSON.parse(res.data);
    } catch (e) { return []; }
  }
  if (typeof indexedDB === "undefined") return [];
  return openIndexedDb().then((db) => new Promise((resolve) => {
    const tx = db.transaction("snapshots", "readonly");
    const r = tx.objectStore("snapshots").get("snapshots");
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = () => resolve([]);
  }));
}
async function persistSnapshots(lists) {
  if (isNativePlatform() && getFsPlugin()) {
    try { await getFsPlugin().writeFile({ path: SNAPSHOT_PATH, data: JSON.stringify(lists), directory: SNAPSHOT_DIR, encoding: "utf8" }); } catch (e) {}
    return;
  }
  if (typeof indexedDB === "undefined") return;
  return openIndexedDb().then((db) => new Promise((resolve) => {
    const tx = db.transaction("snapshots", "readwrite");
    tx.objectStore("snapshots").put(lists, "snapshots");
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  }));
}
async function rememberSnapshot(list) {
  let snaps = await loadSnapshots();
  snaps.push(list);
  if (snaps.length > MAX_SNAPSHOTS) snaps = snaps.slice(-MAX_SNAPSHOTS);
  await persistSnapshots(snaps);
}
async function latestSnapshot() {
  const snaps = await loadSnapshots();
  return snaps.length ? snaps[snaps.length - 1] : null;
}
async function restoreFromLatestSnapshot() {
  const snap = await latestSnapshot();
  if (!snap || !isValidData(snap)) return false;
  return Store.restore(snap);
}

/* ---------- Perbaikan data korup ---------- */
(async function maybeRestoreCorrupt() {
  if (!Store.isCorrupt()) return;
  const snap = await latestSnapshot();
  if (snap && isValidData(snap)) {
    if (confirm("Data lokal rusak. Pulihkan dari snapshot terbaru?")) {
      if (Store.restore(snap)) toast("Data pulihkan dari snapshot terbaru.");
    }
  } else {
    toast("Data lokal rusak dan tidak ada snapshot yang valid.");
  }
})();

/* ---------- Filter periode ---------- */
const PERIODS = { all: "Semua Waktu", day: "Hari Ini", week: "Minggu Ini", month: "Bulan Ini" };
const TYPES = { all: "Semua Jenis", income: "Pemasukan", expense: "Pengeluaran" };

function filterList(list, period = "all", type = "all", q = "") {
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const sow = new Date(today); sow.setDate(today.getDate() - (today.getDay() || 7) + 1);
  const eow = new Date(sow); eow.setDate(sow.getDate() + 6);
  q = q.trim().toLowerCase();
  return list.filter((x) => {
    const d = parseDate(x.date);
    let ok = true;
    if (period === "day") ok = d.getTime() === today.getTime();
    else if (period === "week") ok = d >= sow && d <= eow;
    else if (period === "month") ok = d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear();
    if (type !== "all" && x.type !== type) ok = false;
    if (q && !(x.desc.toLowerCase().includes(q) || x.category.toLowerCase().includes(q))) ok = false;
    return ok;
  });
}

const sortByDate = (list) => [...list].sort((a, b) => (b.date === a.date ? b.id - a.id : b.date < a.date ? -1 : 1));

/* ---------- Komponen ---------- */
function trxHTML(x, withDelete = true) {
  const c = findCat(x), inc = x.type === "income";
  return `<div class="trx">
    <img class="trx-ic" src="${ICON + c.icon}" alt="">
    <div class="trx-body">
      <div class="trx-title">${esc(x.desc)}</div>
      <div class="trx-meta">${esc(x.category)} • ${dateText(x.date)}</div>
    </div>
    <div class="trx-right">
      <div class="trx-amt ${inc ? "in" : "out"}">${inc ? "+" : "-"}${rupiah(x.amount)}</div>
      ${withDelete ? `<button class="del-btn" data-del="${x.id}" title="Hapus"><img src="${ICON}trash.svg" alt="Hapus"></button>` : ""}
    </div>
  </div>`;
}

const emptyHTML = (title, sub) =>
  `<div class="empty"><img src="${ICON}empty.svg" alt=""><b>${title}</b>${sub}</div>`;

function bindDelete(container, onDone) {
  container.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-del]");
    if (!btn) return;
    if (!confirm("Hapus catatan transaksi ini?")) return;
    const ok = Store.set(Store.get().filter((x) => x.id !== Number(btn.dataset.del)));
    if (ok) { toast("Transaksi dihapus"); onDone && onDone(); }
    else { toast("Gagal menyimpan: data tidak valid"); }
  });
}

function toast(msg) {
  let t = document.querySelector(".toast");
  if (!t) { t = document.createElement("div"); t.className = "toast"; document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ---------- Tema ---------- */
function applyTheme() { document.body.classList.toggle("dark", Store.pref("theme") === "dark"); }
function toggleTheme() {
  Store.pref("theme", document.body.classList.contains("dark") ? "light" : "dark");
  applyTheme();
  document.querySelectorAll("[data-theme-icon]").forEach((i) => (i.src = ICON + (document.body.classList.contains("dark") ? "sun.svg" : "moon.svg")));
}

/* ---------- Navigasi bawah ---------- */
function renderNav(active) {
  const items = [
    ["index.html", "home", "Beranda"],
    ["riwayat.html", "history", "Riwayat"],
    null,
    ["laporan.html", "chart", "Laporan"],
    ["profil.html", "user", "Profil"],
  ];
  const nav = document.createElement("nav");
  nav.className = "bottom-nav";
  nav.innerHTML = items.map((it) =>
    it
      ? `<a href="${it[0]}" class="nav-item ${active === it[1] ? "active" : ""}"><img src="${ICON + it[1]}.svg" alt="">${it[2]}</a>`
      : `<div class="nav-fab"><a href="tambah.html" title="Tambah Catatan"><img src="${ICON}plus.svg" alt="Tambah"></a></div>`
  ).join("");
  document.body.appendChild(nav);
}

/* ---------- Cetak laporan ---------- */
function printReport(list, period = "all", type = "all") {
  if (!list.length) { toast("Tidak ada data untuk dicetak"); return; }
  const t = totals(list);
  const rows = sortByDate(list).map((x, i) => `<tr>
      <td class="c">${i + 1}</td><td>${dateText(x.date)}</td><td>${esc(x.desc)}</td>
      <td>${esc(x.category)}</td><td>${x.type === "income" ? "Pemasukan" : "Pengeluaran"}</td>
      <td class="r">${rupiah(x.amount)}</td></tr>`).join("");
  let area = document.getElementById("printArea");
  if (!area) { area = document.createElement("div"); area.id = "printArea"; document.body.appendChild(area); }
  area.innerHTML = `
    <div class="p-head">
      <div><h2>Nyatet. — Laporan Keuangan</h2><p>Periode: <b>${PERIODS[period]}</b> &nbsp;|&nbsp; Jenis: <b>${TYPES[type]}</b></p></div>
      <p>Dicetak ${new Date().toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" })}</p>
    </div>
    <div class="p-sum">
      <div>Total Pemasukan<b>${rupiah(t.inc)}</b></div>
      <div>Total Pengeluaran<b>${rupiah(t.exp)}</b></div>
      <div>Selisih (Net)<b>${rupiah(t.inc - t.exp)}</b></div>
    </div>
    <table class="p-table"><thead><tr>
      <th class="c" width="5%">No</th><th width="17%">Tanggal</th><th>Keterangan</th>
      <th width="14%">Kategori</th><th width="14%">Jenis</th><th class="r" width="18%">Nominal</th>
    </tr></thead><tbody>${rows}</tbody></table>`;
  window.print();
}

/* ---------- Init umum ---------- */
applyTheme();
