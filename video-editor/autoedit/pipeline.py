"""전체 흐름: edit(영상 자동 편집) / narrate(대본 → 내 목소리 영상)."""
import os
import re
import shutil
import tempfile

import numpy as np

from . import ff, sfx, silence, subtitles

SR = ff.SR


# ───────────────────────── 공통: 최종 영상 만들기 ─────────────────────────
def render(out, workdir, duration, video=None, size=(1920, 1080), loop=False,
           main_audio=None, orig_volume=None, ass=None, sfx_wav=None,
           bgm=None, bgm_volume=0.12):
    inputs, chains, labels = [], [], []
    if video:
        inputs += (["-stream_loop", "-1"] if loop else []) + ["-i", os.path.abspath(video)]
    else:
        inputs += ["-f", "lavfi", "-i", f"color=c=0x15171c:s={size[0]}x{size[1]}:r=30"]
    video_has_audio = bool(video) and ff.has_audio(video)
    n = 1

    def add_audio(path, chain, loop_input=False):
        nonlocal n
        inputs.extend((["-stream_loop", "-1"] if loop_input else []) + ["-i", os.path.abspath(path)])
        chains.append(f"[{n}:a]{chain}[m{len(labels)}]")
        labels.append(f"[m{len(labels)}]")
        n += 1

    if main_audio:                                   # 내레이션
        add_audio(main_audio, "anull")
        if video_has_audio and orig_volume:          # 원본 소리를 작게 깔기
            chains.append(f"[0:a]volume={orig_volume}[m{len(labels)}]")
            labels.append(f"[m{len(labels)}]")
    elif video_has_audio:                            # 영상 원래 소리
        chains.append(f"[0:a]anull[m{len(labels)}]")
        labels.append(f"[m{len(labels)}]")
    else:                                            # 소리 없는 영상
        inputs += ["-f", "lavfi", "-t", f"{duration:.3f}", "-i", f"anullsrc=r={SR}:cl=mono"]
        chains.append(f"[{n}:a]anull[m{len(labels)}]")
        labels.append(f"[m{len(labels)}]")
        n += 1
    if sfx_wav:
        add_audio(sfx_wav, "anull")
    if bgm:
        add_audio(bgm, f"volume={bgm_volume}", loop_input=True)

    vchain = "[0:v]" + ("ass=subs.ass," if ass else "") + "format=yuv420p[vout]"
    amix = (f"{''.join(labels)}amix=inputs={len(labels)}:duration=first:normalize=0,"
            "alimiter=limit=0.95[aout]")
    fc = ";".join(chains + [vchain, amix])
    if ass:
        shutil.copy(ass, os.path.join(workdir, "subs.ass"))
    ff.run(["ffmpeg", *inputs, "-filter_complex", fc, "-map", "[vout]", "-map", "[aout]",
            "-t", f"{duration:.3f}", "-c:v", "libx264", "-preset", "medium", "-crf", "20",
            "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart",
            os.path.abspath(out)], cwd=workdir)


def place_keywords(track, cues, rules):
    """자막 글자 위치로 키워드가 나오는 순간을 추정해서 효과음."""
    for s, e, text in cues:
        for pos, name in sorted(sfx.keyword_hits(text, rules)):
            track.place(s + (e - s) * pos / max(1, len(text)), name)


