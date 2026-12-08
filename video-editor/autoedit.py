#!/usr/bin/env python3
"""영상 자동 편집기

  python autoedit.py edit 영상.mp4              # 무음 컷 + 자막 + 효과음
  python autoedit.py voice-setup 내목소리.mp3    # 내 목소리 등록 (처음 한 번)
  python autoedit.py narrate 대본.txt            # 대본을 내 목소리로 읽은 영상
  python autoedit.py narrate 대본.txt --video 배경.mp4
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from autoedit import ff, pipeline, sfx, subtitles  # noqa: E402

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def common(p):
    p.add_argument("-o", "--output", help="저장할 파일 이름")
    p.add_argument("--no-subs", dest="subs", action="store_false", help="자막 넣지 않기")
    p.add_argument("--no-sfx", dest="sfx", action="store_false", help="효과음 넣지 않기")
    p.add_argument("--font", default=None, help=f"자막 글꼴 (기본: {subtitles.default_font()})")
    p.add_argument("--bgm", help="배경음악 파일 (자동 반복)")
    p.add_argument("--bgm-volume", type=float, default=0.12, help="배경음악 크기 (기본 0.12)")


def main():
    ap = argparse.ArgumentParser(description="영상 자동 편집기", formatter_class=argparse.RawTextHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True)

    e = sub.add_parser("edit", help="촬영 영상 자동 편집 (무음 컷 + 자막 + 효과음)")
    e.add_argument("video")
    common(e)
    e.add_argument("--no-cut", dest="cut", action="store_false", help="무음 자르지 않기")
    e.add_argument("--silence-db", type=float, default=-35,
                   help="이보다 작은 소리는 무음 취급 (기본 -35, 잡음 많으면 -30)")
    e.add_argument("--min-silence", type=float, default=0.6, help="이 초 이상 조용하면 자름 (기본 0.6)")
    e.add_argument("--pad", type=float, default=0.12, help="말 앞뒤로 남길 여유 초 (기본 0.12)")
    e.add_argument("--model", default="medium",
                   help="음성 인식 모델: small(빠름) / medium(기본) / large-v3(정확, 느림)")
    e.add_argument("--lang", default="ko", help="언어 (기본 ko, 일본어 ja, 영어 en)")
    e.add_argument("--srt", help="직접 고친 자막(.srt)으로 다시 만들기")
    e.add_argument("--keep-temp", action="store_true", help=argparse.SUPPRESS)

    v = sub.add_parser("voice-setup", help="내 목소리 등록 (처음 한 번)")
    v.add_argument("samples", nargs="+", help="내 목소리 녹음 파일 (1~3분, 잡음 없이)")
    v.add_argument("--backend", choices=["chatterbox", "xtts", "elevenlabs"], default="chatterbox",
                   help="chatterbox(무료, 기본) / xtts(무료, 비상업용) / elevenlabs(유료)")
    v.add_argument("--name", default="내 목소리")

    n = sub.add_parser("narrate", help="대본을 내 목소리로 읽은 영상 만들기")
    n.add_argument("script", help="대본 텍스트 파일 (.txt, UTF-8)")
    common(n)
    n.add_argument("--video", help="배경 영상 (짧으면 반복, 길면 잘림). 없으면 단색 배경")
    n.add_argument("--keep-audio", type=float, default=0.0,
                   help="배경 영상 원래 소리 크기 (기본 0 = 끔, 예: 0.15)")
    n.add_argument("--size", default="1920x1080", help="배경 영상이 없을 때 크기 (쇼츠: 1080x1920)")
    n.add_argument("--pause", type=float, default=0.25, help="문장 사이 쉼 (초)")
    n.add_argument("--para-pause", type=float, default=0.7, help="문단 사이 쉼 (초)")
    n.add_argument("--audio-only", action="store_true", help="영상 없이 음성(mp3)+자막만")

    sub.add_parser("sfx-list", help="쓸 수 있는 효과음 이름 보기")

    a = ap.parse_args()
    ff.need_ffmpeg()
    if a.cmd == "edit":
        pipeline.edit(a)
    elif a.cmd == "narrate":
        pipeline.narrate(a)
    elif a.cmd == "voice-setup":
        from autoedit import voice
        voice.setup(a.samples, a.backend, a.name)
    elif a.cmd == "sfx-list":
        print("효과음:", ", ".join(sfx.names()))
        print("대본에서 [ding] 처럼 쓰거나, sfx_rules.json 의 keywords 에 추가하세요.")


if __name__ == "__main__":
    main()
