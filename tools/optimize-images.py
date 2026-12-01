#!/usr/bin/env python3
"""Shrink heavy images of the site in place (run from the repository root).

- JPG/JPEG and WebP over the threshold are re-encoded (width capped) under the same
  name, so no reference changes. Only the width is capped: tall case presentations keep
  their full resolution.
- PNG over the threshold becomes WebP (alpha kept) and every reference in HTML/CSS/JS/JSON
  files is rewritten to the new name.
Usage: python3 tools/optimize-images.py [--threshold 300000] [--max-side 2560] [--dry-run]
"""

import argparse
import os
import subprocess
import sys

from PIL import Image

SKIP = {
    'assets/header-1.png',                 # design source, not loaded by the site
    'assets/scride/presentation.jpg',      # case presentations, already sized by hand
    'assets/pandawin/presentation.jpg',
}
TEXT_EXT = ('.html', '.css', '.js', '.mjs', '.json', '.webmanifest', '.xml', '.svg')


def tracked_files():
    out = subprocess.run(['git', 'ls-files'], capture_output=True, text=True, check=True).stdout
    return [f for f in out.splitlines() if os.path.isfile(f)]


def capped(im, max_side):
    w, h = im.size
    scale = min(1.0, max_side / w)
    if scale < 1.0:
        im = im.resize((round(w * scale), round(h * scale)), Image.LANCZOS)
    return im


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--threshold', type=int, default=300_000)
    ap.add_argument('--max-side', type=int, default=2560)
    ap.add_argument('--dry-run', action='store_true')
    args = ap.parse_args()

    files = tracked_files()
    # A PNG is converted only if its file name is unique in the repository, so rewriting
    # references by name can never touch another file.
    by_name = {}
    for f in files:
        by_name.setdefault(os.path.basename(f), []).append(f)

    def safe_to_rename(path):
        # Unique name, or every file with this name is an identical copy of the same PNG
        # (e.g. a demo duplicated in two folders), so all of them are converted together.
        same = by_name[os.path.basename(path)]
        if len(same) == 1:
            return True
        with open(path, 'rb') as fh:
            data = fh.read()
        for other in same:
            with open(other, 'rb') as fh:
                if fh.read() != data:
                    return False
        return True
    # Decide every PNG up front, before any file is replaced.
    convertible = {
        f for f in files
        if f.lower().endswith('.png') and f not in SKIP and os.path.getsize(f) > args.threshold
        and safe_to_rename(f)
    }
    renames = {}
    saved = 0
    for path in files:
        low = path.lower()
        if path in SKIP or not low.endswith(('.jpg', '.jpeg', '.webp', '.png')):
            continue
        size = os.path.getsize(path)
        if size <= args.threshold:
            continue
        im = Image.open(path)
        im.load()
        im = capped(im, args.max_side)
        if low.endswith('.png'):
            target = path[:-4] + '.webp'
            if os.path.exists(target) or path not in convertible:
                print('skip (name not unique):', path)
                continue
            has_alpha = im.mode in ('RGBA', 'LA') or (im.mode == 'P' and 'transparency' in im.info)
            im = im.convert('RGBA' if has_alpha else 'RGB')
            if not args.dry_run:
                im.save(target, 'WEBP', quality=86, method=6)
                os.remove(path)
            renames[os.path.basename(path)] = os.path.basename(target)
            new = os.path.getsize(target) if not args.dry_run else size
        else:
            if low.endswith('.webp'):
                im = im.convert('RGBA' if im.mode in ('RGBA', 'LA') else 'RGB')
                tmp = path + '.tmp.webp'
                im.save(tmp, 'WEBP', quality=80, method=6)
            else:
                tmp = path + '.tmp.jpg'
                im.convert('RGB').save(tmp, 'JPEG', quality=82, optimize=True, progressive=True)
            new = os.path.getsize(tmp)
            if new < size and not args.dry_run:
                os.replace(tmp, path)
            else:
                os.remove(tmp)
                new = size
        saved += size - new
        print(f'{size / 1e6:6.2f} MB -> {new / 1e6:6.2f} MB  {path}')

    if renames and not args.dry_run:
        for path in tracked_files():
            if not path.lower().endswith(TEXT_EXT):
                continue
            with open(path, encoding='utf-8', errors='surrogateescape') as fh:
                text = fh.read()
            updated = text
            for old, new in renames.items():
                updated = updated.replace(old, new)
            if updated != text:
                with open(path, 'w', encoding='utf-8', errors='surrogateescape') as fh:
                    fh.write(updated)
                print('references updated:', path)
    print(f'saved {saved / 1e6:.1f} MB')


if __name__ == '__main__':
    sys.exit(main())
