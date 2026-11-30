#!/bin/bash
# sipinjam_monitor.sh - laporan kondisi server (CPU, memori, disk) dan health check aplikasi SiPinjam Lab.
# Cara pakai:  chmod +x sipinjam_monitor.sh && ./sipinjam_monitor.sh [jumlah_sampel] [jeda_detik]
# Contoh:      ./sipinjam_monitor.sh 5 2     (5 sampel, jeda 2 detik)

SAMPEL=${1:-3}
JEDA=${2:-2}
APP_URL=${APP_URL:-http://localhost:5000/api/health}
LOG=${LOG:-$HOME/sipinjam_monitor.log}

# Metadata instance dari IMDSv2 (hanya ada di EC2; di luar EC2 akan tampil "-")
imds() {
  local token
  token=$(curl -sf -m 2 -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
  [ -n "$token" ] && curl -sf -m 2 -H "X-aws-ec2-metadata-token: $token" "http://169.254.169.254/latest/meta-data/$1" || echo "-"
}

echo "=== LAPORAN SERVER SIPINJAM LAB ===" | tee -a "$LOG"
echo "Waktu          : $(date '+%Y-%m-%d %H:%M:%S')" | tee -a "$LOG"
echo "Hostname       : $(hostname)" | tee -a "$LOG"
echo "Instance ID    : $(imds instance-id)" | tee -a "$LOG"
echo "Instance type  : $(imds instance-type)" | tee -a "$LOG"
echo "Availability Z : $(imds placement/availability-zone)" | tee -a "$LOG"
echo "OS             : $(. /etc/os-release && echo "$PRETTY_NAME")" | tee -a "$LOG"
echo "Jumlah vCPU    : $(nproc)" | tee -a "$LOG"
echo "Uptime         : $(uptime -p)" | tee -a "$LOG"
echo "Disk (/)       : $(df -h / | awk 'NR==2 {print $3" terpakai dari "$2" ("$5")"}')" | tee -a "$LOG"
echo "" | tee -a "$LOG"

printf "%-9s %-8s %-18s %-10s %s\n" "JAM" "LOAD1" "MEMORI(terpakai)" "HTTP" "WAKTU_RESPON(s)" | tee -a "$LOG"
for i in $(seq 1 "$SAMPEL"); do
  LOAD=$(cut -d' ' -f1 /proc/loadavg)
  MEM=$(free -m | awk '/^Mem:/ {printf "%d/%d MB (%.0f%%)", $3, $2, $3*100/$2}')
  HASIL=$(curl -s -o /dev/null -m 5 -w "%{http_code} %{time_total}" "$APP_URL" || echo "000 0")
  printf "%-9s %-8s %-18s %-10s %s\n" "$(date +%H:%M:%S)" "$LOAD" "$MEM" "${HASIL% *}" "${HASIL#* }" | tee -a "$LOG"
  [ "$i" -lt "$SAMPEL" ] && sleep "$JEDA"
done

if [ "$(curl -s -o /dev/null -m 5 -w '%{http_code}' "$APP_URL")" = "200" ]; then
  echo "Status aplikasi: SEHAT (HTTP 200)" | tee -a "$LOG"
else
  echo "Status aplikasi: TIDAK MERESPON (cek: sudo systemctl status sipinjam)" | tee -a "$LOG"
fi
echo "Log disimpan di: $LOG"
