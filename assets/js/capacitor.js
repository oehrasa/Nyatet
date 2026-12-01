/* ==========================================================
   Capacitor bootstrap — native polish for the multi-page app
   (status bar theming + back button + print via PDF generator)
   ========================================================== */
(function () {
  if (!window.Capacitor || !window.Capacitor.isNativePlatform || !window.Capacitor.isNativePlatform()) return;

  const P = window.Capacitor.Plugins || {};

  // Prevent WebView from drawing under the status bar (fixes notch/top-bar clipping)
  const SB = P.StatusBar;
  if (SB && SB.setOverlaysWebView) {
    SB.setOverlaysWebView({ overlay: false }).catch(() => {});
  }

  function isDark() { return document.body.classList.contains("dark"); }

  function syncStatusBar() {
    const SB = P.StatusBar;
    if (!SB) return;
    const dark = isDark();
    if (SB.setStyle) SB.setStyle({ style: dark ? "DARK" : "LIGHT" }).catch(() => {});
    if (SB.setBackgroundColor) SB.setBackgroundColor({ color: dark ? "#0a0a0a" : "#ffffff" }).catch(() => {});
  }

  // Hook the app's toggleTheme to also sync the status bar
  const origToggle = window.toggleTheme;
  if (typeof origToggle === "function") {
    window.toggleTheme = function () {
      origToggle();
      syncStatusBar();
    };
  }
  syncStatusBar();

  // Back button: press twice within 2s to exit
  const App = P.App;
  if (App && App.addListener) {
    let last = 0;
    App.addListener("backButton", () => {
      const now = Date.now();
      if (now - last < 2000) App.exitApp();
      else { last = now; toast("Tekan sekali lagi untuk keluar"); }
    });
  }

  // Print: override printReport to generate a real PDF on native
  const PdfGen = P.PdfGenerator;
  if (PdfGen && typeof window.printReport === "function") {
    const origPrint = window.printReport;
    window.printReport = async function (list, period, type) {
      if (!list || !list.length) { toast("Tidak ada data untuk dicetak"); return; }
      // Let the original build the #printArea content (it calls window.print() at the end)
      const origWindowPrint = window.print;
      window.print = () => {}; // suppress the no-op browser print
      try { origPrint(list, period, type); } catch (e) {}
      window.print = origWindowPrint;
      const area = document.getElementById("printArea");
      const body = area ? area.innerHTML : "";
      const html = `<!DOCTYPE html><html lang="id"><head><meta charset="utf-8"><title>Laporan Nyatet</title><style>body{font-family:'Segoe UI',Arial,sans-serif;color:#111;padding:24px;margin:0}.p-head{text-align:center;margin-bottom:20px;border-bottom:2px solid #000;padding-bottom:10px}.p-head h2{margin:0 0 5px 0}.p-head p{margin:0;color:#555;font-size:.9rem}.p-sum{margin-bottom:20px;line-height:1.6}.p-table{width:100%;border-collapse:collapse}.p-table th,.p-table td{border:1px solid #ddd;padding:10px;text-align:left;font-size:.9rem}.p-table th{background:#f5f5f5;font-weight:bold}.r{text-align:right!important}.c{text-align:center!important}</style></head><body>${body}</body></html>`;
      try {
        await PdfGen.fromData({ data: html, documentSize: "A4", orientation: "portrait", type: "share", fileName: "Laporan Nyatet" });
      } catch (e) {
        toast("Gagal mencetak: " + (e.message || e));
      }
    };
  }
})();
EOF
// Service worker (PWA) — only in browser, not in APK
if ("serviceWorker" in navigator && !(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform())) {
  window.addEventListener("load", () => { navigator.serviceWorker.register("sw.js").catch(() => {}); });
}
