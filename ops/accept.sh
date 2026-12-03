#!/bin/bash
# 行为探针：拷一份 index.html，注入自定义 JS，跑无头 Chrome，把结果从 data-probe 读回来。
# 用法: ops/accept.sh <tag> <probe.js>
#   probe.js 是一段语句块，可用 `b`（document.body.dataset）与 window.EM；
#   最后必须执行 `b.probe = JSON.stringify(<任意可序列化值>)`。
set -uo pipefail
PROJ="/Users/wanglikun/off high way machine game project"
TAG="${1:?tag}"
JS="${2:?probe.js}"
TMP="/tmp/ema"
rm -rf "$TMP"; mkdir -p "$TMP"
cp "$PROJ/game/index.html" "$TMP/index.html"

python3 - "$TMP/index.html" "$TMP/v.html" "$JS" <<'PY'
import sys
src = open(sys.argv[1], encoding='utf-8').read()
probe = open(sys.argv[3], encoding='utf-8').read()
inj = '''<script>
window.__ERRS=[];
window.addEventListener('error', e=>window.__ERRS.push(String(e.message||e)));
window.addEventListener('unhandledrejection', e=>window.__ERRS.push('rej:'+String(e.reason)));
setTimeout(()=>{
  const b=document.body.dataset;
  try{
''' + probe + '''
  }catch(e){ b.probe='ERR:'+String(e&&e.stack||e); }
  b.errs=JSON.stringify(window.__ERRS.slice(0,4));
  b.banner=((document.querySelector('#err-banner')||{}).textContent||'').trim();
},9000);
</script></body>'''
open(sys.argv[2],'w',encoding='utf-8').write(src.replace('</body>', inj, 1))
PY

CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMPDIR=/tmp "$CHROME" --headless=new --no-sandbox --user-data-dir=/tmp/emprof3 \
  --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
  --window-size=1280,720 --allow-file-access-from-files --virtual-time-budget=24000 \
  --dump-dom "file://$TMP/v.html" > "$TMP/dom.html" 2>"$TMP/chrome.err"

python3 - "$TMP/dom.html" <<'PY'
import re,sys
dom=open(sys.argv[1],encoding='utf-8',errors='replace').read()
def attr(n):
    m=re.search(r'data-'+n+r'="([^"]*)"',dom); return m.group(1) if m else '(missing)'
print('probe :', attr('probe')[:3000])
print('errs  :', attr('errs')[:400])
print('banner:', attr('banner')[:200] or '(empty)')
PY
