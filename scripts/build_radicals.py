"""Extracts the 214 Kangxi Radicals (with pictograph sketches, explanations,
rhymes, and audio) from the learner's own Anki deck `214_Radical.apkg`.

    python scripts/build_radicals.py "E:/X_Others/Data/Hanzi/214_Radical.apkg"

Everything is written under `personal/content/` (ignored by git and never
included in a production build).
"""

import json
import re
import sys
from pathlib import Path

import build_personal as bp

OUT = bp.OUT
MEDIA_DIR = OUT / "radicals"
IMG_RE = re.compile(r'src="([^"]+)"')
SOUND_RE = re.compile(r'\[sound:([^\]]+)\]')


def main():
    apkg = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("E:/X_Others/Data/Hanzi/214_Radical.apkg")
    if not apkg.exists():
        raise SystemExit(f"Not found: {apkg}")

    MEDIA_DIR.mkdir(parents=True, exist_ok=True)
    deck = bp.Deck(apkg, 0)

    items = []
    copied = set()

    def copy_media(name: str):
        if name not in deck.media:
            return None
        safe = re.sub(r"[^A-Za-z0-9._-]", "_", name)
        if safe not in copied:
            (MEDIA_DIR / safe).write_bytes(deck.sound(name))
            copied.add(safe)
        return f"/personal/content/radicals/{safe}"

    for nid, f in deck.notes:
        if len(f) < 10:
            continue
        num = bp.text_of(f[0])
        strokes = bp.text_of(f[1])
        pinyin = bp.text_of(f[2])
        radical = bp.text_of(f[3])
        if not radical:
            continue
        imgs = [u for m in IMG_RE.findall(f[4]) if (u := copy_media(m))]
        gifs = [u for m in IMG_RE.findall(f[5]) if (u := copy_media(m))]
        short = bp.text_of(f[6])
        rhyme = bp.text_of(f[7])
        detail = bp.text_of(f[8])
        sounds = [u for m in SOUND_RE.findall(f[9]) if (u := copy_media(m))]

        # Extract individual CJK characters (including variants like "人, 亻")
        chars = re.findall(r"[\u2e80-\u2fdf\u4e00-\u9fff]", radical)

        items.append({
            "id": f"rad:{nid}",
            "num": int(num) if num.isdigit() else 0,
            "strokes": int(strokes) if strokes.isdigit() else 0,
            "radical": radical,
            "chars": chars,
            "pinyin": pinyin,
            "short": short,
            "rhyme": rhyme,
            "detail": detail,
            "images": imgs,
            "gif": gifs[0] if gifs else None,
            "audio": sounds[0] if sounds else None,
        })

    items.sort(key=lambda x: (x["num"] or 999, x["strokes"]))
    (OUT / "radicals.json").write_text(json.dumps(items, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"Extracted {len(items)} radicals and {len(copied)} media files to {OUT}")


if __name__ == "__main__":
    main()
