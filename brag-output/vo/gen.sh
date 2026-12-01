#!/bin/bash
# The narration: one wav per line of lines.tsv, so every sentence has its own start time.
cd "$(dirname "$0")"
SPEED="${1:-0.93}"
while IFS=$'\t' read -r id text; do
  printf '%s' "$text" > "l$id.txt"
  npx --yes hyperframes tts --text-file "l$id.txt" --voice af_heart --speed "$SPEED" --output "l$id.wav" --json 2>&1 | tail -1
done < lines.tsv
