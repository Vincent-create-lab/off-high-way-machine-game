#!/bin/bash
# 额度探活 + 自动续跑：每 10 分钟试一次「继续优化」；
# 遇到 429 就继续等；一旦成功（这一轮 agy 会真的干活），写日志后退出。
cd "/Users/wanglikun/off high way machine game project" || exit 1
export PATH="$HOME/.local/bin:$PATH"
CID=02ddecc0-9a4c-4621-b10e-e1065565ba9b
LOG=ops/logs/quota.log
while :; do
  TS=$(date '+%F %T')
  OUT=$(agy --conversation "$CID" -p "继续优化" --output-format json --print-timeout 0 2>&1)
  if printf '%s' "$OUT" | grep -q 'RESOURCE_EXHAUSTED\|credits balance is too low'; then
    echo "$TS 429 still" >> "$LOG"
    sleep 600
    continue
  fi
  echo "$TS OPEN — round started" >> "$LOG"
  printf '%s\n' "$OUT" > "ops/logs/r_auto_$(date '+%m%d_%H%M').out"
  echo "$TS round finished" >> "$LOG"
  break
done
