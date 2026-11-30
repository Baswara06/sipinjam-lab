// Alamat back-end. Dipakai front-end untuk mengirim permintaan HTTP.
//  - Front-end dibuka dari port 8000 (python -m http.server 8000)  -> back-end di http://localhost:5000
//  - Front-end disajikan oleh back-end yang sama (mis. di EC2)      -> "" (alamat relatif, satu asal)
// Untuk alamat lain, ubah nilai API_BASE secara manual.
window.API_BASE = location.port === "8000" ? "http://localhost:5000" : "";
