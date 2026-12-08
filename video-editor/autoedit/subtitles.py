"""자막 만들기: 단어 타이밍 → 짧은 자막 줄 → SRT / ASS 파일."""
import re
import sys

SENT_END = tuple(".!?。…~")


def clean(text):
    text = re.sub(r"\s+", " ", text).strip()
    return text.rstrip(".,。、")  # 유튜브식: 끝 마침표 없이


def words_to_cues(words, max_chars=18, max_dur=3.5, max_gap=0.6):
    """words: [{'start','end','text'}] → cues: [(start, end, text)]"""
    cues, cur = [], []

    def flush():
        if cur:
            text = clean("".join(w["text"] for w in cur))
            if text:
                cues.append([cur[0]["start"], cur[-1]["end"], text])
            cur.clear()

    for w in words:
        if cur:
            length = len("".join(x["text"] for x in cur).strip()) + len(w["text"].strip())
            if (w["start"] - cur[-1]["end"] > max_gap or length > max_chars
                    or w["end"] - cur[0]["start"] > max_dur):
                flush()
        cur.append(w)
        if w["text"].strip().endswith(SENT_END):
            flush()
    flush()
    # 자막끼리 겹치지 않게, 짧은 틈은 메워서 깜빡임 방지
    for a, b in zip(cues, cues[1:]):
        if b[0] - a[1] < 0.3:
            a[1] = b[0]
    return [tuple(c) for c in cues]


def split_text(text, max_chars):
    """긴 문장을 띄어쓰기 기준으로 max_chars 이하 조각으로."""
    parts, cur = [], ""
    for word in text.split():
        if cur and len(cur) + 1 + len(word) > max_chars:
            parts.append(cur)
            cur = word
        else:
            cur = f"{cur} {word}".strip()
    if cur:
        parts.append(cur)
    return parts or [text]


def _ts(t, sep=","):
    h, rem = divmod(max(t, 0), 3600)
    m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{int(s):02d}{sep}{int(round((s % 1) * 1000)) % 1000:03d}"


def write_srt(cues, path):
    with open(path, "w", encoding="utf-8") as f:
        for i, (s, e, t) in enumerate(cues, 1):
            f.write(f"{i}\n{_ts(s)} --> {_ts(e)}\n{t}\n\n")


def read_srt(path):
    with open(path, encoding="utf-8-sig") as f:
        blocks = re.split(r"\n\s*\n", f.read().strip())
    cues = []
    for b in blocks:
        lines = b.strip().splitlines()
        for i, line in enumerate(lines):
            m = re.match(r"(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)", line)
            if m:
                g = [int(x) for x in m.groups()]
                s = g[0] * 3600 + g[1] * 60 + g[2] + g[3] / 1000
                e = g[4] * 3600 + g[5] * 60 + g[6] + g[7] / 1000
                cues.append((s, e, " ".join(lines[i + 1:]).strip()))
                break
    return cues


def default_font():
    if sys.platform.startswith("win"):
        return "Malgun Gothic"
    if sys.platform == "darwin":
        return "Apple SD Gothic Neo"
    return "NanumGothic"


def write_ass(cues, path, width, height, font=None):
    portrait = height > width
    base = width if portrait else height
    size = round(base * (0.075 if portrait else 0.058))
    outline = max(2, round(size * 0.09))
    margin_v = round(height * (0.22 if portrait else 0.07))
    font = font or default_font()

    def ass_ts(t):
        h, rem = divmod(max(t, 0), 3600)
        m, s = divmod(rem, 60)
        return f"{int(h)}:{int(m):02d}:{s:05.2f}"

    with open(path, "w", encoding="utf-8") as f:
        f.write(f"""[Script Info]
ScriptType: v4.00+
PlayResX: {width}
PlayResY: {height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Default,{font},{size},&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,{outline},{max(1, outline // 2)},2,{round(width*0.05)},{round(width*0.05)},{margin_v},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
""")
        for s, e, t in cues:
            t = t.replace("{", "(").replace("}", ")").replace("\n", "\\N")
            # 살짝 커지며 나타나는 팝 효과
            anim = r"{\fscx85\fscy85\t(0,90,\fscx100\fscy100)}"
            f.write(f"Dialogue: 0,{ass_ts(s)},{ass_ts(e)},Default,,0,0,0,,{anim}{t}\n")
