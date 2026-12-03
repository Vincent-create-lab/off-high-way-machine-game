#!/bin/bash
# 单机科普专页独立验收：静态检查 + 4 视角 headless Chrome 截图 + 运行时探针
# 用法: ops/verify-machine.sh <mach_id> [static-only|shots-only]
set -uo pipefail
PROJ="/Users/wanglikun/off high way machine game project"
ID="${1:-exc}"
MODE="${2:-all}"
SRC="$PROJ/game/machines/${ID}.html"
TMP="/tmp/emv_${ID}"

if [ ! -f "$SRC" ]; then
  echo "ERROR: $SRC not found"
  exit 1
fi

if [ "$MODE" = "all" ] || [ "$MODE" = "static-only" ]; then
  echo "===== 静态检查 ($ID.html) ====="
  LINES=$(wc -l < "$SRC" | tr -d ' ')
  BOX=$(grep -c 'BoxGeometry' "$SRC" || true)
  FENCE=$(grep -c '^```' "$SRC" || true)
  DOTS=$(grep -c '// \.\.\.' "$SRC" || true)
  TODOS=$(grep -c "throw new Error('TODO" "$SRC" || true)
  HEX=$(python3 - "$SRC" <<'PY'
import re, sys
src = open(sys.argv[1], encoding='utf-8').read()
m = re.search(r'REGION: look(.*?)END REGION: look', src, re.S)
outside = src if not m else src[:m.start()] + src[m.end():]
hx = re.findall(r"#[0-9a-fA-F]{6}\b|(?<![-#\w])#[0-9a-fA-F]{3}(?![\w-])", outside)
print(len(hx), sorted(set(hx))[:8])
PY
)
  HEX_CNT=$(echo "$HEX" | awk '{print $1}')
  echo "lines=$LINES  BoxGeometry=$BOX  fences=$FENCE  '// ...'=$DOTS  TODOthrows=$TODOS  hex_outside_palette=$HEX"
  if [ "$BOX" -ne 0 ] || [ "$FENCE" -ne 0 ] || [ "$DOTS" -ne 0 ] || [ "$HEX_CNT" -ne 0 ]; then
    echo "STATIC CHECK FAILED"
    exit 1
  fi
fi

if [ "$MODE" = "static-only" ]; then
  exit 0
fi

rm -rf "$TMP"; mkdir -p "$TMP"
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"

run_shot() {
  local tag="$1"
  local qs="$2"
  local out_png="$PROJ/shots/v16-${ID}-${tag}.png"
  local dom_file="$TMP/dom_${tag}.html"
  local url="file://${SRC}${qs}"
  echo "--- 捕获 ${tag} ($url) ---"
  TMPDIR=/tmp "$CHROME" --headless=new --no-sandbox --user-data-dir="/tmp/emprof_m_${ID}_${tag}" \
    --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
    --window-size=1280,720 --allow-file-access-from-files --virtual-time-budget=12000 \
    --screenshot="$out_png" --dump-dom "$url" > "$dom_file" 2>"$TMP/chrome_${tag}.err"
  local sz
  sz=$(du -h "$out_png" 2>/dev/null | cut -f1)
  echo "screenshot: shots/v16-${ID}-${tag}.png (${sz:-missing})"
  python3 - "$dom_file" <<'PY'
import re, sys
dom = open(sys.argv[1], encoding='utf-8', errors='replace').read()
def attr(n):
    m = re.search(r'data-' + n + r'="([^"]*)"', dom)
    return m.group(1) if m else '(missing)'
print('  errs  :', attr('errs')[:400])
print('  banner:', attr('banner')[:200] or '(empty)')
print('  stats :', attr('stats')[:800])
PY
}

run_shot "studio" ""
run_shot "exploded" "?view=exploded&xray=1"
run_shot "cards" "?tab=cards"
run_shot "lab" "?tab=lab"
