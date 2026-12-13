#!/bin/bash
# deploy_ec2.sh - memasang SiPinjam Lab di EC2 (Amazon Linux 2023). Jalankan di dalam folder proyek:
#   cd sipinjam && sudo bash scripts/deploy_ec2.sh
# Hasil: aplikasi berjalan sebagai layanan systemd "sipinjam" di port 5000 (front-end + back-end).
set -e
APP_DIR=$(cd "$(dirname "$0")/.." && pwd)
RUN_USER=${SUDO_USER:-ec2-user}

dnf install -y python3-pip bc >/dev/null

# Dependencies: dipasang terisolasi di virtual environment, versi mengikuti requirements.txt
python3 -m venv "$APP_DIR/backend/.venv"
"$APP_DIR/backend/.venv/bin/pip" install -q -r "$APP_DIR/backend/requirements.txt"

# Config: berkas .env production dibuat dari .env.example bila belum ada, dengan SECRET_KEY acak.
# Bila memakai beberapa instance di belakang load balancer, samakan SECRET_KEY di semua instance.
ENV_FILE="$APP_DIR/backend/.env"
if [ ! -f "$ENV_FILE" ]; then
  cp "$APP_DIR/backend/.env.example" "$ENV_FILE"
  sed -i "s/^APP_ENV=.*/APP_ENV=production/; s/^HOST=.*/HOST=0.0.0.0/; s/^DEBUG=.*/DEBUG=false/; s/^CORS_ORIGINS=.*/CORS_ORIGINS=*/" "$ENV_FILE"
  sed -i "s/^SECRET_KEY=.*/SECRET_KEY=$(python3 -c 'import secrets; print(secrets.token_hex(32))')/" "$ENV_FILE"
fi
chown "$RUN_USER" "$ENV_FILE"

cat > /etc/systemd/system/sipinjam.service <<UNIT
[Unit]
Description=SiPinjam Lab (Flask + gunicorn)
After=network.target

[Service]
User=$RUN_USER
WorkingDirectory=$APP_DIR/backend
EnvironmentFile=$ENV_FILE
ExecStart=$APP_DIR/backend/.venv/bin/gunicorn --workers 1 --threads 8 --bind 0.0.0.0:5000 app:app
Restart=always

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now sipinjam
sleep 2
echo "Cek kesehatan:" && curl -s http://localhost:5000/api/health && echo
