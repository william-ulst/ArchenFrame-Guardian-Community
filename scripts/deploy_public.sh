#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "${1:-}" != "--confirm-public-deployment" ]]; then
  echo "WITHHELD: confirm the public deployment explicitly after rights and browser review."
  exit 2
fi
python3 scripts/preflight.py
python3 scripts/build.py --public
npx wrangler deploy --dry-run --config wrangler.jsonc --outdir .wrangler/dry-run-public
echo "Public Worker target: archenframe-guardian-community (NOT the controlled evaluation)."
printf 'Type DEPLOY-CE04 to deploy to your Cloudflare account: '
read -r confirm
[[ "$confirm" == "DEPLOY-CE04" ]] || { echo "No deployment performed."; exit 2; }
npx wrangler deploy --config wrangler.jsonc
