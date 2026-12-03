#!/bin/bash
# 功能回归闸门：每轮后检查关键特性标记是否还在（防止整块回写把已完成的轮次冲掉）
# 阈值按“命中行数”，不是出现次数。
cd "$(dirname "$0")/.." || exit 1
F=game/index.html
declare -a M=(
  "hud-onboard|1" "plStartOnboard|3" "goalZh|5" "getFinalGrade|2" "resetAll|2"
  "uiShowResult|2" "auVoiceQueue|2" "pinchSpan|2" "UI_WHY_DEFS|3"
  "weightFor|3" "hud-result|3" "player:process|6" "ai:work|1" "AU_TIMBRE|2"
)
fail=0
for e in "${M[@]}"; do
  k="${e%%|*}"; min="${e##*|}"; n=$(grep -c -- "$k" "$F")
  if [ "$n" -lt "$min" ]; then echo "MISS $k $n < $min"; fail=1; else printf '  ok %-16s %s\n' "$k" "$n"; fi
done
[ $fail -eq 0 ] && echo "FEATURES OK" || echo "FEATURES FAILED"
exit $fail
