"""ffmpeg / ffprobe 를 다루는 도우미."""
import json
import re
import shutil
import subprocess
import sys

import numpy as np

SR = 44100  # 내부에서 쓰는 오디오 샘플레이트


def need_ffmpeg():
    for tool in ("ffmpeg", "ffprobe"):
        if not shutil.which(tool):
            sys.exit(f"[오류] {tool} 를 찾을 수 없습니다. README 의 설치 방법을 확인하세요.")


def run(cmd, cwd=None, quiet=True):
    """ffmpeg 실행. 실패하면 마지막 오류 줄을 보여주고 종료."""
    cmd = [str(c) for c in cmd]
    if quiet and cmd[0] == "ffmpeg":
        cmd[1:1] = ["-hide_banner", "-loglevel", "error", "-y"]
    p = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True,
                       encoding="utf-8", errors="replace")
    if p.returncode != 0:
        tail = "\n".join(p.stderr.strip().splitlines()[-15:])
        sys.exit(f"[오류] {cmd[0]} 실패:\n{tail}")
    return p


def probe(path):
    p = run(["ffprobe", "-v", "error", "-print_format", "json",
             "-show_format", "-show_streams", path])
    return json.loads(p.stdout)


def duration(path):
    return float(probe(path)["format"]["duration"])


def has_audio(path):
    return any(s["codec_type"] == "audio" for s in probe(path)["streams"])


def video_size(path):
    """회전 정보까지 반영한 실제 화면 크기 (가로, 세로)."""
    for s in probe(path)["streams"]:
        if s["codec_type"] != "video":
            continue
        w, h = int(s["width"]), int(s["height"])
        rot = s.get("tags", {}).get("rotate")
        for sd in s.get("side_data_list", []):
            if "rotation" in sd:
                rot = sd["rotation"]
        if rot is not None and abs(int(float(rot))) % 180 == 90:
            w, h = h, w
        return w, h
    raise SystemExit(f"[오류] 영상 스트림이 없습니다: {path}")


def major_version():
    out = subprocess.run(["ffmpeg", "-version"], capture_output=True, text=True).stdout
    m = re.search(r"version\D*(\d+)", out)
    return int(m.group(1)) if m else 6


def filter_script_args(path):
    """긴 필터를 파일로 넘기기 (ffmpeg 7 부터 문법이 바뀜)."""
    if major_version() >= 7:
        return ["-/filter_complex", path]
    return ["-filter_complex_script", path]


def load_audio(path, sr=SR):
    """아무 오디오/영상 파일 → float32 모노 numpy 배열."""
    p = subprocess.run(["ffmpeg", "-v", "error", "-i", str(path), "-vn", "-ac", "1",
                        "-ar", str(sr), "-f", "f32le", "-"], capture_output=True)
    if p.returncode != 0:
        sys.exit(f"[오류] 오디오를 읽을 수 없습니다: {path}\n{p.stderr.decode(errors='replace')[-500:]}")
    return np.frombuffer(p.stdout, dtype=np.float32).copy()


def save_wav(path, audio, sr=SR):
    import wave
    a = np.clip(audio, -1.0, 1.0)
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes((a * 32767).astype("<i2").tobytes())
