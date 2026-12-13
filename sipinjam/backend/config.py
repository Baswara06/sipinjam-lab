"""Konfigurasi SiPinjam Lab (Twelve-Factor: III. Config).

Semua nilai yang berbeda antarlingkungan (development, testing, production)
dibaca dari environment variable, bukan ditulis di kode. Saat pengembangan,
nilai tersebut diisi lewat berkas .env (salin dari .env.example). Berkas .env
tidak ikut masuk Git karena bisa berisi rahasia seperti SECRET_KEY.
"""
import os

from dotenv import load_dotenv

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Baca backend/.env kalau ada. Environment variable yang sudah di-set di sistem
# (misalnya di EC2 atau Vercel) tidak ditimpa oleh isi .env.
load_dotenv(os.path.join(BASE_DIR, ".env"), override=False)


def env_bool(name, default=False):
    return os.environ.get(name, str(default)).strip().lower() in ("1", "true", "yes", "on")


class BaseConfig:
    APP_ENV = "base"
    HOST = os.environ.get("HOST", "127.0.0.1")
    PORT = int(os.environ.get("PORT", 5000))
    DEBUG = env_bool("DEBUG", False)
    SECRET_KEY = os.environ.get("SECRET_KEY", "")
    DATA_FILE = os.path.join(BASE_DIR, os.environ.get("DATA_FILE", "data.json"))  # path relatif -> folder backend
    TOKEN_TTL = int(os.environ.get("TOKEN_TTL_HOURS", 8)) * 60 * 60
    CORS_ORIGINS = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
    SERVE_FRONTEND = env_bool("SERVE_FRONTEND", True)
    FRONTEND_DIR = os.path.abspath(os.environ.get("FRONTEND_DIR", os.path.join(BASE_DIR, "..", "frontend")))

    @classmethod
    def validate(cls):
        if not cls.SECRET_KEY:
            raise RuntimeError("SECRET_KEY belum di-set. Salin backend/.env.example menjadi backend/.env.")


class DevelopmentConfig(BaseConfig):
    """Konfigurasi pengembangan di laptop: debug menyala, CORS terbuka untuk front-end lokal."""
    APP_ENV = "development"
    DEBUG = env_bool("DEBUG", True)
    SECRET_KEY = os.environ.get("SECRET_KEY", "kunci-khusus-development")


class TestingConfig(BaseConfig):
    """Konfigurasi uji otomatis (test_api.py)."""
    APP_ENV = "testing"
    SECRET_KEY = os.environ.get("SECRET_KEY", "kunci-khusus-testing")


class ProductionConfig(BaseConfig):
    """Konfigurasi server (EC2/Vercel): SECRET_KEY wajib di-set dari environment."""
    APP_ENV = "production"
    HOST = os.environ.get("HOST", "0.0.0.0")
    DEBUG = False

    @classmethod
    def validate(cls):
        super().validate()
        if cls.SECRET_KEY in ("kunci-khusus-development", "ganti-dengan-kunci-acak"):
            raise RuntimeError("SECRET_KEY production tidak boleh memakai nilai contoh.")


CONFIGS = {"development": DevelopmentConfig, "testing": TestingConfig, "production": ProductionConfig}


def get_config():
    name = os.environ.get("APP_ENV", "development").strip().lower()
    if name not in CONFIGS:
        raise RuntimeError(f"APP_ENV '{name}' tidak dikenal. Pilih: {', '.join(CONFIGS)}.")
    cfg = CONFIGS[name]
    cfg.validate()
    return cfg
