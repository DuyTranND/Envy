"""Builds HSK 4-6, and Vietnamese meanings for HSK 1-3, for the owner's own study
from the Anki decks they already have.

    python scripts/build_personal.py "E:/X_Others/Data/Hanzi"

The decks state no licence, so everything goes to personal/content, which git
ignores and which a production build never contains. The decks are only read.
Meanings and examples are copied as they are in the decks, without their markup,
except the words in meaning_fixes.txt, whose meanings were checked by hand.
Words the decks lack fall back to the dictionary, and examples are topped up
with translated Tatoeba sentences. Needs the `zstandard` package and the
sources that build_content.py downloads.
"""
import collections
import html
import json
import re
import shutil
import sqlite3
import sys
import tempfile
import zipfile
from pathlib import Path

import zstandard

import build_content as bc

OUT = bc.ROOT / "personal" / "content"
NEW = ["四级", "五级", "六级"]
FIELDS = 19  # of the "Chinese::Vocab" note type
MAX_EXAMPLES = 3
DICTIONARY_EXAMPLE = re.compile(
    r"<TR id=mh_T_cv_id>.*?<FONT color=#FF0000>(.*?)</FONT>.*?<TR id=mh_n_T_cv_id>.*?<FONT COLOR=#7F7F7F>(.*?)</FONT>", re.S)


def text_of(markup):
    markup = re.sub(r"(?i);?\s*<br\s*/?>\s*(?=\S)", "; ", markup.strip())
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<rt>.*?</rt>|<!--.*?-->|<[^>]+>", "", markup)).replace("&nbsp", " ")).strip(" ;")


def unzstd(data):
    return zstandard.ZstdDecompressor().decompressobj().decompress(data)


def varint(data, i):
    n = shift = 0
    while True:
        b = data[i]
        i += 1
        n |= (b & 127) << shift
        shift += 7
        if b < 128:
            return n, i


def message(data):
    """(field, value) pairs of a protobuf message with only varints and strings."""
    i = 0
    while i < len(data):
        tag, i = varint(data, i)
        if tag & 7 == 0:
            value, i = varint(data, i)
        elif tag & 7 == 2:
            size, i = varint(data, i)
            value, i = data[i:i + size], i + size
        else:
            raise ValueError(f"unexpected wire type {tag & 7}")
        yield tag >> 3, value


class Deck:
    def __init__(self, path, level):
        self.level, self.zip = level, zipfile.ZipFile(path)
        names = self.zip.namelist()
        self.new = "collection.anki21b" in names
        raw = self.zip.read("collection.anki21b" if self.new else "collection.anki2")
        with tempfile.TemporaryDirectory() as tmp:
            file = Path(tmp) / "c.db"
            file.write_bytes(unzstd(raw) if self.new else raw)
            db = sqlite3.connect(file)
            self.notes = [(i, f.split("\x1f")) for i, f in db.execute("select id, flds from notes order by id")]
            db.close()
        media = self.zip.read("media")
        if self.new:
            entries = [dict(message(v)) for f, v in message(unzstd(media)) if f == 1]
            self.media = {e[1].decode("utf-8"): str(i) for i, e in enumerate(entries)}
        else:
            self.media = {v: k for k, v in json.loads(media).items()}

    def sound(self, name):
        data = self.zip.read(self.media[name])
        return unzstd(data) if self.new else data


def example(markup, hanzi):
    """The sentence with its punctuation as printed, cut at the word it is for."""
    def cut(m):
        return f"\x01{hanzi}\x01" if text_of(m[0]) == hanzi else m[0]
    marked = re.sub(r"(?:<span class=\"tone\d\"\s*>[^<]*</span>)+", cut, markup)
    marked = text_of(marked)
    # Markers must survive; spaces inside Chinese text are typing slips.
    marked = re.sub(r"(?<![A-Za-z])\s+|\s+(?![A-Za-z])", "", marked)
    parts = marked.split("\x01")
    if len(parts) == 1 and hanzi in marked:
        at = marked.index(hanzi)
        parts = [marked[:at], hanzi, marked[at + len(hanzi):]]
    return parts


