/* ==========================================================
   NYATET. — logika bersama untuk semua halaman
   ========================================================== */
const STORE_KEY = "dataKeuanganElegan"; // sama dengan versi lama → data lama tetap terbaca
const ICON = "assets/icons/";

const Store = {
  get() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch (e) { return []; }
  },
  set(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) {}
  },
  pref(key, val) {
    try {
      if (val === undefined) return localStorage.getItem("nyatet_" + key);
      localStorage.setItem("nyatet_" + key, val);
    } catch (e) { return null; }
  },
};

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
    Store.set(Store.get().filter((x) => x.id !== Number(btn.dataset.del)));
    toast("Transaksi dihapus");
    onDone && onDone();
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
