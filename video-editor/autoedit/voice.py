"""내 목소리로 대본 읽기 (보이스 클로닝 TTS).

방식 3가지:
  chatterbox : 무료 (기본). 내 컴퓨터에서 실행, MIT 라이선스라 유튜브 수익화 등 상업 이용 가능
  xtts       : 무료. 내 컴퓨터에서 실행, 단 비상업 라이선스(CPML)
  elevenlabs : 유료 서비스 (Starter 요금제 이상, 인터넷 필요)
설정은 voice.json 에 저장됩니다.
"""
import hashlib
import json
import os
import shutil
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(HERE, "voice.json")
VOICE_DIR = os.path.join(HERE, "voice")
CACHE_DIR = os.path.join(HERE, ".cache", "tts")
API = "https://api.elevenlabs.io/v1"


def _api_key():
    key = os.environ.get("ELEVENLABS_API_KEY")
    env = os.path.join(HERE, ".env")
    if not key and os.path.exists(env):
        for line in open(env, encoding="utf-8"):
            if line.strip().startswith("ELEVENLABS_API_KEY="):
                key = line.split("=", 1)[1].strip().strip('"\'')
    if not key:
        sys.exit("[오류] ElevenLabs API 키가 없습니다. video-editor/.env 파일에\n"
                 "  ELEVENLABS_API_KEY=여기에_키\n를 적어주세요 (README 참고).")
    return key


def load_config():
    if not os.path.exists(CONFIG):
        sys.exit("[오류] 아직 목소리가 등록되지 않았습니다. 먼저:\n"
                 "  python autoedit.py voice-setup 내목소리.mp3")
    with open(CONFIG, encoding="utf-8") as f:
        return json.load(f)


def setup(samples, backend="chatterbox", name="내 목소리"):
    for s in samples:
        if not os.path.exists(s):
            sys.exit(f"[오류] 파일이 없습니다: {s}")
    os.makedirs(VOICE_DIR, exist_ok=True)
    kept = []
    for s in samples:  # 원본 샘플은 voice/ 폴더에 보관
        dst = os.path.join(VOICE_DIR, os.path.basename(s))
        if os.path.abspath(s) != os.path.abspath(dst):
            shutil.copy2(s, dst)
        kept.append(dst)

    cfg = {"backend": backend, "name": name, "samples": kept}
    if backend == "elevenlabs":
        import requests
        files = [("files", (os.path.basename(p), open(p, "rb"))) for p in kept]
        r = requests.post(f"{API}/voices/add", headers={"xi-api-key": _api_key()},
                          data={"name": name, "remove_background_noise": "true"},
                          files=files, timeout=300)
        if r.status_code != 200:
            sys.exit(f"[오류] 목소리 등록 실패 ({r.status_code}): {r.text[:500]}")
        cfg["voice_id"] = r.json()["voice_id"]
        cfg["model"] = "eleven_multilingual_v2"
    elif backend == "chatterbox":
        cfg["reference"] = _make_reference(kept[0])
    elif backend != "xtts":
        sys.exit(f"[오류] 모르는 방식: {backend}")
    with open(CONFIG, "w", encoding="utf-8") as f:
        json.dump(cfg, f, ensure_ascii=False, indent=2)
    print(f"목소리 등록 완료 ({backend}). 설정: {CONFIG}")


def _make_reference(src):
    """chatterbox 는 10초 남짓한 샘플 하나를 씀: 앞 무음을 빼고 15초만 잘라 저장."""
    from . import ff
    ref = os.path.join(VOICE_DIR, "reference.wav")
    ff.run(["ffmpeg", "-i", src, "-vn", "-ac", "1", "-ar", "24000",
            "-af", "silenceremove=start_periods=1:start_threshold=-45dB,loudnorm",
            "-t", "15", ref])
    print(f"  기준 목소리 샘플 → {ref}  (다른 부분을 쓰고 싶으면 이 파일을 바꿔 넣으세요)")
    return ref


