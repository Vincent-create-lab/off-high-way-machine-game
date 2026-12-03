#!/bin/bash
# 独立验收：静态检查 + headless 截图 + 运行时探针。只读 game/index.html 的副本，
# 不会干扰正在运行的 agy。
# 用法: ops/verify.sh <tag>   截图输出 shots/<tag>.png
set -uo pipefail
PROJ="/Users/wanglikun/off high way machine game project"
TAG="${1:-verify}"
TMP="/tmp/emv"
rm -rf "$TMP"; mkdir -p "$TMP"
cp "$PROJ/game/index.html" "$TMP/index.html"

echo "===== 静态检查 ====="
LINES=$(wc -l < "$TMP/index.html" | tr -d ' ')
BOX=$(grep -c 'BoxGeometry' "$TMP/index.html")
FENCE=$(grep -c '^```' "$TMP/index.html")
DOTS=$(grep -c '// \.\.\.' "$TMP/index.html")
TODOS=$(grep -c "throw new Error('TODO" "$TMP/index.html")
echo "lines=$LINES  BoxGeometry=$BOX  fences=$FENCE  '// ...'=$DOTS  TODOthrows=$TODOS"
python3 - "$TMP/index.html" <<'PY'
import re,sys
src=open(sys.argv[1],encoding='utf-8').read()
m=re.search(r'REGION: look(.*?)END REGION: look', src, re.S)
outside = src if not m else src[:m.start()]+src[m.end():]
hx=re.findall(r"#[0-9a-fA-F]{6}\b|(?<![-#\w])#[0-9a-fA-F]{3}(?![\w-])", outside)
print("hex_outside_palette=%d %s" % (len(hx), sorted(set(hx))[:8]))
PY

echo "===== 运行时探针 ====="
python3 - "$TMP/index.html" "$TMP/v.html" <<'PY'
import sys
src = open(sys.argv[1], encoding='utf-8').read()
inj = r'''<script>
window.__ERRS=[];
window.addEventListener('error', e=>window.__ERRS.push(String(e.message||e)));
window.addEventListener('unhandledrejection', e=>window.__ERRS.push('rej:'+String(e.reason)));
setTimeout(()=>{
  try{window.EM.cameraCtrl.zoom(7.2);window.EM.cameraCtrl.orbit(0.35,0);}catch(e){}
  const b=document.body.dataset;
  b.errs=JSON.stringify(window.__ERRS.slice(0,4));
  try{
    const s={};
    for (const k of ['env','city','props','audio','ui','polish','machines']){
      try{ s[k]= (window.EM[k]&&window.EM[k].getStats)?window.EM[k].getStats():'noStats'; }catch(e){ s[k]='ERR:'+e; }
    }
    b.stats=JSON.stringify(s);
  }catch(e){b.stats='ERR:'+e}
  b.banner=((document.querySelector('#err-banner')||{}).textContent||'').trim();
},9000);
</script></body>'''
open(sys.argv[2],'w',encoding='utf-8').write(src.replace('</body>', inj, 1))
PY
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMPDIR=/tmp "$CHROME" --headless=new --no-sandbox --user-data-dir=/tmp/emprof2 \
  --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
  --window-size=1280,720 --allow-file-access-from-files --virtual-time-budget=24000 \
  --screenshot="$PROJ/shots/$TAG.png" --dump-dom "file://$TMP/v.html" > "$TMP/dom.html" 2>"$TMP/chrome.err"

echo "screenshot: shots/$TAG.png ($(du -h "$PROJ/shots/$TAG.png" 2>/dev/null | cut -f1))"
python3 - "$TMP/dom.html" <<'PY'
import re,sys
dom=open(sys.argv[1],encoding='utf-8',errors='replace').read()
def attr(n):
    m=re.search(r'data-'+n+r'="([^"]*)"',dom); return m.group(1) if m else '(missing)'
print('errs  :', attr('errs')[:400])
print('banner:', attr('banner')[:200] or '(empty)')
print('stats :', attr('stats')[:1200])
PY
