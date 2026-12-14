"""Builds the dialogues used for speaking practice.

    .tools/py/Scripts/python scripts/build_dialogues.py

Text and translations are the transcripts published with the COERLL "Chinese
Dialogues" podcast by Wen-Hua Teng (CC BY). This script splits the episodes into
lines and finds where each line starts and ends. The Chinese is not rewritten.
Vietnamese, and corrections to the English, come from dialogue_translations.txt.
"""
import difflib
import gzip
import json
import re
import shutil
import sys
from pathlib import Path

import numpy as np
import pymupdf

import build_content as b
from pcm import load

AUDIO = b.ROOT / ".tools" / "audio"
RATE = 16000
HOP = 160  # 10 ms

LABEL = re.compile(r"^([A-Za-z一-鿿][A-Za-z一-鿿.'’ ]{0,16}?)\s*(?:\([^)]*\))?\s*[:：]\s*(.*)$")
# Traditional characters left in the simplified transcripts.
SIMPLE = str.maketrans("沒別來説氣為見勝因這", "没别来说气为见胜因这")
# Typing slips, corrected from the traditional version printed beside them.
SLIPS = {"他们的车也都是国车": "他们的车也都是美国车", "您可以不可给我们": "您可不可以给我们"}

# Dictionary words used in these dialogues beyond the course lists. Splitting by
# the whole dictionary joins neighbours by accident (吃法|国, 说中|文).
EXTRA = set("""爸妈 贵姓 小姐 小孩 大哥 二哥 男孩 女孩 美国 律师 日本 外国人 美国人 纽约 北京 胜利 英国人 大姐 英文 德州
星期一 星期四 星期五 星期六 英国 法国 国外 女孩子 可乐 聊天 鸡尾酒 什么时候 有空 问题 要是 客气 写字 法文 日文 语法 生词 小考 预习 功课 平常 第二
客厅 录音 时候 冰淇淋 多大 好玩 好喝 汉字 杯 瓶 老人 意思 洗手间""".split())


def section(text, start, end):
    i = text.index(start)
    return text[text.index("\n", i):text.index(end, i + 1) if end else len(text)]


def parse(text):
    """{number: (scene, [(speaker, line), ...])}"""
    out = {}
    for part in re.split(r"Dialogues?\s*#", text)[1:]:
        number, _, body = part.partition("\n")
        # Two speakers printed on one line.
        body = re.sub(r"[ \t]{2,}((?:Husband|Wife):)", r"\n\1", body)
        scene, lines, aside = [], [], False
        for raw in body.splitlines():
            raw = raw.strip()
            if not raw:
                continue
            m = LABEL.match(raw)
            if m and not aside:
                lines.append([m[1].strip(), m[2]])
            elif not lines:
                scene.append(raw)
                aside = raw.count("(") > raw.count(")")
            elif raw.startswith("(") or aside:
                aside = raw.count("(") > raw.count(")") or (aside and ")" not in raw)
            else:
                join = "" if b.HAN.search(raw) else " "
                lines[-1][1] += join + raw
        out[int(number.strip())] = (" ".join(scene).strip("() "), lines)
    return out


def same_people(said):
    """Speakers are named in full once and by a letter afterwards (Male, then M)."""
    names = list(dict.fromkeys(who for who, _ in said))
    full = {n[0]: n for n in reversed(names) if len(n) > 1 and n.isascii() and " " not in n}
    alias = {n: full.get(n, n) for n in names}
    alias["小王的妈妈"] = "王太太"
    return [(alias[who], line) for who, line in said]


def variants(line):
    """The transcripts print optional words in brackets. Every way to read them."""
    line = line.translate(SIMPLE).replace("（", "(").replace("）", ")")
    for wrong, right in SLIPS.items():
        line = line.replace(wrong, right)
    parts = re.split(r"(\([^)]*\))", line)
    options = [""]
    for p in parts:
        if not p.startswith("("):
            options = [o + p for o in options]
            continue
        inner = p[1:-1].strip()
        if re.match(r"or\b|=|,|，", inner) or not b.HAN.search(inner):
            alt = re.sub(r"^or\s*", "", inner)
            # "(or 菜)" replaces the word before it; leave the printed word.
            options = [o for o in options] if alt else options
        else:
            options = [x for o in options for x in (o + inner, o)]
    return [re.sub(r"\s*([，。？！、；])\s*", r"\1", re.sub(r"(?<=[一-鿿，。？！])\s+|\s+(?=[一-鿿])", "", o)).strip() for o in options]


def traditional_map():
    out = {}
    with gzip.open(b.CACHE / "cedict.gz", "rt", encoding="utf-8") as f:
        for l in f:
            if l[0] != "#":
                t, s, *_ = l.split(" ")
                if len(t) == len(s) == 1 and t != s:
                    out.setdefault(ord(t), s)
    return out


def heard(path, simple):
    """[(character, start, end)] as recognised."""
    out = []
    for start, end, word in json.loads(path.read_text(encoding="utf-8"))["words"]:
        han = b.HAN.findall(word.translate(simple))
        for i, c in enumerate(han):
            step = (end - start) / len(han)
            out.append((c, start + i * step, start + (i + 1) * step))
    return out


