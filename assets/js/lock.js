/* ==========================================================
   Kunci Pengaturan untuk profil.html
   - PIN 6 digit, disimpan sebagai hash PBKDF2 (salted SHA-256)
   - Salt bersifat acak per perangkat, disimpan di localStorage
   - Fingerprint/face di Android via @capgo/capacitor-native-biometric (v7)
     (dipanggil lewat window.Capacitor.Plugins, tanpa bundler)
   - PWA: PIN saja
   - Lockout 5 kesalahan → jeda 30 detik (persisten di localStorage)
   - Ini UI lock, bukan enkripsi
   ========================================================== */
(function () {
  const LOCK_HASH_KEY = "nyatet_lockpin_hash";
  const LOCK_SALT_KEY = "nyatet_lockpin_salt";
  const LOCK_ENABLED_KEY = "nyatet_lock";
  const LOCKOUT_KEY = "nyatet_lockout_until";
  const LOCK_WRONG_KEY = "nyatet_lock_wrong";
  const RECOVERY_HASH_KEY = "nyatet_lock_rec_hash";
  const LOCK_MAX_ATTEMPTS = 5;
  const LOCK_DELAY_MS = 30 * 1000;

  let wrong = 0;
  let countTimer = null;
  let currentPinVerified = false;
  let pendingRecoveryCode = null;

  // Terapkan counter kesalahan yang tersimpan (jika ada).
  try {
    const w = Number(localStorage.getItem(LOCK_WRONG_KEY) || 0);
    if (Number.isFinite(w) && w > 0) wrong = w;
  } catch (e) {}

  function storePref(key, val) {
    try {
      if (val === undefined) return localStorage.getItem("nyatet_" + key);
      localStorage.setItem("nyatet_" + key, val);
    } catch (e) {}
  }
  function getPref(key) { try { return localStorage.getItem("nyatet_" + key); } catch (e) { return null; } }

  function resetWrong() {
    wrong = 0;
    try { localStorage.removeItem(LOCK_WRONG_KEY); } catch (e) {}
  }
  function registerWrongAttempt() {
    wrong++;
    try { localStorage.setItem(LOCK_WRONG_KEY, String(wrong)); } catch (e) {}
    if (wrong >= LOCK_MAX_ATTEMPTS) {
      const until = Date.now() + LOCK_DELAY_MS;
      try { localStorage.setItem(LOCKOUT_KEY, String(until)); } catch (e) {}
      resetWrong();
      startCountTimer();
      setLockError("Terlalu banyak kesalahan. Coba lagi dalam " + lockoutSeconds() + " detik.");
    }
  }

  function lockoutRemaining() {
    const until = Number(localStorage.getItem(LOCKOUT_KEY) || 0);
    if (!until || until <= Date.now()) return 0;
    return until - Date.now();
  }
  function inLockout() { return lockoutRemaining() > 0; }
  function lockoutSeconds() { return Math.max(1, Math.ceil(lockoutRemaining() / 1000)); }

  function b64encode(bytes) {
    let s = "";
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s);
  }
  function b64decode(str) {
    const s = atob(str);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
  }

  async function getSalt() {
    let salt = getPref(LOCK_SALT_KEY);
    if (salt) return salt;
    const b = new Uint8Array(16);
    crypto.getRandomValues(b);
    salt = b64encode(b);
    storePref(LOCK_SALT_KEY, salt);
    return salt;
  }

  async function pinHash(pin, salt) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveBits"]);
    const bits = await crypto.subtle.deriveBits(
      { name: "PBKDF2", salt: b64decode(salt), iterations: 600000, hash: "SHA-256" },
      key, 256
    );
    return b64encode(new Uint8Array(bits));
  }

  async function verifyPin(pin) {
    const expected = getPref(LOCK_HASH_KEY);
    if (!expected) return false;
    const salt = getPref(LOCK_SALT_KEY);
    if (!salt) return false;
    const h = await pinHash(pin, salt);
    return h === expected;
  }

  function generateRecoveryCode() {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    let s = "";
    for (let i = 0; i < 8; i++) s += chars[Math.floor(Math.random() * chars.length)];
    return s;
  }

  async function storeRecoveryCode(code) {
    const salt = await getSalt();
    const h = await pinHash(code, salt);
    storePref(RECOVERY_HASH_KEY, h);
  }

  async function verifyRecoveryCode(code) {
    const expected = getPref(RECOVERY_HASH_KEY);
    if (!expected) return false;
    const salt = getPref(LOCK_SALT_KEY);
    if (!salt) return false;
    const h = await pinHash(code, salt);
    return h === expected;
  }

  function isNativePlatform() {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  }
  function getBiometricPlugin() {
    return (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.NativeBiometric) || null;
  }
  async function biometricUnlock() {
    const P = getBiometricPlugin();
    if (!P || typeof P.isAvailable !== "function") return false;
    try {
      const avail = await P.isAvailable({ useFallback: true });
      if (!avail || !avail.isAvailable) return false;
      await P.verifyIdentity({ reason: "Buka Profil", title: "Nyatet.", subtitle: "Gunakan biometrik" });
      return true;
    } catch (e) { return false; }
  }

  function setAppInert(inert) {
    const app = document.querySelector(".app");
    if (!app) return;
    if (inert) {
      if ("inert" in HTMLElement.prototype) app.setAttribute("inert", "");
      else app.style.visibility = "hidden";
    } else {
      app.removeAttribute("inert");
      app.style.visibility = "";
    }
  }

  function showLock() {
    const ov = document.getElementById("lockOverlay");
    if (!ov) return;
    ov.style.display = "flex";
    setAppInert(true);
    const pinInput = document.getElementById("lockPinInput");
    if (pinInput) { pinInput.value = ""; pinInput.focus(); }
    const bioBtn = document.getElementById("lockBioBtn");
    if (bioBtn) bioBtn.style.display = isNativePlatform() ? "inline-flex" : "none";
    const err = document.getElementById("lockErr");
    if (err) err.textContent = inLockout() ? "Coba lagi dalam " + lockoutSeconds() + " detik." : "";
    startCountTimer();
  }
  function hideLock() {
    const ov = document.getElementById("lockOverlay");
    if (ov) ov.style.display = "none";
    setAppInert(false);
    stopCountTimer();
  }

  function setLockError(msg) {
    const err = document.getElementById("lockErr");
    if (err) err.textContent = msg || "";
  }

  function startCountTimer() {
    stopCountTimer();
    if (!inLockout()) return;
    countTimer = setInterval(() => {
      if (!inLockout()) { stopCountTimer(); return; }
      const err = document.getElementById("lockErr");
      if (err) err.textContent = "Coba lagi dalam " + lockoutSeconds() + " detik.";
    }, 1000);
  }
  function stopCountTimer() {
    if (countTimer) { clearInterval(countTimer); countTimer = null; }
  }

  function lock() { storePref(LOCK_ENABLED_KEY, "true"); }
  function unlock() { storePref(LOCK_ENABLED_KEY, "false"); }

  function isLockOn() { return getPref(LOCK_ENABLED_KEY) === "true"; }

  window.NyatetLock = {
    showLock: showLock,
    hideLock: hideLock,
    setPin(pin1, pin2) {
      if (pin1.length !== 6 || pin2.length !== 6 || pin1 !== pin2) return "PIN harus 6 digit dan cocok.";
      return (async () => {
        // Menghapus/mengubah PIN yang sudah ada memerlukan verifikasi PIN lama.
        if (getPref(LOCK_HASH_KEY) && !currentPinVerified) return "Verifikasi PIN lama terlebih dahulu.";
        const salt = await getSalt();
        const h = await pinHash(pin1, salt);
        storePref(LOCK_HASH_KEY, h);
        storePref(LOCK_SALT_KEY, salt);
        lock();
        pendingRecoveryCode = generateRecoveryCode();
        return null;
      })();
    },
    async checkPin(pin) {
      if (pin.length !== 6) return false;
      if (inLockout()) return false;
      const ok = await verifyPin(pin);
      if (ok) {
        currentPinVerified = true;
        resetWrong();
      } else {
        registerWrongAttempt();
      }
      return ok;
    },
    async verify(pin) {
      if (pin.length !== 6) { setLockError("PIN harus 6 digit."); return false; }
      if (inLockout()) { setLockError("Coba lagi dalam " + lockoutSeconds() + " detik."); return false; }
      if (await verifyPin(pin)) {
        resetWrong();
        // Users who already set a PIN get a recovery code after their next unlock.
        if (!getPref(RECOVERY_HASH_KEY)) pendingRecoveryCode = generateRecoveryCode();
        // Hanya tutup overlay; fitur kunci tetap aktif
        // (membuka halaman lagi akan minta PIN lagi).
        hideLock();
        window.dispatchEvent(new Event("nyatet:lock-unlocked"));
        return true;
      }
      registerWrongAttempt();
      if (inLockout()) return false;
      setLockError("PIN salah. Coba lagi.");
      return false;
    },
    async biometric() {
      if (await biometricUnlock()) {
        resetWrong();
        hideLock();
        window.dispatchEvent(new Event("nyatet:lock-unlocked"));
        return true;
      }
      return false;
    },
    isOn() { return isLockOn(); },
    disable() { unlock(); },
    isLocked() { return isLockOn() || inLockout(); },
    getPendingRecoveryCode() { return pendingRecoveryCode; },
    async storePendingRecoveryCode() {
      if (!pendingRecoveryCode) return;
      await storeRecoveryCode(pendingRecoveryCode);
      pendingRecoveryCode = null;
    },
    async checkRecoveryCode(code) {
      const ok = await verifyRecoveryCode(code);
      if (ok) currentPinVerified = true;
      return ok;
    },
  };

  // Android: gunakan plugin App (appStateChange) untuk mendeteksi
  // kembali ke foreground dari background.
  if (isNativePlatform()) {
    const App = (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) || null;
    if (App && App.addListener) {
      App.addListener("appStateChange", (e) => {
        const state = e && e.detail ? e.detail.state : (e && e.state);
        if (state === "active" && isLockOn()) showLock();
      });
    }
  }

  // Web: tangkap visibilitychange; hanya saat benar-benar backgrounded.
  if (typeof document !== "undefined" && document.addEventListener) {
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        const ov = document.getElementById("lockOverlay");
        if (isLockOn() && ov && ov.style.display === "none") showLock();
      }
    });
  }
})();
