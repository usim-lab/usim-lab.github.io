#!/bin/bash
# 방문 통계 서버 배포 (Cloudflare 로그인 필요: npx wrangler login)
# 처음 실행하면 D1 데이터베이스를 만들고 wrangler.toml 에 번호를 적습니다. 다시 실행해도 쌓인 숫자는 그대로입니다.
set -euo pipefail
cd "$(dirname "$0")"
W=./node_modules/.bin/wrangler
[ -x "$W" ] || W=../ai-worker/node_modules/.bin/wrangler
[ -x "$W" ] || { npm install; W=./node_modules/.bin/wrangler; }
if grep -q 00000000-0000-0000-0000-000000000000 wrangler.toml; then
  id=$("$W" d1 list --json | python3 -c 'import json,sys; print(next((d["uuid"] for d in json.load(sys.stdin) if d["name"]=="neel-stats"), ""))')
  if [ -z "$id" ]; then
    "$W" d1 create neel-stats >/dev/null
    id=$("$W" d1 list --json | python3 -c 'import json,sys; print(next(d["uuid"] for d in json.load(sys.stdin) if d["name"]=="neel-stats"))')
  fi
  sed -i.bak "s/00000000-0000-0000-0000-000000000000/$id/" wrangler.toml && rm -f wrangler.toml.bak
fi
"$W" d1 execute neel-stats --remote --yes --file schema.sql
"$W" deploy