# ───────────────────────── 1) 촬영 영상 자동 편집 ─────────────────────────
def edit(a):
    src = os.path.abspath(a.video)
    if not os.path.exists(src):
        raise SystemExit(f"[오류] 파일이 없습니다: {src}")
    out = a.output or os.path.splitext(src)[0] + "_편집.mp4"
    srt_out = os.path.splitext(out)[0] + ".srt"
    rules = sfx.load_rules()
    work = tempfile.mkdtemp(prefix="autoedit_")
    try:
        total0 = ff.duration(src)
        audio = ff.has_audio(src)
        base, cut_pts = src, []

        if a.cut and audio:
            print("① 말 없는 구간 찾는 중...")
            sil = silence.detect_silences(src, a.silence_db, a.min_silence)
            segs = silence.speech_segments(total0, sil, pad=a.pad)
            removed = total0 - sum(e - s for s, e in segs)
            if segs and removed > 0.3:
                print(f"   {total0:.1f}초 → {total0 - removed:.1f}초 ({removed:.1f}초, {len(sil)}군데 잘라냄)")
                base = os.path.join(work, "cut.mkv")
                silence.cut(src, segs, base, work)
                cut_pts = silence.cut_points(segs, rules.get("cut_min_removed", 1.0))
            else:
                print("   잘라낼 무음이 거의 없습니다.")
        total = ff.duration(base)

        cues = []
        if a.srt:
            print(f"② 자막 파일 사용: {a.srt}")
            cues = subtitles.read_srt(a.srt)
        elif audio and (a.subs or a.sfx):
            print("② 음성 인식으로 자막 만드는 중...")
            from .transcribe import transcribe
            wav = os.path.join(work, "speech.wav")
            ff.run(["ffmpeg", "-i", base, "-vn", "-ac", "1", "-ar", "16000", wav])
            words = transcribe(wav, a.model, a.lang)
            w, h = ff.video_size(base)
            cues = subtitles.words_to_cues(words, max_chars=14 if h > w else 20)
        if cues:
            subtitles.write_srt(cues, srt_out)
            print(f"   자막 {len(cues)}줄 → {srt_out}  (고친 뒤 --srt 로 다시 만들 수 있음)")

        ass = None
        if a.subs and cues:
            w, h = ff.video_size(base)
            ass = os.path.join(work, "cues.ass")
            subtitles.write_ass(cues, ass, w, h, a.font)

        sfx_wav = None
        if a.sfx:
            print("③ 효과음 넣는 중...")
            tr = sfx.Track(total, rules.get("volume", 0.45), rules.get("min_interval", 1.5))
            last = -99.0
            for t in cut_pts:  # 많이 잘린 이음새마다 휙~
                if t - last >= rules.get("cut_min_spacing", 6.0):
                    tr.place(max(0, t - 0.25), rules.get("cut_sound", "whoosh"),
                             rules.get("cut_sound_volume", 0.5), force=True)
                    last = t
            place_keywords(tr, cues, rules)
            print(f"   효과음 {tr.count}개")
            if tr.count:
                sfx_wav = os.path.join(work, "sfx.wav")
                tr.save(sfx_wav)

        print("④ 최종 영상 만드는 중...")
        render(out, work, total, video=base, ass=ass, sfx_wav=sfx_wav,
               bgm=a.bgm, bgm_volume=a.bgm_volume)
        print(f"\n완성! → {out}")
    finally:
        if not a.keep_temp:
            shutil.rmtree(work, ignore_errors=True)
        else:
            print(f"(작업 파일: {work})")


# ───────────────────────── 2) 대본 → 내 목소리 ─────────────────────────
TAG = re.compile(r"\[([\w-]+)\]")


def parse_script(text):
    """대본 → [(문장, 태그들[(글자위치, 효과음)], 문단끝여부)]"""
    items = []
    paras = [p for p in re.split(r"\n\s*\n", text.strip()) if p.strip()]
    for p in paras:
        sents = [s for s in re.split(r"(?<=[.!?。…~])\s+|\n", p.strip()) if s.strip()]
        for i, s in enumerate(sents):
            tags, clean, last = [], "", 0
            for m in TAG.finditer(s):
                clean += s[last:m.start()]
                tags.append((len(clean.strip()), m.group(1)))
                last = m.end()
            clean = re.sub(r"\s+", " ", clean + s[last:]).strip()
            items.append((clean, tags, i == len(sents) - 1))
    return items


def _trim(audio, thr=0.01, keep=0.03):
    idx = np.where(np.abs(audio) > thr)[0]
    if not len(idx):
        return audio
    k = int(SR * keep)
    return audio[max(0, idx[0] - k): idx[-1] + k]