def load_cards(folder):
    """hanzi -> notes of the vocabulary decks, the older deck's meanings, and the
    translated examples of the dictionary printed in that deck."""
    cards, older, translated = collections.defaultdict(list), {}, {}
    for path in sorted(folder.rglob("*.apkg")):
        m = re.search(r"HSK(\d)(?:-9)?\.apkg$", path.name)
        if m:
            deck = Deck(path, int(m[1]))
            for note, v in deck.notes:
                if len(v) != FIELDS:
                    continue
                cards[text_of(v[0]).replace(" ", "")].append({
                    "note": note, "deck": deck, "pinyin": text_of(v[3]), "vi": text_of(v[6]),
                    "sound": (re.findall(r"\[sound:([^\]]+)\]", v[4]) or [None])[0],
                    "examples": [(v[i], text_of(v[i + 1])) for i in (8, 10, 12) if text_of(v[i])],
                })
        elif path.name == "Vocab_HSK.apkg":
            for _, v in Deck(path, 0).notes:
                older.setdefault(text_of(v[0]), []).append((text_of(v[2]), text_of(v[1])))
                for zh, vi in DICTIONARY_EXAMPLE.findall(v[5]):
                    translated.setdefault(only_hanzi(text_of(zh)), text_of(vi))
    return cards, older, translated


def only_hanzi(text):
    return "".join(re.findall("[一-鿿]+", text))


def spell(cedict, hanzi, pinyin):
    """Syllables of a word the dictionary does not list, read off the syllabus
    pinyin with the readings each character is known to have."""
    def walk(i, rest):
        if i == len(hanzi):
            return [] if not rest else None
        for syl in sorted({bc.lower(e[0])[0].replace("ü", "u:") for e in cedict.get(hanzi[i], [])}, key=len, reverse=True):
            base = syl[:-1].replace("u:", "ü")
            if rest.startswith(base):
                tail = walk(i + 1, rest[len(base):])
                if tail is not None:
                    return [syl, *tail]
        if hanzi[i] == "儿" and rest.startswith("r"):
            tail = walk(i + 1, rest[1:])
            if tail is not None:
                return ["r5", *tail]
        return None
    if len(hanzi) == 1:
        # 血 xiě and 嗯 ǹg: readings the dictionary does not have.
        return [bc.letters(pinyin).replace("ü", "u:") + (bc.tones(pinyin) or "5")]
    found = walk(0, bc.letters(pinyin))
    return bc.syllabus_tones(found, pinyin) if found else []


def same_reading(word, pinyin, strict=True):
    """Not strict allows another tone, as in 好处 hǎochu and hǎochù. One character
    with another tone is a different word (数 shǔ, shù), unless the tone is light."""
    if "/" in pinyin:
        return any(same_reading(word, p, strict) for p in pinyin.split("/"))
    if bc.letters(pinyin).replace("ü", "u") != bc.plain(word["syl"]).replace("ü", "u"):
        return False
    ours, theirs = bc.marked_tones(word["syl"]), bc.tones(pinyin)
    return ours == theirs or not strict and (len(word["hanzi"]) > 1 or not theirs)


def notes_of(word, level, cards):
    """Every note with this reading, the word's own level first. The decks put
    each sense of a word at its own level, so one level alone may lack the main
    one (花 is "to spend" at one level and "flower" at another)."""
    found = cards.get(word["hanzi"], [])
    for strict in (True, False):
        same = [c for c in found if same_reading(word, c["pinyin"], strict)]
        if same:
            break
    else:
        # A word of several characters has one reading; one character may not.
        same = found if len(word["hanzi"]) > 1 else []
    if not same:
        return []
    return sorted(same, key=lambda c: abs(c["deck"].level - level))