def _device():
    import torch
    if torch.cuda.is_available():
        return "cuda"
    if getattr(torch.backends, "mps", None) and torch.backends.mps.is_available():
        return "mps"
    return "cpu"


class Speaker:
    def __init__(self):
        self.cfg = load_config()
        self._model = None

    def _cache_path(self, text):
        key = json.dumps([self.cfg["backend"], self.cfg.get("voice_id"), self.cfg.get("model"),
                          self.cfg.get("samples"), self.cfg.get("reference"), text], ensure_ascii=False)
        os.makedirs(CACHE_DIR, exist_ok=True)
        ext = ".mp3" if self.cfg["backend"] == "elevenlabs" else ".wav"
        return os.path.join(CACHE_DIR, hashlib.sha1(key.encode()).hexdigest() + ext)

    def say(self, text, prev_text="", next_text=""):
        """text 를 내 목소리로 → 오디오 파일 경로. 같은 문장은 다시 만들지 않음(크레딧 절약)."""
        out = self._cache_path(text)
        if os.path.exists(out):
            return out
        root, ext = os.path.splitext(out)
        tmp = root + ".part" + ext
        backend = self.cfg["backend"]
        if backend == "elevenlabs":
            self._eleven(text, prev_text, next_text, tmp)
        elif backend == "chatterbox":
            self._chatterbox(text, tmp)
        else:
            self._local(text, tmp)
        os.replace(tmp, out)
        return out

    def _eleven(self, text, prev_text, next_text, out):
        import requests
        body = {"text": text, "model_id": self.cfg.get("model", "eleven_multilingual_v2"),
                "voice_settings": {"stability": 0.5, "similarity_boost": 0.85,
                                   "style": 0.0, "use_speaker_boost": True}}
        if prev_text:
            body["previous_text"] = prev_text
        if next_text:
            body["next_text"] = next_text
        r = requests.post(f"{API}/text-to-speech/{self.cfg['voice_id']}",
                          params={"output_format": "mp3_44100_128"},
                          headers={"xi-api-key": _api_key()}, json=body, timeout=180)
        if r.status_code != 200:
            sys.exit(f"[오류] 음성 생성 실패 ({r.status_code}): {r.text[:500]}")
        with open(out, "wb") as f:
            f.write(r.content)

    def _chatterbox(self, text, out):
        if self._model is None:
            try:
                from chatterbox.mtl_tts import ChatterboxMultilingualTTS
            except ImportError:
                sys.exit("[오류] 무료 목소리(chatterbox)는 추가 설치가 필요합니다:  pip install chatterbox-tts")
            dev = _device()
            print(f"  Chatterbox 모델 불러오는 중 ({dev}) — 처음 한 번은 다운로드로 오래 걸립니다")
            self._model = ChatterboxMultilingualTTS.from_pretrained(device=dev)
        ref = self.cfg.get("reference") or self.cfg["samples"][0]
        wav = self._model.generate(text, language_id="ko", audio_prompt_path=ref)
        from . import ff
        ff.save_wav(out, wav.squeeze().detach().cpu().numpy(), sr=self._model.sr)

    def _local(self, text, out):
        if self._model is None:
            try:
                import torch
                from TTS.api import TTS
            except ImportError:
                sys.exit("[오류] 무료 방식(xtts)은 추가 설치가 필요합니다:  pip install \"coqui-tts[ko]\"")
            os.environ.setdefault("COQUI_TOS_AGREED", "1")
            dev = "cuda" if torch.cuda.is_available() else "cpu"
            print(f"  XTTS 모델 불러오는 중 ({dev}) — 처음 한 번은 다운로드(약 2GB)")
            self._model = TTS("tts_models/multilingual/multi-dataset/xtts_v2").to(dev)
        self._model.tts_to_file(text=text, speaker_wav=self.cfg["samples"],
                               language="ko", file_path=out)
