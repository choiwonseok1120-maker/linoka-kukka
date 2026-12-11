# 출석 동물 애니메이션 — ChatGPT 이미지 프롬프트

공통 규칙
- 한 장 = 4×4 = 16칸, 정사각형, 작은 크기(1024×1024)
- 같은 대화방에 **첫 번째 푸들 시트**(달리기·점프·앉기 16칸)를 먼저 올리고 "이 캐릭터와 같은 그림체"라고 붙여서 요청
- 받은 시트는 그대로 Claude에게 주면 잘라서(투명 배경·스티커 테두리) 앱에 넣음
- 번호 = 왼쪽 위부터 오른쪽으로, 줄 바꿔 1~16

---

## A. 푸들 2번 시트 — 제자리 돌기·뒤돌아보기·기타 동작

```
Use the attached sprite sheet as the exact character reference: same toy poodle, same apricot color, same proportions, same soft hand-drawn sticker art style, same line weight.

Make a NEW sprite sheet: one square image, a 4x4 grid of 16 equal cells, no grid lines, no numbers, no text.
Every cell: pure flat white background, no shadow, no ground, no effects or symbols (no hearts, stars, motion lines). The dog is the same size in every cell, centered horizontally, and all four paws (when standing) touch the SAME invisible baseline near the bottom of the cell. The camera never moves; only the dog moves.

Cells 1-8 (rows 1-2): the dog spins around in place chasing its own tail, like a real dog turning on a turntable, rotating 45 degrees per cell, clockwise seen from above. The body is curved into a C shape, head reaching toward the tail. It stays on the same spot.
1. side view, facing right, head turned back toward its tail
2. three-quarter rear view, we see its back and right side, head peeking over toward the tail
3. full rear view, rump and tail toward the camera, head visible at one side
4. three-quarter rear view facing left
5. side view, facing left, head turned back toward its tail
6. three-quarter front view facing left, curved body
7. full front view facing the camera, body curved, head turned to one side
8. three-quarter front view facing right
(cell 8 must flow naturally back into cell 1)

Cells 9-12 (row 3): standing dog turns around to face the other way, turning through the front (toward the camera), small steps, legs naturally repositioned:
9. side view standing, facing right
10. three-quarter front view, facing right-front
11. full front view facing the camera, looking at us
12. three-quarter front view, facing left-front

Cells 13-16 (row 4):
13. standing facing right, head turned back over its shoulder toward the camera, head tilted curiously
14. play bow: front legs stretched down flat, rump and tail up high, facing right, happy face
15. sitting facing right, mouth wide open barking
16. lying on its back, belly up, paws in the air, happy face (rolling over)
```

포인트
- 1~8 제자리 돌기: 스티커를 빙글 돌리는 대신 **몸 방향이 45°씩 실제로 바뀌는 그림** 8장 → 자연스러운 꼬리 쫓기
- 9~12 뒤돌아보기: 앞(얼굴 쪽)을 거쳐 반대편으로 → 마지막에 오른쪽 그림을 좌우 반전해서 이어 붙임(그래서 왼쪽 옆모습은 따로 필요 없음)

---

## B. 고양이 1번 시트 (7일 완주 후 2번째 동물)

```
Use the attached toy poodle sprite sheet ONLY as the style reference (same soft hand-drawn sticker art style, line weight and colors softness, same layout).

Make a sprite sheet of a cute cream-and-orange tabby kitten: one square image, a 4x4 grid of 16 equal cells, no grid lines, no numbers, no text. Pure flat white background in every cell, no shadow, no ground, no effects. Same size in every cell, centered, paws on the same invisible baseline near the bottom. All cells facing right.

Cells 1-8 (rows 1-2): a smooth looping run cycle (gallop), side view facing right, 8 evenly spaced phases, tail up.
Cells 9-12 (row 3): a jump: 9 crouch ready, 10 take-off stretched, 11 highest point tucked, 12 landing on front paws.
Cells 13-16 (row 4): sitting facing right, a loop of tail swishing and a slow blink: 13 tail left, 14 tail center, 15 tail right with eyes half closed, 16 tail center.
```

## C. 시바견 1번 시트 (14일 완주 후 3번째 동물)

```
Use the attached toy poodle sprite sheet ONLY as the style reference (same soft hand-drawn sticker art style, line weight and color softness, same layout).

Make a sprite sheet of a cute red shiba inu puppy with a curled tail: one square image, a 4x4 grid of 16 equal cells, no grid lines, no numbers, no text. Pure flat white background in every cell, no shadow, no ground, no effects. Same size in every cell, centered, paws on the same invisible baseline near the bottom. All cells facing right.

Cells 1-8 (rows 1-2): a smooth looping run cycle, side view facing right, 8 evenly spaced phases, ears back a little, tongue out.
Cells 9-12 (row 3): a jump: 9 crouch ready, 10 take-off stretched, 11 highest point tucked, 12 landing on front paws.
Cells 13-16 (row 4): sitting facing right, happy tail-wag loop: 13 tail left, 14 tail center, 15 tail right with mouth open smiling, 16 tail center.
```

고양이·시바도 마음에 들면, A와 같은 2번 시트(돌기·뒤돌기)를 "푸들" 자리에 동물 이름만 바꿔서 요청하면 됨.

---

## 잘 안 나올 때 한 줄 추가
- 칸마다 크기가 다르면: `Keep the character exactly the same size in all 16 cells.`
- 돌기가 그냥 같은 그림이면: `Each of cells 1-8 must show a clearly different body angle, like a 3D model rotated 45 degrees each time.`
- 그림자·땅이 생기면: `Absolutely no shadow and no ground line.`
- 칸이 16개가 아니면: `Exactly 4 columns and 4 rows.`
