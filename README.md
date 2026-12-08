# LINOKA Kukka 웹사이트

북유럽 플라워 디자인 협회 LINOKA Kukka 공식 사이트 (일본어 / 한국어 / 영어).
설치나 빌드가 필요 없는 정적 사이트입니다.

## 폴더 구성
| 경로 | 내용 |
|---|---|
| `site/index.html` | 일본어 메인 |
| `site/ko/` | 한국어 페이지 |
| `site/en/` | 영어 페이지 |
| `site/branch.html` | 지부 인정교 목록 (ko/en 폴더에도 있음) |
| `site/css/style.css` | 디자인 (맨 위 `:root` 에서 색상 변경) |
| `site/js/main.js` | 메뉴·스크롤 동작 |
| `video-editor/` | 영상 자동 편집기 (무음 컷·자막·효과음·내 목소리 내레이션) — 사용법은 그 폴더의 README |

## 미리보기 (내 컴퓨터)
```
node tools/serve.js
```
→ http://localhost:5173

## 공개 (자동)
`main` 브랜치에 올리면 GitHub Actions 가 `site/` 폴더를 GitHub Pages 에 자동 배포합니다.

## 내용 수정 시 주의
언어별로 파일이 따로 있으므로 가격·공지 등을 바꿀 때는 일본어·한국어·영어 3개 파일을 모두 수정하세요.
