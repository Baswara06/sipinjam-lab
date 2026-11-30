#!/bin/bash
# loadtest.sh - uji beban sederhana tanpa alat tambahan (hanya curl + xargs).
# Cara pakai:  ./loadtest.sh [url] [jumlah_request] [paralel]
# Contoh:      ./loadtest.sh http://localhost:5000/api/health 2000 50
URL=${1:-http://localhost:5000/api/health}
TOTAL=${2:-1000}
PARALEL=${3:-20}
TMP=$(mktemp)

echo "Target: $URL | total request: $TOTAL | paralel: $PARALEL"
MULAI=$(date +%s.%N)
seq "$TOTAL" | xargs -P "$PARALEL" -I{} curl -s -o /dev/null -m 10 -w "%{http_code} %{time_total}\n" "$URL" > "$TMP"
SELESAI=$(date +%s.%N)

DURASI=$(echo "$SELESAI - $MULAI" | bc -l)
OK=$(awk '$1==200' "$TMP" | wc -l)
GAGAL=$((TOTAL - OK))
echo "Durasi total      : $(printf '%.2f' "$DURASI") detik"
echo "Berhasil (HTTP200): $OK | Gagal/timeout: $GAGAL"
echo "Throughput        : $(echo "$TOTAL / $DURASI" | bc -l | xargs printf '%.1f') request/detik"
# statistik waktu respon (rata-rata, persentil ke-95, maksimum) - kompatibel mawk/gawk
sort -k2 -n "$TMP" | awk '{a[NR]=$2; s+=$2} END {printf "Waktu respon      : rata-rata %.3f s | p95 %.3f s | maks %.3f s\n", s/NR, a[int(NR*0.95)], a[NR]}'
rm -f "$TMP"
