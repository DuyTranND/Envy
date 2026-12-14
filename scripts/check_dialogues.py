"""Plays every cut line back to a speech recogniser and lists the ones whose
text does not come back, which is how a wrong cut shows up.

    .tools/py/Scripts/python scripts/check_dialogues.py
    .tools/py/Scripts/python scripts/check_dialogues.py --fast    (every fourth dialogue, at the speed the app plays)
"""
import difflib
import json
import re
import sys

import av
import numpy as np
from faster_whisper import WhisperModel

import build_content as b
import build_dialogues as d
from pcm import load

def faster(pcm, rate):
    """Same pitch, higher speed, as the browser plays it."""
    g = av.filter.Graph()
    src = g.add("abuffer", "sample_rate=16000:sample_fmt=flt:channel_layout=mono")
    tempo, sink = g.add("atempo", str(rate)), g.add("abuffersink")
    src.link_to(tempo)
    tempo.link_to(sink)
    g.configure()
    frame = av.AudioFrame.from_ndarray(pcm.reshape(1, -1).copy(), format="flt", layout="mono")
    frame.sample_rate = 16000
    src.push(frame)
    src.push(None)
    out = []
    while True:
        try:
            out.append(sink.pull().to_ndarray().reshape(-1))
        except (av.error.EOFError, av.error.BlockingIOError):
            return np.concatenate(out)


if __name__ == "__main__":
    fast = "--fast" in sys.argv
    sys.stdout.reconfigure(encoding="utf-8")
    simple, cedict = d.traditional_map(), b.load_cedict()
    digits = dict(zip("0123456789", "零一二三四五六七八九"))

    def sound(text):
        text = "".join(digits.get(c, c) for c in text.translate(simple))
        # By sound without tones: homophones are not cutting errors.
        return [b.plain(cedict[c][0][0]) if c in cedict else c for c in b.HAN.findall(text)]

    model = WhisperModel("small", device="cpu", compute_type="int8", download_root=str(d.AUDIO.parent / "models"), local_files_only=True)
    cache, bad, total = {}, 0, 0
    talks = json.loads((b.OUT / "dialogues.json").read_text(encoding="utf-8"))
    for talk in talks[1::4] if fast else talks:
        if talk["audio"] not in cache:
            cache = {talk["audio"]: load(str(b.OUT / "audio" / "dialogues" / f"{talk['audio']}.mp3"))}
        pcm = cache[talk["audio"]]
        for line in talk["lines"]:
            start, end = line["at"]
            clip = pcm[int(start * 16000):int(end * 16000)]
            segments, _ = model.transcribe(faster(clip, talk["rate"]) if fast else clip, language="zh", beam_size=5, condition_on_previous_text=False, initial_prompt="以下是普通话的句子。")
            got = "".join(s.text for s in segments)
            want, have = sound(line["zh"]), sound(got)
            m = difflib.SequenceMatcher(None, want, have, autojunk=False)
            same = sum(x.size for x in m.get_matching_blocks())
            total += 1
            extra = len(have) - same
            if same < 0.75 * len(want) or extra > max(1, 0.25 * len(want)):
                bad += 1
                print(talk["id"], talk["audio"], line["at"], line["zh"], "| heard:", got.strip(), flush=True)
    print(f"{total - bad} of {total} lines came back")
