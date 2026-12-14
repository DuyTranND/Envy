"""Builds public/content/vocab.json: modern vocabulary and phrases for Chinese and English.

    python scripts/build_vocab.py

Sources (all open-licensed per PLAN.md):
- Chinese words & phrases: CC-CEDICT (CC BY-SA 4.0) + Tatoeba (CC BY 2.0 FR)
- English words & phrases: CEFR-J Vocabulary Profile (free, attribution required) + Tatoeba (CC BY 2.0 FR)
"""

import collections
import csv
import json
import re
import tarfile

import build_content as b
import build_english as be

ZH_WORDS_LIMIT = 300
ZH_PHRASES_LIMIT = 250
EN_WORDS_LIMIT = 400
EN_PHRASES_LIMIT = 200

HAN_ONLY = re.compile(r"^[\u4e00-\u9fff]+$")


def load_hsk_hanzi():
    seen = set()
    for n in (1, 2, 3):
        p = b.OUT / f"hsk{n}.json"
        if p.exists():
            data = json.loads(p.read_text(encoding="utf-8"))
            for w in data["words"]:
                seen.add(w["hanzi"])
    return seen


def build_chinese(cedict, hsk_words):
    cmn_rows = {}
    for r in b.tsv("cmn.bz2"):
        # sid, lang, text, author
        if len(r[2]) <= 40:
            cmn_rows[r[0]] = (r[2], r[3])

    eng_rows = {}
    for r in b.tsv("eng.bz2"):
        if len(r[2]) <= 120:
            eng_rows[r[0]] = r[2].replace("’", "'").strip()

    links = {}
    for cmn_id, eng_id in b.tsv("cmn-eng.bz2"):
        if cmn_id in cmn_rows and eng_id in eng_rows and cmn_id not in links:
            zh, by = cmn_rows[cmn_id]
            if zh not in b.SKIP:
                links[cmn_id] = (zh, eng_rows[eng_id], by)

    # Filter CC-CEDICT candidates (2..6 Hanzi, not in HSK 1-3, clean glosses)
    candidates = {}
    for zh, entries in cedict.items():
        if zh in hsk_words or not (2 <= len(zh) <= 6) or not HAN_ONLY.fullmatch(zh):
            continue
        syls, defs = entries[0]
        if len(syls) != len(zh):
            continue
        cleaned = []
        for d in defs:
            g = b.clean(d)
            if g and not b.NOISE.search(g):
                cleaned.append(g)
        if not cleaned:
            continue
        pinyin = " ".join(b.accent(s) for s in syls)
        candidates[zh] = (pinyin, cleaned[:3])

    freq = collections.Counter()
    example_of = {}
    for sid, (zh_sent, en_sent, by) in links.items():
        n = len(zh_sent)
        seen_in_sent = set()
        for i in range(n):
            for l in range(2, min(7, n - i + 1)):
                sub = zh_sent[i : i + l]
                if sub in candidates and sub not in seen_in_sent:
                    seen_in_sent.add(sub)
                    freq[sub] += 1
                    if sub not in example_of or len(zh_sent) < len(example_of[sub][0]):
                        example_of[sub] = (zh_sent, en_sent, by)

    zh_words = []
    zh_phrases = []
    for zh, _ in freq.most_common():
        if zh not in example_of:
            continue
        pinyin, gloss_list = candidates[zh]
        ex_zh, ex_en, ex_by = example_of[zh]
        item = {
            "id": f"zv:{zh}",
            "zh": zh,
            "pinyin": pinyin,
            "en": gloss_list,
            "kind": "word" if len(zh) == 2 else "phrase",
            "example": {"zh": ex_zh, "en": ex_en, "by": ex_by},
        }
        if len(zh) == 2 and len(zh_words) < ZH_WORDS_LIMIT:
            zh_words.append(item)
        elif len(zh) >= 3 and len(zh_phrases) < ZH_PHRASES_LIMIT:
            zh_phrases.append(item)
        if len(zh_words) >= ZH_WORDS_LIMIT and len(zh_phrases) >= ZH_PHRASES_LIMIT:
            break

    return zh_words, zh_phrases


