#!/bin/zsh
# 연도별 Recap 표지 만들기 (Mac + Blender). 예: sync/yearend/studio/render_covers.sh 2031 2032
# 결과: assets/year/cover-<연도>.jpg (가로), cover-<연도>-tall.jpg (세로)
cd "$(dirname "$0")/../../.." || exit 1
B=/Applications/Blender.app/Contents/MacOS/Blender
T=$(mktemp -d)
for y in "$@"; do for k in wide tall; do
  $B -b -P sync/yearend/studio/cover.py -- $y $k $T/$y-$k.png 128 | grep -E "saved|Error"
  [ $k = wide ] && o=assets/year/cover-$y.jpg || o=assets/year/cover-$y-tall.jpg
  sips -s format jpeg -s formatOptions 84 $T/$y-$k.png --out $o >/dev/null || exit 1
done; done
