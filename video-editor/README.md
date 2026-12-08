# 영상 자동 편집기

촬영한 영상을 넣으면 **말 없는 부분을 잘라내고, 자막을 달고, 효과음을 넣어** 줍니다.
대본(.txt)을 넣으면 **내 목소리로 읽어서** 자막·효과음이 들어간 영상을 만들어 줍니다.

| 기능 | 명령 |
|---|---|
| 촬영 영상 자동 편집 (무음 컷 + 자막 + 효과음) | `python autoedit.py edit 영상.mp4` |
| 내 목소리 등록 (처음 한 번) | `python autoedit.py voice-setup 내목소리.mp3` |
| 대본 → 내 목소리 영상 | `python autoedit.py narrate 대본.txt` |
| 대본 → 배경 영상 위에 내 목소리 | `python autoedit.py narrate 대본.txt --video 배경.mp4` |

Windows 에서는 명령어 없이 **`영상편집.bat` 위에 영상을, `대본읽기.bat` 위에 대본 파일을 끌어다 놓기**만 해도 됩니다.

---

## 1. 설치 (처음 한 번)

1. **Python 3.10 이상**: https://www.python.org/downloads/ (설치할 때 "Add python.exe to PATH" 체크)
2. **ffmpeg**: 명령 프롬프트에서 `winget install Gyan.FFmpeg` (Mac: `brew install ffmpeg`)
3. 이 폴더에서:
   ```
   pip install -r requirements.txt
   ```

## 2. 촬영 영상 자동 편집

```
python autoedit.py edit 영상.mp4
```
→ `영상_편집.mp4` 와 `영상_편집.srt`(자막) 가 생깁니다.

하는 일
1. **무음 컷**: 0.6초 이상 조용한 부분을 잘라 템포를 빠르게
2. **자동 자막**: 음성 인식(Whisper)으로 받아 적어 짧은 줄로 나눠 화면 아래에 (세로 영상이면 쇼츠 위치)
3. **효과음**: 크게 잘린 이음새에 "휙~", 자막에 `짜잔`·`대박`·`포인트` 같은 말이 나오면 그 순간 효과음

자주 쓰는 옵션
| 옵션 | 뜻 |
|---|---|
| `--no-cut` / `--no-subs` / `--no-sfx` | 무음 컷 / 자막 / 효과음 끄기 |
| `--min-silence 1.0` | 1초 이상 조용할 때만 자르기 (덜 자르고 싶을 때) |
| `--silence-db -30` | 주변 소음이 있어서 잘 안 잘릴 때 |
| `--model large-v3` | 자막을 더 정확하게 (느림). 빠르게는 `small` |
| `--lang ja` | 일본어 영상 (영어 `en`) |
| `--bgm 음악.mp3` | 배경음악 깔기 (자동 반복, 크기 `--bgm-volume 0.1`) |
| `--font "NanumSquareRound"` | 자막 글꼴 바꾸기 |

**자막이 틀렸을 때**: 생성된 `영상_편집.srt` 를 메모장으로 고친 뒤
```
python autoedit.py edit 영상.mp4 --srt 영상_편집.srt
```
(원본 영상을 넣으세요. 같은 방식으로 다시 잘리므로 시간이 맞습니다.)

## 3. 내 목소리로 대본 읽기

### 3-1. 목소리 등록 (처음 한 번)

조용한 곳에서 **1~3분 정도** 평소 말투로 녹음한 파일(mp3, wav, m4a 등)을 준비하세요. 여러 개도 됩니다.

**방법 A. ElevenLabs (추천 · 한국어 품질 가장 좋음 · 유료)**
1. https://elevenlabs.io 가입 → Starter 요금제 이상 (목소리 복제는 유료 기능)
2. 프로필 → API Keys 에서 키 만들기
3. 이 폴더에 `.env` 파일을 만들고 한 줄 적기:
   ```
   ELEVENLABS_API_KEY=여기에_키
   ```
4. 등록:
   ```
   python autoedit.py voice-setup 내목소리.mp3
   ```

**방법 B. 내 컴퓨터에서 무료 (XTTS)**
```
pip install "coqui-tts[ko]"
python autoedit.py voice-setup 내목소리.wav --backend xtts
```
처음 실행 때 모델(약 2GB)을 받습니다. 그래픽카드(NVIDIA)가 없으면 느립니다. 품질은 A 보다 낮습니다.

### 3-2. 대본 쓰기

`대본.txt` (메모장, UTF-8) 예시:
```
안녕하세요! 오늘은 북유럽 꽃꽂이를 소개할게요.
첫 번째 포인트는 [ding] 줄기를 비스듬히 자르는 거예요.

[tada]
짜잔, 완성입니다. 정말 예쁘죠?
```
- 문장(. ! ?)마다 나눠서 읽고, 그대로 자막이 됩니다 (음성 인식이 필요 없어서 자막 오타 없음)
- **빈 줄** = 문단 바뀜 (조금 더 쉼)
- `[ding]` 처럼 대괄호로 쓰면 그 위치에 효과음. 효과음 이름은 `python autoedit.py sfx-list`

### 3-3. 영상 만들기

```
python autoedit.py narrate 대본.txt                         # 단색 배경 + 자막
python autoedit.py narrate 대본.txt --size 1080x1920        # 쇼츠(세로)
python autoedit.py narrate 대본.txt --video 꽃.mp4          # 내 영상 위에 내레이션
python autoedit.py narrate 대본.txt --video 꽃.mp4 --keep-audio 0.15   # 원래 소리도 작게
python autoedit.py narrate 대본.txt --audio-only            # 목소리 mp3 + 자막만
```
→ `대본_내레이션.mp4` 와 `대본_내레이션.srt`.
배경 영상이 내레이션보다 짧으면 반복, 길면 잘립니다.

한 번 만든 문장은 저장해 두기 때문에, 대본 일부만 고쳐서 다시 실행하면 **바뀐 문장만** 새로 만듭니다 (ElevenLabs 크레딧 절약).

## 4. 효과음 바꾸기

- **키워드 규칙**: `sfx_rules.json` 의 `keywords` 에 `"단어": "효과음이름"` 추가
- **내 효과음 파일**: `sfx/` 폴더에 `whoosh.mp3`, `ding.wav` 처럼 같은 이름으로 넣으면 기본음 대신 사용.
  새 이름(예: `sfx/웃음.mp3`)을 넣으면 `[웃음]` 이나 키워드 규칙에서 쓸 수 있습니다.
- 기본 효과음: `whoosh`(휙) `pop`(뽁) `ding`(띵) `tada`(짜잔) `boom`(쿵) `click`(딸깍)
- 전체 크기: `sfx_rules.json` 의 `volume`, 너무 자주 나오면 `min_interval`(초)을 크게

## 주의
- 목소리 복제는 **본인 목소리(또는 허락받은 목소리)만** 사용하세요.
- `.env`(API 키), `voice.json`, `voice/`(녹음 원본)는 GitHub 에 올라가지 않도록 설정되어 있습니다.
