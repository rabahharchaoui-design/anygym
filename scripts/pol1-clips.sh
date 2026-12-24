#!/bin/sh
# PLAN POL1: the before and after side by sides of pass 1, from the clips tests/pol1-record.spec.ts
# recorded (reports/pol1/raw/<before|after>-<clip>.webm): one MP4 and one GIF per clip in reports/pol1/.
# Run: sh scripts/pol1-clips.sh   (needs ffmpeg)
set -e
dir=reports/pol1
for clip in scroll skeleton delete lift; do
  b="$dir/raw/before-$clip.webm"
  a="$dir/raw/after-$clip.webm"
  [ -f "$b" ] && [ -f "$a" ] || { echo "missing $clip"; continue; }
  # Side by side, before on the left and after on the right, at the length of the longer clip (the shorter holds its last frame).
  graph="[0:v]scale=-2:640,tpad=stop_mode=clone:stop_duration=30[l];[1:v]scale=-2:640,tpad=stop_mode=clone:stop_duration=30[r];[l][r]hstack=inputs=2[v]"
  len=$(for f in "$b" "$a"; do ffprobe -v error -show_entries format=duration -of csv=p=0 "$f"; done | sort -n | tail -1)
  ffmpeg -y -v error -i "$b" -i "$a" -filter_complex "$graph" -map '[v]' -t "$len" -c:v libx264 -crf 30 -preset slow -pix_fmt yuv420p -movflags +faststart "$dir/pol1-$clip-before-after.mp4"
  ffmpeg -y -v error -i "$dir/pol1-$clip-before-after.mp4" -vf "fps=10,scale=420:-1:flags=lanczos,split[s0][s1];[s0]palettegen=max_colors=64[p];[s1][p]paletteuse=dither=bayer" "$dir/pol1-$clip-before-after.gif"
done
du -ch "$dir"/*.mp4 "$dir"/*.gif "$dir"/raw/* | tail -1
