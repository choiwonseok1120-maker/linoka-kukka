"""무음 구간을 찾아서 잘라내기 (말 없는 부분 자동 컷)."""
import os
import re

from . import ff


def detect_silences(path, noise_db=-35, min_silence=0.6):
    p = ff.run(["ffmpeg", "-hide_banner", "-nostats", "-i", path, "-vn",
                "-af", f"silencedetect=n={noise_db}dB:d={min_silence}",
                "-f", "null", "-"], quiet=False)
    silences, start = [], None
    for line in p.stderr.splitlines():
        m = re.search(r"silence_start: (-?[\d.]+)", line)
        if m:
            start = max(0.0, float(m.group(1)))
        m = re.search(r"silence_end: ([\d.]+)", line)
        if m and start is not None:
            silences.append((start, float(m.group(1))))
            start = None
    if start is not None:  # 끝까지 조용한 경우
        silences.append((start, ff.duration(path)))
    return silences


def speech_segments(total, silences, pad=0.12, min_keep=0.15):
    """무음의 반대 = 남길 구간. 앞뒤로 pad 초씩 여유를 둠."""
    keep, cur = [], 0.0
    for s, e in silences:
        if s > cur:
            keep.append((cur, s))
        cur = max(cur, e)
    if cur < total:
        keep.append((cur, total))
    padded = []
    for s, e in keep:
        s, e = max(0.0, s - pad), min(total, e + pad)
        if padded and s <= padded[-1][1]:
            padded[-1] = (padded[-1][0], e)
        else:
            padded.append((s, e))
    return [(s, e) for s, e in padded if e - s >= min_keep]


def cut(src, segments, out, workdir):
    """segments 구간만 이어 붙인 새 영상 만들기."""
    n = len(segments)
    vs = "".join(f"[v{i}]" for i in range(n))
    as_ = "".join(f"[a{i}]" for i in range(n))
    lines = [f"[0:v]split={n}{vs};", f"[0:a]asplit={n}{as_};"]
    pairs = ""
    for i, (s, e) in enumerate(segments):
        lines.append(f"[v{i}]trim=start={s:.3f}:end={e:.3f},setpts=PTS-STARTPTS[vt{i}];")
        lines.append(f"[a{i}]atrim=start={s:.3f}:end={e:.3f},asetpts=PTS-STARTPTS[at{i}];")
        pairs += f"[vt{i}][at{i}]"
    lines.append(f"{pairs}concat=n={n}:v=1:a=1[v][a]")
    script = os.path.join(workdir, "cut_filter.txt")
    with open(script, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))
    ff.run(["ffmpeg", "-i", src, *ff.filter_script_args(script),
            "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "veryfast",
            "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "pcm_s16le", "-ar", ff.SR, out])


def cut_points(segments, min_removed=1.0):
    """컷 후 타임라인에서 '많이 잘려나간' 이음새 위치 (효과음용)."""
    pts, t = [], 0.0
    for i, (s, e) in enumerate(segments):
        t += e - s
        if i + 1 < len(segments) and segments[i + 1][0] - e >= min_removed:
            pts.append(t)
    return pts
