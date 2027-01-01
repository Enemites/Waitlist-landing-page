#!/usr/bin/env bash
# Render the Floodgate match and encode its web assets. Needs Blender 5 and ffmpeg (libx264, libwebp).
# Frames are cached in .cache/floodgate; delete that folder to render from scratch.
set -euo pipefail
cd "$(dirname "$0")/.."

CACHE=.cache/floodgate
ASSETS=public/assets/realms/floodgate
PAGE=0x0b0c0e # --entry-bg on the Competitive path: the model has no frame, so the ground must match.
STILL_WIDTH=1920
CLIP_WIDTH=1600
mkdir -p "$CACHE/stills" "$CACHE/frames" "$ASSETS"

blender_floodgate() { blender -b -P scripts/render-floodgate.py -- "$@"; }

[ -f "$CACHE/stills/start.png" ] || blender_floodgate still "$CACHE/stills" $STILL_WIDTH 128
for move in repair defend; do
  [ -f "$CACHE/stills/$move.png" ] || blender_floodgate still "$CACHE/stills" $STILL_WIDTH 128 $move 59
done
[ -f "$CACHE/frames/anchors.json" ] || blender_floodgate frames "$CACHE/frames" $CLIP_WIDTH 32

for name in start repair defend; do
  for width in 960 1920; do
    ffmpeg -y -loglevel error -f lavfi -i "color=$PAGE:s=${STILL_WIDTH}x$((STILL_WIDTH / 2)),format=gbrp" -i "$CACHE/stills/$name.png" \
      -filter_complex "[0][1]overlay=format=gbrp,scale=$width:-1:flags=lanczos" -frames:v 1 -c:v libwebp -quality 86 -compression_level 6 "$ASSETS/$name-$width.webp"
  done
done

for move in repair defend; do
  ffmpeg -y -loglevel error -f lavfi -i "color=$PAGE:s=${CLIP_WIDTH}x$((CLIP_WIDTH / 2)):r=24,format=gbrp" -framerate 24 -i "$CACHE/frames/$move-%03d.png" \
    -filter_complex "[0][1]overlay=format=gbrp:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p" \
    -c:v libx264 -preset veryslow -crf 21 -colorspace bt709 -color_primaries bt709 -color_trc bt709 -color_range tv \
    -an -movflags +faststart "$ASSETS/$move.mp4"
done

cp "$CACHE/frames/anchors.json" src/components/product/floodgate-anchors.json
ls -la "$ASSETS"
