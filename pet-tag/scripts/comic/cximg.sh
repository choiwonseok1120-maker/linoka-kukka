#!/bin/bash
# 만화 그림 1장: bash scripts/comic/cximg.sh <프롬프트 파일(절대 경로)> <출력 png>
# 홈 화면 그림 3장을 실제로 첨부한다(-i). 경로를 글로만 쓰면 Codex 는 그림을 보지 못한다(2026-12-20).
H="$(cd "$(dirname "$0")/../../public/img/story" && pwd)"
before=$(ls -t ~/.codex/generated_images 2>/dev/null | head -1)
(cd /tmp && timeout 900 codex exec --sandbox read-only --skip-git-repo-check "$(cat "$1")" \
  -i "$H/lost.jpg" -i "$H/reunion.jpg" -i "$H/scan.jpg" < /dev/null > "$2.log" 2>&1)
after=$(ls -t ~/.codex/generated_images | head -1)
[ "$after" = "$before" ] && { echo NOIMG; tail -5 "$2.log"; exit 1; }
cp ~/.codex/generated_images/$after/*.png "$2" && echo "done $2"
