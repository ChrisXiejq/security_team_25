#!/usr/bin/env bash
# =============================================================================
# Lab: Application-layer resource exhaustion + rate-limit visibility
# Endpoint: GET /api/stress/expensive?iterations=N
# Requires: Bearer token. Backend: DEFENSE_ENABLED=true and stress bucket limit
#           (default RATE_LIMIT_STRESS_PER_IP_PER_MINUTE=20) to see HTTP 429.
#
# WARNING: Heavy / parallel runs load your own CPU. Lab / localhost only.
#
# BASE_URL and JWT are set below (demo login). No export needed. Override LOGIN_USER / LOGIN_PASS if required.
# =============================================================================
set -euo pipefail

BASE_URL="http://127.0.0.1:8000"
LOGIN_USER="${LOGIN_USER:-alice}"
LOGIN_PASS="${LOGIN_PASS:-alice123}"

TOKEN="$(
  curl -sS -X POST "${BASE_URL}/api/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"username\":\"${LOGIN_USER}\",\"password\":\"${LOGIN_PASS}\"}" | jq -r .access_token
)"
if [[ -z "${TOKEN}" || "${TOKEN}" == "null" ]]; then
  echo "[!] Login failed — is the backend running at ${BASE_URL}?"
  exit 1
fi

# Minimum iterations allowed by API is 10_000 (see backend/app/routers/stress.py).
ITERATIONS="${ITERATIONS:-500000}"
ITERATIONS_FLOOD="${ITERATIONS_FLOOD:-10000}"
# Must exceed RATE_LIMIT_STRESS_PER_IP_PER_MINUTE (default 20) within ~60s window.
FLOOD_COUNT="${FLOOD_COUNT:-10001}"
PARALLEL="${PARALLEL:-10001}"

run_single() {
  echo "[*] Single heavy request iterations=${ITERATIONS} (adjust ITERATIONS)"
  time curl -sS "${BASE_URL}/api/stress/expensive?iterations=${ITERATIONS}" \
    -H "Authorization: Bearer ${TOKEN}" | jq .
}

run_flood() {
  echo "[*] Flood stress path: ${FLOOD_COUNT} requests, iterations=${ITERATIONS_FLOOD}, parallel=${PARALLEL}"
  echo "[*] Expect ~first N HTTP 200 then 429 if defense is on (N = stress limit per IP per minute)."
  echo

  codes_file="$(mktemp)"
  # shellcheck disable=SC2016
  seq 1 "${FLOOD_COUNT}" | xargs -P"${PARALLEL}" -I{} \
    curl -sS -o /dev/null -w '%{http_code}\n' \
    "${BASE_URL}/api/stress/expensive?iterations=${ITERATIONS_FLOOD}" \
    -H "Authorization: Bearer ${TOKEN}" \
    >>"${codes_file}"

  n200=$(grep -c '^200$' "${codes_file}" || true)
  n429=$(grep -c '^429$' "${codes_file}" || true)
  nother=$(grep -cvE '^(200|429)$' "${codes_file}" || true)

  echo "--- Summary ---"
  echo "HTTP 200: ${n200}"
  echo "HTTP 429: ${n429}"
  if [[ "${nother}" -gt 0 ]]; then
    echo "Other:    ${nother} (see ${codes_file})"
    sort "${codes_file}" | uniq -c
  else
    rm -f "${codes_file}"
  fi
  echo
  echo "[*] Open admin traffic dashboard: /admin/traffic (admin / admin123) to see limited requests spike."
}

usage() {
  echo "Usage: $0 [flood|single|both]"
  echo "  flood (default)  Many /api/stress/expensive calls to trigger per-IP rate limit (429)."
  echo "  single           One CPU-heavy request (ITERATIONS)."
  echo "  both             single then flood."
  echo "Optional env: LOGIN_USER, LOGIN_PASS, ITERATIONS, ITERATIONS_FLOOD, FLOOD_COUNT, PARALLEL"
}

case "${1:-flood}" in
  -h|--help) usage; exit 0 ;;
  single) run_single ;;
  flood) run_flood ;;
  both) run_single; echo; run_flood ;;
  *) echo "[!] Unknown action: $1"; usage; exit 1 ;;
esac