def align(lines, chars):
    """For each line, the recognised characters that belong to it."""
    ref = [(c, i) for i, l in enumerate(lines) for c in b.HAN.findall(l)]
    sm = difflib.SequenceMatcher(None, [c for c, _ in ref], [c for c, *_ in chars], autojunk=False)
    got = [[] for _ in lines]
    pos = {}
    for k, (_, i) in enumerate(ref):
        pos.setdefault(i, k)
    for x, y, n in sm.get_matching_blocks():
        for k in range(n):
            i = ref[x + k][1]
            got[i].append((x + k - pos[i], chars[y + k]))
    return got


def quiet_run(level, low, lo, hi):
    """Longest quiet stretch between two times, in seconds."""
    a, z = max(0, int(lo * 100)), min(len(level), int(hi * 100))
    best, start = (0, 0), None
    for i in range(a, z + 1):
        if i < z and level[i] < low:
            start = i if start is None else start
        elif start is not None:
            best = max(best, (i - start, start))
            start = None
    return (best[1] / 100, (best[1] + best[0]) / 100) if best[0] else None


def cut(spans, groups, level, low):
    """Moves the recogniser's rough times to the pauses around each line."""
    out = []
    for i, (s, e) in enumerate(spans):
        first, last = i == 0 or groups[i] != groups[i - 1], i + 1 == len(spans) or groups[i] != groups[i + 1]
        before = quiet_run(level, low, s - (1.0 if first else max(0.3, s - spans[i - 1][1] + 0.3)), s + 0.35)
        after = quiet_run(level, low, e - 0.35, e + (1.2 if last else max(0.3, spans[i + 1][0] - e + 0.3)))
        start = max(before[0], before[1] - 0.12) if before else s
        end = min(after[1], after[0] + 0.2) if after else e
        out.append((round(start, 2), round(end, 2)))
    return out


# Syllables per second, pauses left out, of people reading Mandarin aloud
# (Pellegrino, Coupe & Marsico 2011). The episodes are spoken slower for beginners.
NATIVE = 5.2
# The recogniser mixed these up with the announcer: episode, line -> seconds.
BY_HAND = {("01", 0): (4.9, 5.7), ("01", 1): (6.1, 6.85), ("01", 2): (11.5, 12.66)}


def loud_parts(level, low, at):
    """Stretches of speech inside a line, joined across pauses under 0.2 s."""
    on = [i for i in range(int(at[0] * 100), min(len(level), int(at[1] * 100))) if level[i] >= low]
    parts = []
    for i in on:
        if parts and i - parts[-1][1] < 20:
            parts[-1][1] = i
        else:
            parts.append([i, i])
    return [(a / 100, (z + 1) / 100) for a, z in parts]


def native_rate(lines, level, low):
    """How much faster to play a dialogue so that it runs at a native pace."""
    count = sum(len(b.HAN.findall(zh)) for zh, _ in lines)
    spoken = sum(z - a for _, at in lines for a, z in loud_parts(level, low, at))
    return round(min(1.7, max(1.0, NATIVE / (count / spoken))), 2)


def tokenise(text, by_hanzi, cedict, lexicon):
    """Words with their pinyin. Course words first, the dictionary for the rest."""
    out = []
    chunks = re.findall(r"[一-鿿]+|[^一-鿿]+", text)
    tokens = []
    for c in chunks:
        tokens += b.segment(c, lexicon) if b.HAN.match(c) else re.findall(r"[A-Za-z]+(?: [A-Za-z]+)*|\d+|\S", c)
    for i, t in enumerate(tokens):
        if not b.HAN.match(t):
            out.append([t])
            continue
        if t in by_hanzi:
            want = b.grammar_reading(tokens, i, by_hanzi)
            w = next((w for w in by_hanzi[t] if want == w["syl"][0]), by_hanzi[t][0])
            out.append([t, " ".join(w["syl"]), w["id"]])
        else:
            if t == "空":
                out.append([t, "kong4"])  # free time, the only sense used here
                continue
            found = sorted(cedict.get(t, []), key=lambda e: e[0][0][0].isupper())
            out.append([t, " ".join(found[0][0]) if found else " ".join(cedict[c][0][0][0] for c in t)])
    return out