def nearest(notes, level):
    """Only the notes of the closest level, whose examples fit the learner."""
    return [c for c in notes if abs(c["deck"].level - level) == abs(notes[0]["deck"].level - level)]


def without_er(word):
    """差点儿 is listed as 差点 in some places."""
    if word["hanzi"].endswith("儿") and word["syl"][-1:] == ["r5"]:
        return {**word, "hanzi": word["hanzi"][:-1], "syl": word["syl"][:-1]}
    return word


def meaning(cedict, word):
    """Dictionary senses that the filter for beginners left out."""
    short = without_er(word)
    for w in (word, short):
        same = [e for e in cedict.get(w["hanzi"], []) if bc.plain(e[0]) == bc.plain(w["syl"])] or cedict.get(w["hanzi"], [])
        out = [bc.clean(d).removeprefix("(bound form) ") for _, defs in same for d in defs if not re.match(r"CL:|surname|erhua|also pr", d)]
        if out:
            return list(dict.fromkeys(out))[:3]
    return []


def vietnamese(word, notes, older):
    """Checked meanings, else those of the matching notes, else the older deck's."""
    if bc.FIXES.get(word["id"], ([], []))[0]:
        return bc.FIXES[word["id"]][0]
    found, seen = [], set()
    for n in notes:
        senses = {x.strip() for x in re.split(r"[;,]", n["vi"].lower())} - {""}
        # Skip a note that only repeats senses already listed.
        if senses - seen:
            found.append(n["vi"])
            seen |= senses
    return found or [vi for py, vi in older.get(word["hanzi"], []) if vi and same_reading(word, py, False)][:1]


def readings(tokens, focus, word, by_hanzi):
    """Token index -> word id where the first reading may be wrong. An empty id
    means the reading is not certain, and the app then shows no pinyin."""
    out = {}
    for i, t in enumerate(tokens):
        options = by_hanzi.get(t, [])
        if i == focus:
            if options and options[0]["id"] != word["id"]:
                out[str(i)] = word["id"]
        elif len(options) > 1:
            want = bc.grammar_reading(tokens, i, by_hanzi)
            hit = next((w for w in options if want and w["syl"][0] == want), None)
            if not hit:
                out[str(i)] = ""
            elif hit is not options[0]:
                out[str(i)] = hit["id"]
    return out


def load_personal_translations(folder=None):
    """Load private overlays once; reject duplicate ids before rebuilding data."""
    folder = folder if folder is not None else bc.ROOT / "personal" / "translations"
    result, files = {}, {}

    def unique(pairs):
        out = {}
        for key, value in pairs:
            if key in out:
                raise ValueError(f"Duplicate JSON key: {key}")
            out[key] = value
        return out

    for path in sorted(folder.glob("*.json")):
        data = json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique)
        if not isinstance(data, dict):
            raise ValueError(f"Expected an object in {path}")
        for sid, item in data.items():
            if sid in result:
                raise ValueError(f"Duplicate sentence {sid} in {files[sid]} and {path}")
            if not isinstance(item, dict) or set(item) - {"zh", "vi", "en"}:
                raise ValueError(f"Invalid translation {sid} in {path}")
            if not isinstance(item.get("zh"), str) or not item["zh"]:
                raise ValueError(f"Missing Chinese guard {sid} in {path}")
            if not any(lang in item for lang in ("vi", "en")):
                raise ValueError(f"No translation {sid} in {path}")
            for lang in ("vi", "en"):
                if lang in item and (not isinstance(item[lang], str) or not item[lang].strip()):
                    raise ValueError(f"Empty {lang} for {sid} in {path}")
            result[sid], files[sid] = item, path
    return result


