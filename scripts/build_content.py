"""Builds the HSK content pack from openly published sources.

    python scripts/build_content.py            # uses the download cache
    python scripts/build_content.py --refresh  # downloads the sources again

Nothing here writes lesson text. Words come from the HSK syllabus, meanings from
CC-CEDICT, sentences and their translations from Tatoeba, strokes from
hanzi-writer-data, word recordings from audio-cmn. Every item keeps the id of
the record it came from. Standard library only.

The recordings are a git checkout that is made once:
    git clone --depth 1 --filter=blob:none --sparse https://github.com/hugolpz/audio-cmn.git .tools/audio/audio-cmn
    git -C .tools/audio/audio-cmn sparse-checkout set 64k
"""
import bz2
import collections
import csv
import gzip
import itertools
import json
import re
import shutil
import sys
import tarfile
import unicodedata
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CACHE = ROOT / ".tools" / "sources"
OUT = ROOT / "public" / "content"
STROKES = ROOT / "node_modules" / "hanzi-writer-data"
RECORDINGS = ROOT / ".tools" / "audio" / "audio-cmn" / "64k"

LEVELS = ["一级", "二级", "三级"]

HSK = "https://github.com/ofou/hsk/releases/latest/download/"
EXPORTS = "https://downloads.tatoeba.org/exports/"
TATOEBA = EXPORTS + "per_language/"
SOURCES = {
    "vocabulary.csv": HSK + "vocabulary.csv",
    "handwriting.csv": HSK + "handwriting.csv",
    "cedict.gz": "https://www.mdbg.net/chinese/export/cedict/cedict_1_0_ts_utf-8_mdbg.txt.gz",
    "cmn.bz2": TATOEBA + "cmn/cmn_sentences_detailed.tsv.bz2",
    "cmn_transcriptions.bz2": TATOEBA + "cmn/cmn_transcriptions.tsv.bz2",
    "cmn-eng.bz2": TATOEBA + "cmn/cmn-eng_links.tsv.bz2",
    "eng.bz2": TATOEBA + "eng/eng_sentences_detailed.tsv.bz2",
    "user_languages.tar.bz2": EXPORTS + "user_languages.tar.bz2",
    "users_sentences.csv": EXPORTS + "users_sentences.csv",
}

MAX_SENTENCES = 3
HAN = re.compile(r"[一-鿿]")
PUNCT = "，。！？、：；“”‘’…—,.!?:;\"' "

POS = {
    "名": "noun", "动": "verb", "形": "adjective", "副": "adverb", "代": "pronoun",
    "数": "number", "量": "measure word", "介": "preposition", "连": "conjunction",
    "助": "particle", "叹": "interjection", "前缀": "prefix", "后缀": "suffix",
    "数量": "quantity",
}

# Which dictionary senses a beginner needs, as the opening words of each one.
# These only select from CC-CEDICT; the build fails if a sense is not in it.
SENSES = json.loads((ROOT / "scripts" / "senses.json").read_text(encoding="utf-8"))


def load_fixes():
    """Meanings checked by hand: word id -> (Vietnamese senses, English senses)."""
    out = {}
    for line in (ROOT / "scripts" / "meaning_fixes.txt").read_text(encoding="utf-8").splitlines():
        if not line.strip() or line.startswith("#"):
            continue
        key, _, rest = line.partition("=")
        vi, _, en = rest.partition("|")
        if f"w:{key}" in out:
            raise SystemExit(f"meaning_fixes.txt lists {key} twice")
        out[f"w:{key}"] = [x.strip() for x in vi.split(" / ") if x.strip()], [x.strip() for x in en.split("; ") if x.strip()]
    return out


FIXES = load_fixes()
# Sentence id -> Vietnamese translation, and American English where the one on
# Tatoeba was British, unnatural or did not match the Chinese. `zh` guards
# against the Chinese sentence having changed since.
TRANSLATIONS = json.loads((ROOT / "scripts" / "translations.json").read_text(encoding="utf-8"))


def translate(sentences):
    """Returns the ids that have no Vietnamese yet."""
    missing = []
    for i, s in sentences.items():
        ours = TRANSLATIONS.get(i)
        if ours and ours["zh"] == s["zh"]:
            s["vi"] = ours["vi"]
            if "en" in ours:
                s["en"] = ours["en"]
        elif "vi" not in s:
            missing.append(i)
    return missing


