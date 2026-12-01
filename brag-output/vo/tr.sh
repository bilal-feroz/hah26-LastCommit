#!/bin/bash
# Word timings for every narration line, measured from the audio (Parakeet, on this machine).
VO="$(cd "$(dirname "$0")" && pwd)"
TR="$(mktemp -d)"
mkdir -p "$VO/words"
cd "$TR"
for id in 01 02 03 04 05 06 07 08 09 10 11 12 13 14 15 16 17 18 19; do
  npx --yes hyperframes transcribe "$VO/l$id.wav" --dir . --json > "out-$id.log" 2>&1
  cp transcript.json "$VO/words/l$id.json"
done