def narrate(a):
    from .voice import Speaker
    src = os.path.abspath(a.script)
    with open(src, encoding="utf-8-sig") as f:
        items = parse_script(f.read())
    if not items:
        raise SystemExit("[오류] 대본이 비어 있습니다.")
    base = os.path.splitext(src)[0]
    out = a.output or (base + ("_내레이션.mp3" if a.audio_only else "_내레이션.mp4"))
    srt_out = os.path.splitext(out)[0] + ".srt"
    rules = sfx.load_rules()

    if a.video:
        w, h = ff.video_size(a.video)
    else:
        w, h = (int(x) for x in a.size.lower().split("x"))
    max_chars = 14 if h > w else 20

    speaker = Speaker()
    lead = 0.3
    pieces, cues, sfx_events = [np.zeros(int(SR * lead), np.float32)], [], []
    t = lead
    texts = [it[0] for it in items]
    no = 0
    print(f"① 내 목소리로 읽는 중... ({sum(1 for x in texts if x)}문장)")
    for i, (text, tags, para_end) in enumerate(items):
        if text:
            prev = next((x for x in reversed(texts[:i]) if x), "")
            nxt = next((x for x in texts[i + 1:] if x), "")
            no += 1
            print(f"   {no:3d}. {text}")
            audio = _trim(ff.load_audio(speaker.say(text, prev, nxt)))
            dur = len(audio) / SR
            # 자막: 긴 문장은 나눠서, 글자 수 비율로 시간 배분
            disp = subtitles.clean(text)
            parts = subtitles.split_text(disp, max_chars)
            total_chars = sum(len(p) for p in parts)
            st = t
            for p in parts:
                d = dur * len(p) / total_chars
                cues.append((st, st + d, p))
                st += d
            for pos, name in sfx.keyword_hits(text, rules):
                sfx_events.append((t + dur * pos / len(text), name, False))
            for pos, name in tags:
                sfx_events.append((t + dur * pos / max(1, len(text)), name, True))
            pieces.append(audio)
            t += dur
        else:  # [tada] 처럼 효과음만 있는 줄
            gap = 0.0
            for _, name in tags:
                sfx_events.append((t, name, True))
                snd = sfx.get(name)
                if snd is not None:
                    gap = max(gap, len(snd) / SR * 0.6)
            pieces.append(np.zeros(int(SR * gap), np.float32))
            t += gap
        pause = a.para_pause if para_end else a.pause
        pieces.append(np.zeros(int(SR * pause), np.float32))
        t += pause
    narration = np.concatenate(pieces)
    total = len(narration) / SR + 0.4

    subtitles.write_srt(cues, srt_out)
    work = tempfile.mkdtemp(prefix="autoedit_")
    try:
        narr_wav = os.path.join(work, "narration.wav")
        ff.save_wav(narr_wav, narration)

        sfx_wav = None
        if a.sfx and sfx_events:
            print("② 효과음 넣는 중...")
            tr = sfx.Track(total, rules.get("volume", 0.45), rules.get("min_interval", 1.5))
            for te, name, forced in sorted(sfx_events):
                tr.place(te, name, force=forced)
            print(f"   효과음 {tr.count}개")
            if tr.count:
                sfx_wav = os.path.join(work, "sfx.wav")
                tr.save(sfx_wav)

        if a.audio_only:
            mix = [narr_wav] + ([sfx_wav] if sfx_wav else [])
            fc = "".join(f"[{i}:a]" for i in range(len(mix))) + \
                f"amix=inputs={len(mix)}:duration=first:normalize=0,alimiter=limit=0.95"
            ff.run(["ffmpeg", *sum((["-i", m] for m in mix), []), "-filter_complex", fc,
                    "-b:a", "192k", os.path.abspath(out)])
        else:
            print("③ 영상 만드는 중...")
            ass = None
            if a.subs:
                ass = os.path.join(work, "cues.ass")
                subtitles.write_ass(cues, ass, w, h, a.font)
            loop = bool(a.video) and ff.duration(a.video) < total
            render(out, work, total, video=a.video, size=(w, h), loop=loop,
                   main_audio=narr_wav, orig_volume=a.keep_audio, ass=ass,
                   sfx_wav=sfx_wav, bgm=a.bgm, bgm_volume=a.bgm_volume)
        print(f"\n완성! → {out}\n자막 → {srt_out}")
    finally:
        shutil.rmtree(work, ignore_errors=True)
