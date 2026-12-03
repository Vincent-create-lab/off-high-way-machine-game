#!/bin/bash
# 多场景截图：注入 JS 打开某个 UI 状态后截图。只读副本，不碰 game/index.html。
# 用法: ops/shot.sh <scene> [tag]   scene: default|cards|inspect|lab|help|tour|toolbar
set -uo pipefail
PROJ="/Users/wanglikun/off high way machine game project"
SCENE="${1:-default}"
TAG="${2:-$SCENE}"
TMP="/tmp/emshot-$SCENE"
rm -rf "$TMP"; mkdir -p "$TMP"
cp "$PROJ/game/index.html" "$TMP/index.html"
python3 - "$TMP/index.html" "$TMP/v.html" "$SCENE" <<'PY'
import sys
src=open(sys.argv[1],encoding='utf-8').read()
scene=sys.argv[3]
acts={
 'default': "EM.cameraCtrl.zoom(7.2);EM.cameraCtrl.orbit(0.35,0);",
 'cards':   "EM.cameraCtrl.zoom(7.2);EM.ui.openCards();",
 'inspect': "EM.ui.openInspector('exc');",
 'lab':     "EM.labs.open('excLever');",
 'help':    "document.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyH',key:'h'}));",
 'tour':    "EM.polish.toggleTour(true);",
 'toolbar': "EM.cameraCtrl.zoom(9);",
}
inj = ("<script>window.__E=[];window.addEventListener('error',e=>window.__E.push(String(e.message||e)));"
       "setTimeout(()=>{try{%s}catch(e){window.__E.push('scene:'+e)};"
       "document.body.dataset.errs=JSON.stringify(window.__E.slice(0,3));},6000);</script></body>") % acts.get(scene,'')
open(sys.argv[2],'w',encoding='utf-8').write(src.replace('</body>', inj, 1))
PY
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
TMPDIR=/tmp "$CHROME" --headless=new --no-sandbox --user-data-dir=/tmp/emprof3 \
  --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader \
  --window-size=1280,720 --allow-file-access-from-files --virtual-time-budget=26000 \
  --screenshot="$PROJ/shots/$TAG.png" --dump-dom "file://$TMP/v.html" > "$TMP/dom.html" 2>"$TMP/chrome.err"
echo "scene=$SCENE -> shots/$TAG.png $(du -h "$PROJ/shots/$TAG.png" 2>/dev/null | cut -f1)"
grep -o 'data-errs="[^"]*"' "$TMP/dom.html" | head -1
