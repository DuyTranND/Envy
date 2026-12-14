"""Builds public/content/english.json: English sentences for typing practice.

    python scripts/build_english.py

Reads the Tatoeba files that build_content.py has already downloaded. Every
sentence is kept exactly as its author, a native speaker, wrote it. The three
groups differ in length and in how common the rarest word is; they are not CEFR.
"""

import collections
import hashlib
import json
import re
import tarfile

import build_content as b

PER_GROUP = 400
PER_AUTHOR = 40
# words from, words to, rank of the rarest word allowed
GROUPS = [("short", 5, 8, 1500), ("medium", 9, 13, 4000), ("long", 14, 22, 9000)]
WORD = re.compile(r"[A-Za-z]+(?:'[A-Za-z]+)?")
CLEAN = re.compile(r"[A-Z][A-Za-z ,.'?!;:-]+[.?!]")
BRITISH = re.compile(
    r"\b(mum\w*|\w*(?:colou|favou|neighbou|behaviou|hono|humou|labou|rumou|harbou|flavou)r\w*(?<!color)(?<!honor)(?<!honored)|"
    r"travell\w+|cancell(?:ed|ing)|cinema|football|trousers|supper|grey|whilst|centre|theatre|metre\w*|litre\w*|programme\w*|"
    r"cheque\w*|tyre\w*|pyjamas|lorry|petrol|queue\w*|flat|holidays?|learnt|spelt|shan't|needn't|maths|fortnight|"
    r"\w+(?:ise|ised|ising|isation)(?<!rise)(?<!wise)(?<!exercise)(?<!promise)(?<!surprise)(?<!noise)(?<!raise)(?<!advise))\b", re.I)
# Not for a lesson: violence, sex, drugs, insults, religion and politics.
AVOID = re.compile(
    r"\b(kill\w*|murder\w*|suicid\w*|dead|death|die[ds]?|dying|rape\w*|sex\w*|naked|nude|breasts?|drunk\w*|drugs?|cocaine|"
    r"guns?|shot|shoot\w*|bombs?|war|wars|nazi\w*|hitler|jew\w*|muslim\w*|islam\w*|christian\w*|god|jesus|bible|church|"
    r"trump|obama|biden|putin|israel\w*|palestin\w*|ukrain\w*|russia\w*|communis\w*|stupid|idiot\w*|damn|hell|shit\w*|fuck\w*|"
    r"bitch\w*|ass|bastard|crap|fat|ugly|hate[sd]?|slave\w*|terroris\w*|cancer|blood\w*|corpse\w*|prostitut\w*|"
    r"esperanto|tatoeba|sentences?|kiss\w*|beer|wine|whisk\w*|cigar\w*|smok\w*|prison|jail|stabbed|hanged|ain't)\b", re.I)
# Manually reviewed and excluded: grammar errors, gender bias, violence/suicide, politics, British English.
EXCLUDED = {
    "7173781", "1256769", "267199", "8432431", "7644696", "682202", "6014332",
    "12204214", "2818079", "2966151", "3973321", "2895742", "11744270", "681915",
    "803042", "1847004", "2964029", "10196344", "601664", "1497", "305893",
    "8771472", "3076538",
}


def main():
    native = set()
    with tarfile.open(b.CACHE / "user_languages.tar.bz2") as tar:
        for line in tar.extractfile("user_languages.csv").read().decode("utf-8").splitlines():
            lang, skill, user, *_ = line.split("\t") + ["", ""]
            if lang == "eng" and skill == "5":
                native.add(user)

    count, rows = collections.Counter(), []
    for r in b.tsv("eng.bz2"):
        text = r[2].replace("’", "'").strip()
        words = WORD.findall(text)
        # Names are written with a capital inside a sentence and are not vocabulary.
        count.update(w.lower() for w in words)
        if r[3] in native and CLEAN.fullmatch(text) and 5 <= len(words) <= 22:
            rows.append((r[0], text, r[3], words))
    rank = {w: i for i, (w, _) in enumerate(count.most_common())}

    wanted = {r[0] for r in rows}
    rating = collections.Counter()
    with open(b.CACHE / "users_sentences.csv", encoding="utf-8") as f:
        for line in f:
            _, sid, score, *_ = line.split("\t")
            if sid in wanted:
                rating[sid] += int(score)

    out = []
    for name, low, high, limit in GROUPS:
        pool = [r for r in rows if low <= len(r[3]) <= high and rating[r[0]] > 0
                and max(rank[w.lower()] for w in r[3]) < limit
                and r[0] not in EXCLUDED
                and not BRITISH.search(r[1]) and not AVOID.search(r[1])]
        # The same shuffle on every run.
        pool.sort(key=lambda r: hashlib.md5(r[0].encode()).hexdigest())
        by, used, starts, names = collections.Counter(), set(), collections.Counter(), 0
        took = 0
        for sid, text, author, words in pool:
            start = " ".join(words[:2]).lower()
            named = bool(re.search(r"\b(Tom|Mary|John|Alice|Boston|Australia)\b", text))
            key = re.sub(r"[^a-z]", "", text.lower())
            if by[author] >= PER_AUTHOR or starts[start] >= 8 or key in used or (named and names >= PER_GROUP // 10):
                continue
            by[author] += 1
            starts[start] += 1
            names += named
            used.add(key)
            out.append({"id": f"e:{sid}", "group": name, "en": text, "by": author})
            took += 1
            if took == PER_GROUP:
                break
        print(name, took, "of", len(pool), "by", len(by), "people")
    (b.OUT / "english.json").write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")


if __name__ == "__main__":
    main()
