#!/bin/bash
# deploy_ec2.sh - memasang SiPinjam Lab di EC2 (Amazon Linux 2023). Jalankan di dalam folder proyek:
#   cd sipinjam && sudo bash scripts/deploy_ec2.sh
# Hasil: aplikasi berjalan sebagai layanan systemd "sipinjam" di port 5000 (front-end + back-end).
set -e
APP_DIR=$(cd "$(dirname "$0")/.." && pwd)
RUN_USER=${SUDO_USER:-ec2-user}

dnf install -y python3-pip bc >/dev/null
pip3 install -r "$APP_DIR/backend/requirements.txt"

cat > /etc/systemd/system/sipinjam.service <<UNIT
[Unit]
Description=SiPinjam Lab (Flask + gunicorn)
After=network.target

[Service]
User=$RUN_USER
WorkingDirectory=$APP_DIR/backend
Environment=SECRET_KEY=ganti-dengan-kunci-rahasia-yang-sama-di-semua-instance
ExecStart=/usr/local/bin/gunicorn --workers 1 --threads 8 --bind 0.0.0.0:5000 app:app
Restart=always

[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now sipinjam
sleep 2
echo "Cek kesehatan:" && curl -s http://localhost:5000/api/health && echo