# The dictionary lists these under the form without 儿.
WITHOUT_ER = {
    "一点儿": "一点", "好玩儿": "好玩", "面条儿": "面条", "男孩儿": "男孩", "女孩儿": "女孩",
    "小孩儿": "小孩", "聊天儿": "聊天", "一块儿": "一块",
}

# Particles whose recording may carry the other reading of the same character.
NO_RECORDING = {"w:地", "w:得", "w:着", "w:过:guo5"}

# Dictionary entries that are simply two syllabus words side by side.
SPLIT = {
    "一个": "一 个", "一个人": "一 个 人", "不能": "不 能", "吃饭": "吃 饭", "看书": "看 书",
    "十二": "十 二", "十一": "十 一", "一点": "一 点", "几点": "几 点", "唱歌": "唱 歌", "在读": "在 读",
    "那是": "那 是", "第一": "第 一", "要看": "要 看", "有人": "有 人", "中国人": "中国 人",
    # Not entries, but the longest match goes wrong without them (有时 + 间).
    "有时间": "有 时间", "有时候": "有 时候", "这里面": "这 里面", "那里面": "那 里面", "再见面": "再 见面", "常见到": "常 见 到",
    "你好受": "你 好受", "公交车站": "公交车 站",
}

# Words that only mean what we teach when they stand alone or open a sentence.
STANDALONE = {"你好", "再见", "喂"}

# Published sentences left out: slang, odd wording, or a likely typo.
SKIP = {
    "我是你。", "你二了。", "她是我的菜。", "我不要你。", "他是医生来的。", "你明天想去那里？",
    "我高兴你喜欢我的朋友们。", "我爱我的爸爸们。", "我知道你的一些学生不喜欢你。", "你开车很好。",
    "她有点儿面包。", "这钱你和我分了吧。", "我们的来了。", "是我的。", "她是医生了。", "你们是朋友？",
    "看一下，吃一下，听一下，学一下。", "去了超市。", "我坐火车回了家。", "他大叫。", "对，我没关系。",
    # Levels 2 and 3, including a few the word splitter reads wrongly (牙刷, 除了).
    "过去，她想帮他们。", "过去，她想帮她们。", "我狗是白色的。", "现在你开始热起来了。", "我奶奶也告诉了我这样。", "踢球是我的最喜欢的运动。",
    "请问；地铁在哪儿？", "下面写上我们班同学的名字。", "但是我那次到中国有家人等着我。", "虽然时间好早，天气已经热了。", "我的妹妹有名。",
    "我是个香蕉。", "大熊猫只住在中国里。", "他特别的喜欢历史。", "把你的牙刷干净。", "她刚刚十二岁了。", "我看了他一段时间。",
    "咱们穿马路吧。", "她给花园除了草。", "我们的房子前有一个园。", "水是冰的。", "我的爱人很会做饭。", "我想变成您。", "医生向病人用药。",
    "你遇到了我。", "我们有上体育课。", "世界正在发展得太快。", "你的假期过的怎么样？", "她在开始练习。", "你觉得那样子行吗？",
    "行了！就十元买五斤吧。", "那么再加我两只！",
}

# Glosses that describe the dictionary entry rather than help a beginner.
NOISE = re.compile(
    r"variant of|^surname |^old |archaic|^\(?literary|^\(?dialect|^see |^also written|"
    r"^also pr\.|^abbr\. for|Kangxi|^\(bound form\)|^used in |^Taiwan pr|^erhua|^\(Tw\)|"
    r"^\(slang\)|^\(Internet|^\(math|^\(chem|^\(old\)"
)


def fetch(refresh):
    CACHE.mkdir(parents=True, exist_ok=True)
    for name, url in SOURCES.items():
        path = CACHE / name
        if path.exists() and not refresh:
            continue
        print("downloading", name)
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        tmp = path.with_suffix(path.suffix + ".part")
        with urllib.request.urlopen(req, timeout=180) as r:
            tmp.write_bytes(r.read())
        tmp.replace(path)


def tsv(name):
    with bz2.open(CACHE / name, "rt", encoding="utf-8") as f:
        for line in f:
            yield line.rstrip("\n").split("\t")


def rows(name):
    with open(CACHE / name, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f))


# --- pinyin -----------------------------------------------------------------

MARKS = {"̄": "1", "́": "2", "̌": "3", "̀": "4"}
VOWELS = {
    "a": "āáǎà", "e": "ēéěè", "i": "īíǐì", "o": "ōóǒò", "u": "ūúǔù", "ü": "ǖǘǚǜ",
}


