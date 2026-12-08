"""효과음: 기본 효과음은 코드로 직접 합성 (파일 필요 없음).
sfx/ 폴더에 같은 이름의 wav/mp3 를 넣으면 그 파일을 대신 사용합니다. 예) sfx/ding.mp3
"""
import json
import os

import numpy as np

from . import ff

SR = ff.SR
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SFX_DIR = os.path.join(HERE, "sfx")
RULES_FILE = os.path.join(HERE, "sfx_rules.json")


def _t(dur):
    return np.arange(int(SR * dur)) / SR


def whoosh(dur=0.55):
    rng = np.random.default_rng(1)
    t = _t(dur)
    noise = rng.standard_normal(len(t))
    x = t / dur
    fc = 300 + 4500 * np.sin(np.pi * x) ** 2          # 필터가 열렸다 닫힘
    alpha = 1 - np.exp(-2 * np.pi * fc / SR)
    out, y = np.empty_like(noise), 0.0
    for i, (n, a) in enumerate(zip(noise, alpha)):
        y += a * (n - y)
        out[i] = y
    return out * np.sin(np.pi * x) ** 2


def pop(dur=0.12):
    t = _t(dur)
    f = 900 * (250 / 900) ** (t / dur)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / 0.03)


def _bell(freq, dur=1.2):
    t = _t(dur)
    s = sum(a * np.sin(2 * np.pi * freq * k * t) * np.exp(-t * d)
            for k, a, d in [(1, 1.0, 3.5), (2.76, 0.35, 6), (5.4, 0.15, 9)])
    return s * np.minimum(1, t / 0.003)


def ding():
    return _bell(1046.5)


def tada():
    out = np.zeros(int(SR * 1.6))
    for i, f in enumerate([523.3, 659.3, 784.0, 1046.5]):
        b = _bell(f, 1.3) * (0.7 if i < 3 else 1.0)
        st = int(SR * 0.09 * i)
        out[st:st + len(b)] += b[: len(out) - st]
    return out


def boom(dur=0.9):
    t = _t(dur)
    f = 40 + 80 * np.exp(-t * 8)
    body = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.5)
    hit = np.random.default_rng(2).standard_normal(len(t)) * np.exp(-t * 40) * 0.4
    return body + hit


def click():
    t = _t(0.03)
    return np.random.default_rng(3).standard_normal(len(t)) * np.exp(-t * 300)


BUILTIN = {"whoosh": whoosh, "pop": pop, "ding": ding, "tada": tada, "boom": boom, "click": click}
_cache = {}


def get(name):
    if name in _cache:
        return _cache[name]
    snd = None
    for ext in (".wav", ".mp3", ".ogg", ".m4a"):
        p = os.path.join(SFX_DIR, name + ext)
        if os.path.exists(p):
            snd = ff.load_audio(p)
            break
    if snd is None:
        if name not in BUILTIN:
            print(f"  [경고] 효과음 '{name}' 이 없습니다 (sfx/{name}.mp3 를 넣어주세요). 건너뜀.")
            return None
        snd = BUILTIN[name]()
    peak = np.max(np.abs(snd)) or 1.0
    _cache[name] = (snd / peak * 0.9).astype(np.float32)
    return _cache[name]


def names():
    files = {os.path.splitext(f)[0] for f in os.listdir(SFX_DIR)} if os.path.isdir(SFX_DIR) else set()
    return sorted(set(BUILTIN) | files)


def load_rules():
    with open(RULES_FILE, encoding="utf-8") as f:
        return json.load(f)


def keyword_hits(text, rules):
    """text 안에 들어있는 키워드 → [(글자 위치, 효과음 이름)]"""
    hits = []
    for kw, name in rules.get("keywords", {}).items():
        start = 0
        while (i := text.find(kw, start)) != -1:
            hits.append((i, name))
            start = i + len(kw)
    return hits


class Track:
    """영상 길이만큼의 효과음 트랙. place() 로 원하는 시간에 소리를 얹음."""

    def __init__(self, total_sec, volume=0.5, min_interval=1.5):
        self.audio = np.zeros(int(SR * (total_sec + 2)), dtype=np.float32)
        self.volume, self.min_interval = volume, min_interval
        self.last, self.count = -99.0, 0

    def place(self, t, name, gain=1.0, force=False):
        if not force and t - self.last < self.min_interval:
            return
        snd = get(name)
        if snd is None:
            return
        st = max(0, int(SR * t))
        end = min(len(self.audio), st + len(snd))
        self.audio[st:end] += snd[: end - st] * self.volume * gain
        self.last, self.count = t, self.count + 1

    def save(self, path):
        ff.save_wav(path, self.audio)