def build_english():
    native = set()
    with tarfile.open(b.CACHE / "user_languages.tar.bz2") as tar:
        for line in tar.extractfile("user_languages.csv").read().decode("utf-8").splitlines():
            lang, skill, user, *_ = line.split("\t") + ["", ""]
            if lang == "eng" and skill == "5":
                native.add(user)

    cefr_rows = list(csv.DictReader(open(b.CACHE / "cefrj-vocabulary-profile-1.5.csv", encoding="utf-8")))
    phrases_map = {}
    words_map = {}
    for r in cefr_rows:
        hw = r["headword"].split("/")[0].strip()
        pos = r["pos"].strip()
        lvl = r["CEFR"].strip()
        if not hw or any(c in hw for c in "()"):
            continue
        if " " in hw:
            key = hw.lower()
            if key not in phrases_map:
                phrases_map[key] = (hw, pos, lvl)
        elif lvl in ("B1", "B2") and hw.isalpha() and len(hw) >= 3:
            key = hw.lower()
            if key not in words_map:
                words_map[key] = (hw, pos, lvl)

    # Index native-speaker-rated English sentences from Tatoeba
    wanted_sids = {}
    for r in b.tsv("eng.bz2"):
        text = r[2].replace("’", "'").strip()
        if (
            r[3] in native
            and 25 <= len(text) <= 95
            and be.CLEAN.fullmatch(text)
            and not be.BRITISH.search(text)
            and not be.AVOID.search(text)
        ):
            wanted_sids[r[0]] = (text, r[3])

    rating = collections.Counter()
    with open(b.CACHE / "users_sentences.csv", encoding="utf-8") as f:
        for line in f:
            _, sid, score, *_ = line.split("\t")
            if sid in wanted_sids:
                rating[sid] += int(score)

    rated_sents = [
        (sid, text, author, rating[sid])
        for sid, (text, author) in wanted_sids.items()
        if rating[sid] > 0
    ]
    rated_sents.sort(key=lambda x: (-x[3], len(x[1])))

    phrase_ex = {}
    word_ex = {}
    phrase_res = {k: re.compile(rf"\b{re.escape(k)}\b", re.I) for k in phrases_map}

    for sid, text, author, _ in rated_sents:
        low = text.lower()
        for pk, rx in phrase_res.items():
            if pk not in phrase_ex and pk in low and rx.search(text):
                phrase_ex[pk] = (text, author)
        for tok in re.findall(r"\b[a-z]{3,}\b", low):
            if tok in words_map and tok not in word_ex:
                word_ex[tok] = (text, author)
        if len(phrase_ex) >= len(phrases_map) and len(word_ex) >= EN_WORDS_LIMIT:
            break

    en_phrases = []
    for k, (hw, pos, lvl) in phrases_map.items():
        if k not in phrase_ex:
            continue
        ex_en, ex_by = phrase_ex[k]
        en_phrases.append({
            "id": f"ep:{k}",
            "word": hw,
            "pos": pos,
            "level": lvl,
            "kind": "phrase",
            "example": {"en": ex_en, "by": ex_by},
        })
        if len(en_phrases) >= EN_PHRASES_LIMIT:
            break

    en_words = []
    for k, (hw, pos, lvl) in words_map.items():
        if k not in word_ex:
            continue
        ex_en, ex_by = word_ex[k]
        en_words.append({
            "id": f"ew:{k}",
            "word": hw,
            "pos": pos,
            "level": lvl,
            "kind": "word",
            "example": {"en": ex_en, "by": ex_by},
        })
        if len(en_words) >= EN_WORDS_LIMIT:
            break

    return en_words, en_phrases


def main():
    cedict = b.load_cedict()
    hsk_words = load_hsk_hanzi()
    zh_words, zh_phrases = build_chinese(cedict, hsk_words)
    en_words, en_phrases = build_english()

    out = {
        "zhWords": zh_words,
        "zhPhrases": zh_phrases,
        "enWords": en_words,
        "enPhrases": en_phrases,
    }
    (b.OUT / "vocab.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print("zhWords:", len(zh_words), "zhPhrases:", len(zh_phrases), "enWords:", len(en_words), "enPhrases:", len(en_phrases))


if __name__ == "__main__":
    main()