def letters(p):
    """Letters of a diacritic pinyin string, without tones or separators."""
    p = unicodedata.normalize("NFD", p.lower())
    p = "".join(c for c in p if c not in MARKS)
    return re.sub(r"[^a-zü]", "", unicodedata.normalize("NFC", p))


def tones(p):
    return "".join(MARKS[c] for c in unicodedata.normalize("NFD", p) if c in MARKS)


def plain(syllables):
    """Same shape as letters(), from numbered syllables such as ['na3', 'r5']."""
    return "".join(re.sub(r"\d", "", s) for s in syllables).lower().replace("u:", "ü")


def marked_tones(syllables):
    return "".join(s[-1] for s in syllables if s[-1] in "1234")


def accent(syl):
    """ni3 -> nǐ"""
    base, tone = re.sub(r"\d", "", syl).replace("u:", "ü"), syl[-1]
    if tone not in "1234":
        return base
    low = base.lower()
    if "a" in low:
        i = low.index("a")
    elif "e" in low:
        i = low.index("e")
    elif "ou" in low:
        i = low.index("o")
    else:
        found = [k for k, c in enumerate(low) if c in VOWELS]
        if not found:
            return base
        i = found[-1]
    mark = VOWELS[low[i]][int(tone) - 1]
    return base[:i] + (mark.upper() if base[i].isupper() else mark) + base[i + 1:]


# --- dictionary -------------------------------------------------------------

def load_cedict():
    entries = collections.defaultdict(list)
    line_re = re.compile(r"^(\S+) (\S+) \[([^\]]+)\] /(.*)/\s*$")
    with gzip.open(CACHE / "cedict.gz", "rt", encoding="utf-8") as f:
        for line in f:
            m = line_re.match(line)
            if m:
                entries[m[2]].append((m[3].split(), m[4].split("/")))
    return entries


def clean(gloss):
    # 個|个[ge4] -> 个, and drop classifier notes.
    gloss = re.sub(r"\s*\(CL:[^)]*\)", "", gloss)
    gloss = re.sub(r"[一-鿿]+\|([一-鿿]+)", r"\1", gloss)
    gloss = re.sub(r"\[[a-zA-Z0-9: ]+\]", "", gloss)
    return gloss.strip()


def glosses(entries, key=None):
    out = []
    if key in SENSES:
        available = [clean(d) for _, defs in entries for d in defs]
        for want in SENSES[key]:
            match = [d for d in available if d.startswith(want)]
            if not match:
                raise SystemExit(f"{key}: no dictionary sense starts with {want!r}")
            # An exact sense beats a longer one ("day" over "day of the month").
            out.append(min(match, key=len).removeprefix("(bound form) "))
        return out
    for _, defs in entries:
        for d in defs:
            if d.startswith("CL:") or NOISE.search(d):
                continue
            d = clean(d)
            if d and d not in out:
                out.append(d)
    short = [d for d in out if len(d) <= 70]
    return (short or out)[:3]


def lookup(cedict, hanzi, pinyin):
    """Dictionary entries of a word that are read the way the syllabus reads it."""
    want, want_t = letters(pinyin), tones(pinyin)
    same = [e for e in cedict.get(hanzi, []) if plain(e[0]) == want]
    exact = [e for e in same if marked_tones(e[0]) == want_t]
    # Lower-case readings first: capitalised ones are surnames and place names.
    return sorted(exact or same, key=lambda e: e[0][0][0].isupper() and pinyin[0].islower())


def syllabus_tones(syllables, pinyin):
    """Dictionary syllables carrying the tones printed in the syllabus."""
    rest = unicodedata.normalize("NFD", pinyin.split("/")[0].lower())
    rest = re.sub(r"[^a-z̀-̏]", "", rest)
    out = []
    for s in syllables:
        tone = "5"
        for c in re.sub(r"\d", "", s).lower().replace("u:", "u"):
            if not rest.startswith(c):
                return syllables
            rest = rest[1:]
            while rest and "̀" <= rest[0] <= "̏":
                tone = MARKS.get(rest[0], tone)
                rest = rest[1:]
        out.append(re.sub(r"\d", "", s) + tone)
    return out


# --- words ------------------------------------------------------------------

def base_form(word):
    return re.sub(r"\d+$", "", word.strip())


def senses_from(cedict, hanzi, pinyin, key):
    if hanzi in WITHOUT_ER:
        return lookup(cedict, WITHOUT_ER[hanzi], re.sub(r"r$", "", pinyin))
    if key in SENSES:
        # Any tone: 喂 is wéi on the phone and wèi in the street.
        return [e for e in cedict[hanzi] if plain(e[0]) == letters(pinyin)]
    return None


