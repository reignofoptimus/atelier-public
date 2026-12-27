"""Fetch legitimate public studio product photos listed in scripts/sources.json,
normalize every asset to pure-white #FFFFFF 900x1200 JPEG under public/garments/,
and update imageStatus in src/data/wardrobe.json.

Respects HTTP responses strictly (never bypasses CAPTCHAs or bot blocks).
Usage: python scripts/sync_assets.py [--force]
"""
import io
import json
import sys
from pathlib import Path
from PIL import Image, ImageOps
import requests

APP_ROOT = Path(__file__).resolve().parent.parent
SOURCES_PATH = APP_ROOT / "scripts" / "sources.json"
CATALOG_PATH = APP_ROOT / "src" / "data" / "wardrobe.json"
OUT_DIR = APP_ROOT / "public" / "garments"

TARGET_SIZE = (900, 1200)
PAD = 36
HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
    "Accept": "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
}


def normalize_to_white_canvas(raw_bytes: bytes, dst: Path) -> tuple[int, int]:
    dst.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(io.BytesIO(raw_bytes)) as im:
        im = ImageOps.exif_transpose(im)
        if im.mode in ("RGBA", "LA") or (im.mode == "P" and "transparency" in im.info):
            rgba = im.convert("RGBA")
            bg = Image.new("RGBA", rgba.size, (255, 255, 255, 255))
            im = Image.alpha_composite(bg, rgba).convert("RGB")
        else:
            im = im.convert("RGB")

        # Gentle white-background edge lift if nearly-white studio grey (#f5f5f5+)
        corners = [
            im.getpixel((0, 0)),
            im.getpixel((im.width - 1, 0)),
            im.getpixel((0, im.height - 1)),
            im.getpixel((im.width - 1, im.height - 1)),
        ]
        if all(r > 236 and g > 236 and b > 236 for r, g, b in corners):
            # Pull very faint studio off-white (#F6F6F6-#FEFEFE) cleanly to #FFFFFF without washing garments
            px = im.load()
            w, h = im.size
            for y in range(h):
                for x in range(w):
                    r, g, b = px[x, y]
                    if r >= 244 and g >= 244 and b >= 244 and abs(r - g) <= 5 and abs(g - b) <= 5:
                        px[x, y] = (255, 255, 255)

        max_w = TARGET_SIZE[0] - PAD * 2
        max_h = TARGET_SIZE[1] - PAD * 2
        im.thumbnail((max_w, max_h), Image.Resampling.LANCZOS)
        canvas = Image.new("RGB", TARGET_SIZE, (255, 255, 255))
        canvas.paste(im, ((TARGET_SIZE[0] - im.width) // 2, (TARGET_SIZE[1] - im.height) // 2))
        canvas.save(dst, "JPEG", quality=88, optimize=True)
        return im.size


def main() -> None:
    force = "--force" in sys.argv
    sources = json.loads(SOURCES_PATH.read_text(encoding="utf-8"))
    catalog = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))

    ok = 0
    failed: list[tuple[str, str]] = []
    session = requests.Session()
    session.headers.update(HEADERS)

    for item in catalog:
        gid = item["id"]
        cat = item["category"]
        dst = OUT_DIR / cat / f"{gid}.jpg"
        src_entry = sources.get(gid)

        if not force and dst.exists() and dst.stat().st_size > 2000:
            item["image"] = f"/garments/{cat}/{gid}.jpg"
            item["imageStatus"] = "studio"
            ok += 1
            continue

        if not src_entry or not src_entry.get("url"):
            item["imageStatus"] = "missing"
            failed.append((gid, "no source URL"))
            continue

        url = src_entry["url"]
        try:
            res = session.get(url, timeout=15, allow_redirects=True)
            ct = res.headers.get("content-type", "")
            if res.status_code != 200 or not (ct.startswith("image/") or ct == "application/octet-stream"):
                item["imageStatus"] = "missing"
                failed.append((gid, f"HTTP {res.status_code} ({ct})"))
                continue
            dims = normalize_to_white_canvas(res.content, dst)
            item["image"] = f"/garments/{cat}/{gid}.jpg"
            item["imageStatus"] = "studio"
            ok += 1
            print(f"OK   {gid:32s} {dims[0]}x{dims[1]} <- {src_entry['source']}")
        except Exception as exc:
            item["imageStatus"] = "missing"
            failed.append((gid, str(exc)[:80]))
            print(f"FAIL {gid:32s} {str(exc)[:80]}")

    CATALOG_PATH.write_text(json.dumps(catalog, indent=2) + "\n", encoding="utf-8")
    print(f"\nSynced {ok}/{len(catalog)} studio images ({len(failed)} failed)")
    if failed:
        for gid, reason in failed:
            print(f"  MISSING {gid}: {reason}")
        sys.exit(1)


if __name__ == "__main__":
    main()
