// Alamat back-end. Dipakai front-end untuk mengirim permintaan HTTP.
//  - Front-end dibuka dari port 8000 (python -m http.server 8000)  -> back-end di http://localhost:5000
//  - Front-end disajikan oleh back-end yang sama (mis. di EC2)      -> "" (alamat relatif, satu asal)
//  - Front-end di-deploy sendiri di Vercel (PaaS, Tugas 12)         -> mode demo: data disimpan di browser
// Untuk memakai back-end sungguhan dari Vercel, isi API_BASE dengan alamat back-end dan set DEMO_MODE = false.
window.API_BASE = location.port === "8000" ? "http://localhost:5000" : "";
window.DEMO_MODE = /\.vercel\.app$/.test(location.hostname) || location.protocol === "file:" ||
  new URLSearchParams(location.search).has("demo") || localStorage.getItem("sp_demo") === "1";
if (window.DEMO_MODE) localStorage.setItem("sp_demo", "1");