def load_words(cedict, level, known):
    """Words the level adds. `known` maps characters to the readings met so far;
    a second reading (只 zhī / zhǐ) is a word of its own, a repeated one is not."""
    words = []
    for r in rows("vocabulary.csv"):
        if not r["Level"].startswith(level):
            continue
        hanzi, pinyin = base_form(r["Word"]), r["Pinyin"].strip().replace("’", "'")
        first = pinyin.split("/")[0]
        found = lookup(cedict, hanzi, first)
        if found:
            syl = syllabus_tones(found[0][0], first)
        else:
            # A phrase the dictionary lists only in parts (做饭, 下雨 ...).
            syl = []
            pos = 0
            for part in first.split():
                for n in range(len(hanzi) - pos, 0, -1):
                    e = lookup(cedict, hanzi[pos:pos + n], part)
                    if e:
                        syl += syllabus_tones(e[0][0], part)
                        found.append(e[0])
                        pos += n
                        break
        if syl in known[hanzi]:
            continue
        key = f"{hanzi}:{''.join(syl)}" if known[hanzi] else hanzi
        known[hanzi].append(syl)
        pos_tags = [POS[t] for t in re.split(r"[、]", re.sub(r"（.*?）", "", r["PartOfSpeech"])) if t in POS]
        words.append({
            "id": f"w:{key}", "hanzi": hanzi, "syl": syl, "pos": pos_tags,
            "en": FIXES.get(f"w:{key}", ([], []))[1] or glosses(senses_from(cedict, hanzi, first, key) or found, key), "syllabus": int(r["No."]),
        })
    return words


# --- sentences --------------------------------------------------------------

def segment(text, lexicon, longest=6):
    out, i = [], 0
    while i < len(text):
        for n in range(min(longest, len(text) - i), 0, -1):
            if n == 1 or text[i:i + n] in lexicon:
                out += SPLIT.get(text[i:i + n], text[i:i + n]).split(" ")
                i += n
                break
    return out


def compatible(ours, theirs):
    """Our pinyin against the one published with the sentence. Letters must agree;
    neutral tones and the shifting tones of 不 and 一 are notation, not error."""
    if len(ours) != len(theirs):
        return False
    for a, b in zip(ours, theirs):
        if a == "*":
            continue
        la, lb = re.sub(r"\d", "", a), re.sub(r"\d", "", b)
        if la != lb:
            return False
        if a[-1] != b[-1] and "5" not in (a[-1], b[-1]) and la not in ("bu", "yi"):
            return False
    return True


def tidy(text):
    """Full-width punctuation and no stray spaces; the words are untouched."""
    text = re.sub(r"\s+", "", text)
    return text.translate(str.maketrans(",?!:;", "，？！：；")).replace(".", "。")


def teaches(word, tokens):
    if word not in STANDALONE:
        return True
    i = tokens.index(word)
    return i + 1 == len(tokens) or tokens[i + 1] in PUNCT


def lower(syl):
    return [s.lower().replace("u:", "ü") for s in syl]


def grammar_reading(tokens, i, by_hanzi):
    """Which reading the neighbouring words call for, where that is clear.
    Pinyin published with sentences is often generated and gets these wrong."""
    t, before = tokens[i], tokens[i - 1] if i else ""
    after = tokens[i + 1] if i + 1 < len(tokens) else ""
    counted = before in {"这", "那", "哪", "几", "每"} or before in set("一两二三四五六七八九十")
    if t == "只":
        counted = counted or before in {"是", "了"}
        return "zhi1" if counted and after not in {"会", "是", "有", "能"} else "zhi3"
    if t == "得" and (before in {"我", "你", "他", "她", "您", "可能", "就", "都", "也", "晚上"} or before.endswith("们")):
        return "dei3"
    if t == "过" and i:
        return "guo5" if before == "喂" or any("verb" in w["pos"] for w in by_hanzi.get(before, [])) else "guo4"
    return None


