"""음성 인식 (faster-whisper) → 단어별 타이밍."""
import sys


def transcribe(audio_path, model="medium", lang="ko"):
    try:
        from faster_whisper import WhisperModel
    except ImportError:
        sys.exit("[오류] faster-whisper 가 없습니다:  pip install -r requirements.txt")
    try:
        import torch  # noqa: F401  (있으면 GPU 확인용)
        device = "cuda" if torch.cuda.is_available() else "cpu"
    except ImportError:
        device = "cpu"
    compute = "float16" if device == "cuda" else "int8"
    print(f"  음성 인식 모델 '{model}' 불러오는 중 ({device}) — 처음 한 번은 다운로드로 오래 걸립니다")
    wm = WhisperModel(model, device=device, compute_type=compute)
    segments, _ = wm.transcribe(audio_path, language=lang, word_timestamps=True,
                                vad_filter=True, beam_size=5)
    words = []
    for seg in segments:
        for w in seg.words or []:
            words.append({"start": w.start, "end": w.end, "text": w.word})
        print(f"    {seg.start:6.1f}s  {seg.text.strip()}")
    return words
