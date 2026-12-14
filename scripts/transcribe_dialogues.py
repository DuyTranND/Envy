"""Finds out when each word of the COERLL episodes is spoken.

    .tools/py/Scripts/python scripts/transcribe_dialogues.py

Runs a speech recogniser on this computer. Its text is used only for timing;
the lines shown in the app are the published transcripts. Needs faster-whisper
and av in .tools/py, and the episodes in .tools/audio/coerll.
"""
import json
from pathlib import Path

from faster_whisper import WhisperModel

from pcm import load

AUDIO = Path(__file__).resolve().parent.parent / ".tools" / "audio"


def recognise(pcm, offset=0.0, vad=True):
    segments, _ = model.transcribe(
        pcm, language="zh", word_timestamps=True, vad_filter=vad, beam_size=5,
        condition_on_previous_text=False, initial_prompt="以下是普通话的对话。你好吗？我很好。",
    )
    return [[round(w.start + offset, 2), round(w.end + offset, 2), w.word] for s in segments for w in s.words]


if __name__ == "__main__":
    (AUDIO / "asr").mkdir(exist_ok=True)
    model = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(AUDIO.parent / "models"))
    for f in sorted((AUDIO / "coerll").glob("*.mp3")):
        out = AUDIO / "asr" / f"{f.stem}.json"
        if out.exists():
            continue
        pcm = load(str(f))
        words = recognise(pcm)
        # The recogniser sometimes skips a whole exchange; ask again about long gaps.
        edges = [0] + [t for w in words for t in w[:2]] + [len(pcm) / 16000]
        for start, end in zip(edges[::2], edges[1::2]):
            if end - start > 5:
                words += recognise(pcm[int(start * 16000):int(end * 16000)], start, False)
        words.sort()
        out.write_text(json.dumps({"dur": len(pcm) / 16000, "words": words}, ensure_ascii=False), encoding="utf-8")
        print(f.name, len(words), "words", flush=True)