def read_aloud(tokens, by_hanzi, published):
    """The word meant by each token, chosen by the pinyin published with the
    sentence, or None when that pinyin disagrees with every reading we know."""
    settled, options = set(), []
    for i, t in enumerate(tokens):
        want = grammar_reading(tokens, i, by_hanzi)
        if want:
            settled.add(i)
        options.append([w for w in by_hanzi[t] if want in (None, w["syl"][0])] if t in by_hanzi else [None])
    theirs = merge_erhua(published)
    best = None
    for choice in itertools.islice(itertools.product(*options), 64):
        # "*" stands for a reading the grammar settles, whatever was published.
        ours = merge_erhua(x for i, w in enumerate(choice) if w for x in (["*"] if i in settled else lower(w["syl"])))
        if compatible(ours, theirs):
            score = sum(a == b for a, b in zip(ours, theirs))
            if best is None or score > best[0]:
                best = (score, choice)
    return best and best[1]


def load_sentences(words, cedict):
    by_hanzi = collections.defaultdict(list)
    for w in words:
        by_hanzi[w["hanzi"]].append(w)
    by_hanzi = dict(by_hanzi)
    allowed = set("".join(by_hanzi))
    lexicon = set(cedict) | set(SPLIT)

    latin = {}
    for r in tsv("cmn_transcriptions.bz2"):
        if len(r) >= 5 and r[2] == "Latn":
            latin[r[0]] = re.findall(r"[a-zü:]+[1-5]", r[4].lower().replace("v", "ü").replace("u:", "ü"))

    native = set()
    with tarfile.open(CACHE / "user_languages.tar.bz2") as tar:
        for line in tar.extractfile("user_languages.csv").read().decode("utf-8").splitlines():
            lang, skill, user, *_ = line.split("\t") + ["", ""]
            if lang == "cmn" and skill == "5":
                native.add(user)
    rating = collections.Counter()
    with open(CACHE / "users_sentences.csv", encoding="utf-8") as f:
        for line in f:
            _, sid, score, *_ = line.split("\t")
            if sid in latin:
                rating[sid] += int(score)

    links = collections.defaultdict(list)
    for r in tsv("cmn-eng.bz2"):
        links[r[0]].append(r[1])

    picked, seen = [], set()
    for r in tsv("cmn.bz2"):
        sid, text, author = r[0], tidy(r[2]), r[3]
        han = HAN.findall(text)
        if not 3 <= len(han) <= 14 or sid not in links or text in seen:
            continue
        if not set(han) <= allowed or any(c not in PUNCT and not HAN.match(c) for c in text):
            continue
        tokens = segment(text, lexicon)
        if any(HAN.match(t) and t not in by_hanzi for t in tokens):
            continue
        if rating[sid] < 0 or text in SKIP or sid not in latin:
            continue
        choice = read_aloud(tokens, by_hanzi, latin[sid])
        if choice is None:
            continue
        seen.add(text)
        trust = 2 * (author in native) + (rating[sid] > 0)
        s = {"id": sid, "zh": text, "tokens": tokens, "by": author, "trust": trust, "links": links[sid]}
        s["ids"] = {w["id"] for w in choice if w}
        # Only tokens read differently from the first reading taught.
        other = {str(i): w["id"] for i, w in enumerate(choice) if w and w is not by_hanzi[w["hanzi"]][0]}
        if other:
            s["read"] = other
        picked.append(s)

    wanted = {e for s in picked for e in s["links"]}
    english = {r[0]: (r[2], r[3]) for r in tsv("eng.bz2") if r[0] in wanted}
    for s in picked:
        options = [(e, *english[e]) for e in s.pop("links") if e in english]
        if options:
            # Shortest translation is normally the most direct one.
            eid, s["en"], s["enBy"] = min(options, key=lambda o: (len(o[1]), int(o[0])))
            s["enId"] = eid
    return [s for s in picked if "en" in s]


def merge_erhua(syl):
    """哪儿 is written na3 r5, nar3 or na3 er2 depending on the annotator."""
    out = []
    for s in syl:
        if s in ("r5", "er5", "er2") and out:
            continue
        out.append(re.sub(r"(?<=[aeiouüng])r(?=\d)", "", s))
    return out


def order_words(words, sentences):
    """Most used words first, so early sentences are readable early."""
    count = collections.Counter(i for s in sentences for i in s["ids"])
    words.sort(key=lambda w: (-count[w["id"]], w["syllabus"]))


