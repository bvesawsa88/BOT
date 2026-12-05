#!/bin/bash
# usage: bash tools/bot-arena/run.sh <dirX> <dirY> <level|lvX:lvY> <totalSeeds> <workers> <tag> [seedBase]
# example: bash tools/bot-arena/run.sh js tools/bot-arena/old normal 96 8 test 1000
S="$(cd "$(dirname "$0")" && pwd)"
OUT="$S/out"; mkdir -p "$OUT"
X=$(cd "$1" && pwd); Y=$(cd "$2" && pwd); LV=$3; N=$4; W=$5; TAG=$6; BASE=${7:-1000}
per=$(( (N + W - 1) / W ))
rm -f "$OUT"/out_${TAG}_*.jsonl
for i in $(seq 0 $((W-1))); do
  node "$S/arena.js" "$X" "$Y" $LV $((BASE + i*per)) $per > "$OUT/out_${TAG}_$i.jsonl" 2>"$OUT/err_${TAG}_$i.txt" &
done
wait
cat "$OUT"/out_${TAG}_*.jsonl > "$OUT/res_$TAG.jsonl"
node "$S/stats.js" "$OUT/res_$TAG.jsonl"