def translate(dialogues):
    """Adds the Vietnamese and the corrected English, line by line."""
    blocks = {}
    for row in (b.ROOT / "scripts" / "dialogue_translations.txt").read_text(encoding="utf-8").splitlines():
        if not row.strip() or row.startswith("# "):
            continue
        left, _, right = (p.strip() for p in row.partition(" | "))
        if re.fullmatch(r"#\d+", left):
            lines = blocks[f"d:{left[1:]}"] = []
            if right:
                blocks[f"d:{left[1:]}", "scene"] = right
        else:
            lines.append((left, right))
    for d in dialogues:
        ours = blocks[d["id"]]
        if len(ours) != len(d["lines"]) or bool(d["scene"]) != ((d["id"], "scene") in blocks):
            sys.exit(f"{d['id']}: {len(d['lines'])} lines, {len(ours)} translated; scene {d['scene']!r}")
        if d["scene"]:
            d["sceneVi"] = blocks[d["id"], "scene"]
        for line, (vi, en) in zip(d["lines"], ours):
            line["vi"] = vi
            line["en"] = en or line["en"]


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    simple = traditional_map()
    cedict = b.load_cedict()
    by_hanzi = {}
    for n in range(1, len(b.LEVELS) + 1):
        for w in json.loads((b.OUT / f"hsk{n}.json").read_text(encoding="utf-8"))["words"]:
            by_hanzi.setdefault(w["hanzi"], []).append(w)
    lexicon = EXTRA | set(b.SPLIT) | set(by_hanzi)
    folder = b.OUT / "audio" / "dialogues"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)

    result, odd = [], []
    for pdf in sorted((AUDIO / "coerll").glob("*.pdf")):
        ep = pdf.stem[-2:]
        mp3 = pdf.with_suffix(".mp3")
        text = "\n".join(p.get_text() for p in pymupdf.open(pdf))
        zh = {n: (scene, same_people(said)) for n, (scene, said) in parse(section(text, "(Simplified", "Chinese Podcast Episode")).items()}
        en = parse(section(text, "(English", None))
        chars = heard(AUDIO / "asr" / f"{mp3.stem}.json", simple)
        recogniser = "".join(c for c, *_ in chars)

        lines, groups = [], []
        for number, (_, said) in zh.items():
            for who, line in said:
                options = variants(line)
                # Keep the optional words that are actually spoken.
                score = lambda o: (sum(m.size for m in difflib.SequenceMatcher(None, "".join(b.HAN.findall(o)), recogniser, autojunk=False).get_matching_blocks() if m.size > 1) / max(1, len(b.HAN.findall(o))), len(o))
                lines.append((who, max(options, key=score)))
                groups.append(number)
        got = align([l for _, l in lines], chars)

        pcm = load(str(mp3), RATE)
        frames = pcm[: len(pcm) // HOP * HOP].reshape(-1, HOP)
        level = np.convolve(np.sqrt((frames**2).mean(1)), np.ones(3) / 3, "same")
        low = np.percentile(level, 95) * 0.06

        spans = []
        for i, ((_, l), g) in enumerate(zip(lines, got)):
            n = len(b.HAN.findall(l))
            if not g:
                odd.append(f"{ep} #{groups[i]} not heard: {l}")
                spans.append((spans[-1][1], spans[-1][1] + 0.3 * max(n, 1)) if spans else (0, 1))
                continue
            # Characters missed at either end still take time.
            spans.append((g[0][1][1] - 0.22 * g[0][0], g[-1][1][2] + 0.22 * (n - 1 - g[-1][0])))
            if len(g) < 0.6 * n:
                odd.append(f"{ep} #{groups[i]} heard {len(g)}/{n}: {l}")
        times = cut(spans, groups, level, low)
        for i, at in enumerate(times):
            parts = loud_parts(level, low, at)
            # An announcer says "Dialogue 2" and waits before the first line.
            if (i == 0 or groups[i] != groups[i - 1]) and len(parts) > 1 and parts[1][0] - parts[0][1] >= 0.9:
                times[i] = (round(parts[1][0] - 0.12, 2), at[1])
            elif any(y[0] - x[1] >= 1 for x, y in zip(parts, parts[1:])):
                odd.append(f"{ep} #{groups[i]} long pause inside: {lines[i][1]} {parts}")
            times[i] = BY_HAND.get((ep, i), times[i])

        for number, (_, said) in zh.items():
            idx = [i for i, g in enumerate(groups) if g == number]
            scene, english = en[number]
            if len(english) != len(idx):
                odd.append(f"{ep} #{number}: {len(idx)} Chinese lines, {len(english)} English lines")
            result.append({
                "id": f"d:{number}", "audio": f"ep{ep}", "scene": scene,
                "rate": native_rate([(lines[i][1], times[i]) for i in idx], level, low),
                "lines": [{
                    "who": lines[i][0], "zh": lines[i][1],
                    "words": tokenise(lines[i][1], by_hanzi, cedict, lexicon),
                    "en": re.sub(r"\s+", " ", english[k][1]).strip() if k < len(english) else "",
                    "at": times[i],
                } for k, i in enumerate(idx)],
            })
        shutil.copyfile(mp3, folder / f"ep{ep}.mp3")
    translate(result)
    b.dump("dialogues.json", result)
    total = [l for d in result for l in d["lines"]]
    print(len(result), "dialogues,", len(total), "lines")
    for l in total:
        n = len(b.HAN.findall(l["zh"])) + 2 * len(re.findall(r"[A-Za-z]+", l["zh"]))
        per = (l["at"][1] - l["at"][0]) / max(n, 1)
        if not 0.1 < per < 0.75:
            odd.append(f"{l['at']} {per:.2f} s per character: {l['zh']}")
    print("\n".join(odd))


if __name__ == "__main__":
    main()
