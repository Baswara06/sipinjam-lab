// Membuat js/env.js dari environment variable (Twelve-Factor: III. Config).
// Saat development, nilainya dibaca dari berkas .env (salin dari .env.example).
// Saat deploy (misalnya Vercel), nilainya dibaca dari environment variable dasbor.
// Berkas js/env.js adalah hasil generate, tidak di-commit ke Git.
const fs = require("fs");
const path = require("path");
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

const env = {
  APP_ENV: process.env.APP_ENV || "development",
  API_BASE_URL: process.env.API_BASE_URL || "",
  DEMO_MODE: process.env.DEMO_MODE || "auto",
};

const out = path.join(__dirname, "..", "js", "env.js");
const body =
  "// Dibuat otomatis oleh scripts/gen-config.js. Jangan diubah manual dan jangan di-commit.\n" +
  "window.__ENV__ = " + JSON.stringify(env, null, 2) + ";\n";
fs.writeFileSync(out, body);
console.log("[config] js/env.js dibuat untuk lingkungan " + env.APP_ENV + ":", env);