def apply_personal_translations(sentences, translations):
    """Guard Chinese, preserve existing Vietnamese, allow English corrections."""
    applied = 0
    for sid, s in sentences.items():
        item = translations.get(sid)
        if item is None:
            continue
        if item["zh"] != s["zh"]:
            print(f"Skipping stale personal translation: {sid}", file=sys.stderr)
            continue
        if not s.get("vi") and "vi" in item:
            s["vi"] = item["vi"]
        if "en" in item:
            s["en"] = item["en"]
        applied += 1
    return applied


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    folder = Path(sys.argv[1])
    translations = load_personal_translations()
    cedict = bc.load_cedict()
    known, words, packs = collections.defaultdict(list), [], []
    first = []
    for number, level in enumerate(bc.LEVELS, 1):
        new = bc.load_words(cedict, level, known)
        words += new
        first += [(number, w) for w in new]
    shared = {w["id"] for i in (1, 2, 3) for w in json.loads((bc.OUT / f"hsk{i}.json").read_text(encoding="utf-8"))["words"]}
    if shared != {w["id"] for w in words}:
        raise SystemExit("HSK 1-3 in public/content is out of date; run build_content.py first.")
    done_chars = {c for w in words for c in w["hanzi"]}
    cards, older, translated = load_cards(folder)

    shutil.rmtree(OUT, ignore_errors=True)
    sounds = OUT / "audio"
    sounds.mkdir(parents=True)
    count = collections.Counter()
    report = collections.defaultdict(list)

    meanings = {w["id"]: vietnamese(w, notes_of(w, n, cards) or notes_of(without_er(w), n, cards), older) for n, w in first}
    print("HSK 1-3 without Vietnamese:", " ".join(w["hanzi"] + "".join(w["syl"]) for _, w in first if not meanings[w["id"]]))
    early = {k: v for k, v in meanings.items() if v}

    for number, name in enumerate(NEW, 4):
        new = bc.load_words(cedict, name, known)
        printed = {int(r["No."]): r["Pinyin"].strip().replace("’", "'").split("/")[0] for r in bc.rows("vocabulary.csv")}
        for w in new:
            if len(w["syl"]) != len(w["hanzi"]):
                was, w["syl"] = w["syl"], spell(cedict, w["hanzi"], printed[w["syllabus"]])
                report[f"{number} spelled"].append(f"{w['hanzi']}={printed[w['syllabus']]}:{was}->{w['syl']}")
        open_sentences = bc.load_sentences(words + new, cedict)
        bc.order_words(new, open_sentences)
        # Unlike levels 1-3, nobody has read these through, so only sentences by
        # a native speaker or rated well by other members are used.
        published = bc.attach(new, words, [s for s in open_sentences if s["trust"] > 0])
        words += new
        by_hanzi = collections.defaultdict(list)
        for w in words:
            by_hanzi[w["hanzi"]].append(w)
        by_hanzi = dict(by_hanzi)
        lexicon = set(cedict) | set(by_hanzi)
        sentences = {}
        for w in new:
            every = notes_of(w, number, cards) or notes_of(without_er(w), number, cards)
            notes = nearest(every, number)
            if not w["en"]:
                w["en"] = meaning(cedict, w)
            meanings = vietnamese(w, every, older)
            if meanings:
                w["vi"] = meanings
                count[f"{number} vi"] += 1
            else:
                report[f"{number} no Vietnamese"].append(w["hanzi"])

            own = []
            for n in notes:
                for i, (markup, vi) in enumerate(n["examples"]):
                    parts = example(markup, w["hanzi"])
                    zh = "".join(parts)
                    if zh == w["hanzi"] or any(zh == s["zh"] for s in own):
                        continue
                    tokens, focus = [], None
                    for j, p in enumerate(parts):
                        if j % 2:
                            focus = len(tokens) if focus is None else focus
                            tokens.append(p)
                        else:
                            # Numbers and Latin words stay whole.
                            for run in re.findall(r"[A-Za-z0-9.:×%]+|[^A-Za-z0-9.:×%]+", p):
                                tokens += bc.segment(run, lexicon) if not re.match(r"[A-Za-z0-9]", run) else [run]
                    s = {"id": f"a{n['note']}-{i}", "zh": zh, "tokens": tokens}
                    read = readings(tokens, focus, w, by_hanzi)
                    if read:
                        s["read"] = read
                    if vi:
                        s["vi"] = vi
                    own.append(s)
            # Whole sentences before phrases.
            own.sort(key=lambda s: not re.search(r"[。！？]", s["zh"]))
            free = [i for i in w["sentences"] if all(published[i]["zh"] != s["zh"] for s in own)]
            # Room for one translated sentence when there is one.
            own = own[:MAX_EXAMPLES - bool(free)]
            free = free[:MAX_EXAMPLES - len(own)]
            w["sentences"] = [s["id"] for s in own] + free
            sentences.update({s["id"]: s for s in own})
            sentences.update({i: published[i] for i in free})
            for s in (sentences[i] for i in w["sentences"]):
                if "vi" not in s and only_hanzi(s["zh"]) in translated:
                    s["vi"] = translated[only_hanzi(s["zh"])]
            count[f"{number} deck example"] += bool(own)
            count[f"{number} translated example"] += bool(free) or any("vi" in s for s in own)
            if not w["sentences"]:
                report[f"{number} no example"].append(w["hanzi"])

            file = "-".join(f"{ord(c):x}" for c in w["hanzi"]) + (f"_{''.join(w['syl']).replace('u:', 'v')}" if w["id"].count(":") else "")
            person = bc.recording(w, cedict)
            voiced = next((n for n in notes if n["sound"] in n["deck"].media), None)
            if person and person.exists():
                shutil.copyfile(person, sounds / f"{file}.mp3")
                w["audio"] = f"/personal/content/audio/{file}.mp3"
                count[f"{number} person"] += 1
            elif voiced:
                (sounds / f"{file}.mp3").write_bytes(voiced["deck"].sound(voiced["sound"]))
                w["audio"] = f"/personal/content/audio/{file}.mp3"
                count[f"{number} machine"] += 1
            else:
                report[f"{number} no sound"].append(w["hanzi"])
            for what in ("en", "syl"):
                if not w[what]:
                    report[f"{number} no {what}"].append(w["hanzi"])
            if len(w["syl"]) != len(w["hanzi"]):
                report[f"{number} syllables"].append(w["hanzi"])
        bc.translate(sentences)
        apply_personal_translations(sentences, translations)
        count[f"{number} Vietnamese sentences"] = sum("vi" in s for s in sentences.values())
        packs.append({"words": new, "sentences": sentences, "writing": []})
        print(name, "words", len(new), {k[2:]: v for k, v in count.items() if k[0] == str(number)})

    for k, v in report.items():
        print(f"## {k} ({len(v)}):", " ".join(v))

    text = "".join(w["hanzi"] for p in packs for w in p["words"])
    earlier = {r["Character"] for r in bc.rows("handwriting.csv") if r["Level"] in bc.LEVELS and r["Character"] in done_chars}
    written = [r["Character"] for r in bc.rows("handwriting.csv") if r["Level"] in bc.LEVELS + NEW]
    for c in sorted({c for c in written if c in text} - earlier, key=text.find):
        at = next(i for i, p in enumerate(packs) if any(c in w["hanzi"] for w in p["words"]))
        word = next(w["id"] for w in packs[at]["words"] if c in w["hanzi"])
        packs[at]["writing"].append({"id": f"h:{c}", "char": c, "word": word})

    bc.OUT = OUT
    for i, p in enumerate(packs, 4):
        print("writing", i, len(p["writing"]))
        bc.dump(f"hsk{i}.json", {"id": f"hsk{i}", "level": i, **p})
    bc.dump("vi.json", early)
    strokes = {}
    for c in sorted(set(text) - done_chars):
        file = bc.STROKES / f"{c}.json"
        if file.exists():
            strokes[c] = json.loads(file.read_text(encoding="utf-8"))
        else:
            print("no strokes for", c)
    bc.dump("strokes.json", strokes)
    print(f"audio {sum(f.stat().st_size for f in sounds.iterdir()) / 1e6:.0f} MB")


if __name__ == "__main__":
    main()