def attach(words, earlier, sentences):
    rank = {w["id"]: i for i, w in enumerate(earlier + words)}
    per_word = collections.defaultdict(list)
    for s in sentences:
        for i in s["ids"]:
            per_word[i].append(s)
    used, usage = {}, collections.Counter()
    for w in words:
        here = rank[w["id"]]

        def cost(s):
            later = sum(rank[i] > here for i in s["ids"])
            return (min(later, 3) - s["trust"], later, usage[s["id"]], abs(len(s["tokens"]) - 6), int(s["id"]))
        best = []
        for s in sorted((s for s in per_word[w["id"]] if teaches(w["hanzi"], s["tokens"])), key=cost):
            # Skip near copies such as 我很忙。 / 我很忙！
            if all(set(s["tokens"]) - set(PUNCT) != set(b["tokens"]) - set(PUNCT) for b in best):
                best.append(s)
            if len(best) == MAX_SENTENCES:
                break
        w["sentences"] = [s["id"] for s in best]
        for s in best:
            usage[s["id"]] += 1
            used[s["id"]] = s
    return {k: {f: v for f, v in s.items() if f not in ("trust", "ids")} for k, s in used.items()}


# --- recordings -------------------------------------------------------------

def recording(word, cedict):
    """The file in audio-cmn that says this word, if there is one."""
    hanzi, syl = word["hanzi"], word["syl"]
    if word["id"] in NO_RECORDING:
        return None
    if len(hanzi) == 1:
        readings = {tuple(lower(e[0])) for e in cedict.get(hanzi, [])}
        if len(readings) > 1 and syl[0][-1] in "1234":
            # Several readings: the syllable set names the exact tone.
            return RECORDINGS / "syllabs" / f"cmn-{syl[0].lower().replace('u:', 'v')}.mp3"
    return RECORDINGS / "hsk" / f"cmn-{hanzi}.mp3"


def copy_recordings(words, cedict):
    folder = OUT / "audio" / "words"
    shutil.rmtree(folder, ignore_errors=True)
    folder.mkdir(parents=True)
    missing = []
    for w in words:
        src = recording(w, cedict)
        if src and src.exists():
            w["audio"] = "-".join(f"{ord(c):x}" for c in w["hanzi"]) + (f"_{''.join(w['syl'])}" if w["id"].count(":") > 1 else "")
            shutil.copyfile(src, folder / f"{w['audio']}.mp3")
        else:
            missing.append(w["hanzi"])
    size = sum(f.stat().st_size for f in folder.iterdir()) / 1e6
    print(f"recordings {len(words) - len(missing)} of {len(words)}, {size:.1f} MB; none for:", " ".join(missing))


# --- output -----------------------------------------------------------------

def dump(name, data):
    OUT.mkdir(parents=True, exist_ok=True)
    path = OUT / name
    path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{name}: {path.stat().st_size / 1024:.0f} KB")


def main():
    sys.stdout.reconfigure(encoding="utf-8")
    fetch("--refresh" in sys.argv)
    if not RECORDINGS.exists():
        raise SystemExit("The audio-cmn checkout is missing; see the top of this file.")
    cedict = load_cedict()
    known = collections.defaultdict(list)
    packs, words = [], []
    for level in LEVELS:
        new = load_words(cedict, level, known)
        sentences = load_sentences(words + new, cedict)
        order_words(new, sentences)
        packs.append({"words": new, "sentences": attach(new, words, sentences), "writing": []})
        words += new
        none = [w["hanzi"] for w in new if not w["sentences"]]
        print(f"{level}: words {len(new)}, with sentences {len(new) - len(none)}, sentences {len(packs[-1]['sentences'])} of {len(sentences)}")
        print("  no sentence:", " ".join(none))
        print("  not translated:", " ".join(translate(packs[-1]["sentences"])))
        for what in ("en", "syl"):
            print(f"  no {what}:", " ".join(w["hanzi"] for w in new if not w[what]))
    copy_recordings(words, cedict)

    # The handwriting lists start at level 2, which also covers level 1. A
    # character is written once a word using it has been met.
    text = "".join(w["hanzi"] for w in words)
    written = [r["Character"] for r in rows("handwriting.csv") if r["Level"] in LEVELS]
    for c in sorted((c for c in written if c in text), key=text.find):
        at = next(i for i, p in enumerate(packs) if any(c in w["hanzi"] for w in p["words"]))
        word = next(w["id"] for w in packs[at]["words"] if c in w["hanzi"])
        packs[at]["writing"].append({"id": f"h:{c}", "char": c, "word": word})
    print("written but in no word:", " ".join(c for c in written if c not in text))

    for i, p in enumerate(packs, 1):
        dump(f"hsk{i}.json", {"id": f"hsk{i}", "level": i, **p})
    strokes = {c: json.loads((STROKES / f"{c}.json").read_text(encoding="utf-8")) for c in sorted(set(text))}
    dump("strokes.json", strokes)


if __name__ == "__main__":
    main()
