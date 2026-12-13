// Konfigurasi front-end (Twelve-Factor: III. Config).
// Nilai diambil dari window.__ENV__ yang dibuat scripts/gen-config.js dari berkas .env
// atau dari environment variable saat deploy. Kode ini tidak menyimpan alamat server.
// Bila js/env.js belum dibuat, dipakai deteksi otomatis seperti versi sebelumnya:
//  - Front-end dibuka dari port 8000           -> back-end di http://localhost:5000
//  - Front-end disajikan oleh back-end Flask   -> "" (alamat relatif, satu asal)
//  - Front-end di domain *.vercel.app          -> mode demo (data di browser)
(function () {
  const env = window.__ENV__ || {};
  window.APP_ENV = env.APP_ENV || "development";

  window.API_BASE = env.API_BASE_URL !== undefined && env.API_BASE_URL !== ""
    ? env.API_BASE_URL.replace(/\/$/, "")
    : (location.port === "8000" ? "http://localhost:5000" : "");

  const autoDemo = /\.vercel\.app$/.test(location.hostname) || location.protocol === "file:" ||
    new URLSearchParams(location.search).has("demo") || localStorage.getItem("sp_demo") === "1";
  const demo = String(env.DEMO_MODE || "auto").toLowerCase();
  window.DEMO_MODE = demo === "true" ? true : demo === "false" ? false : autoDemo;

  if (window.DEMO_MODE) localStorage.setItem("sp_demo", "1");
  else localStorage.removeItem("sp_demo");
})();
