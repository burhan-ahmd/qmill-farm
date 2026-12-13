#!/usr/bin/env bash
# Decode opus+base64 audio (GitHub push is text-only) back to public/*.wav
set -euo pipefail
cd "$(dirname "$0")"
for f in audio-b64/semmelweis/*.opus.b64 audio-b64/sfx/*.opus.b64; do
  rel="${f#audio-b64/}"; rel="${rel%.opus.b64}"
  mkdir -p "public/$(dirname "$rel")"
  base64 -d "$f" > /tmp/decode.opus
  ffmpeg -v error -y -i /tmp/decode.opus -ar 48000 "public/$rel.wav"
done
ls -la public/semmelweis public/sfx | head -n 40
