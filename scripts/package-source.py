#!/usr/bin/env python3
"""Package the project source into public/4sync-erp-source.zip.

Usage: python3 scripts/package-source.py   (or `pnpm package:source`)

Files come from `git ls-files --cached --others --exclude-standard`, so
.gitignore rules apply (node_modules/, dist/, .env*, logs, ...). The archive
never contains itself, .git/, or platform-only .figma/ scripts. Entries are
sorted with fixed timestamps, so unchanged sources give an identical archive.

vite.config.ts imports .figma/make/site.json. If that file is missing from the
working tree, it is taken from the last commit that had it (or `{}`), so the
archive still runs with `npm install && npm run dev`.
"""

import os
import subprocess
import sys
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVE_REL = "public/4sync-erp-source.zip"
ARCHIVE = os.path.join(ROOT, ARCHIVE_REL)
PREFIX = "4sync-erp/"
SITE_CONFIG = ".figma/make/site.json"
EXCLUDED_DIRS = ("node_modules/", "dist/", ".git/", ".figma/")
FIXED_TIME = (2025, 1, 1, 0, 0, 0)


def git(*args: str) -> bytes:
    return subprocess.run(
        ["git", *args], cwd=ROOT, check=True, capture_output=True
    ).stdout


def project_files() -> list[str]:
    listed = git("ls-files", "-z", "--cached", "--others", "--exclude-standard")
    files = []
    for rel in sorted({p.decode() for p in listed.split(b"\0") if p}):
        path = os.path.join(ROOT, rel)
        if rel == ARCHIVE_REL or rel.startswith(EXCLUDED_DIRS):
            continue
        # Skip deleted-but-tracked files and anything that is not a plain file
        # (symlinks could point outside the project, e.g. into node_modules).
        if os.path.islink(path) or not os.path.isfile(path):
            continue
        files.append(rel)
    return files


def site_config() -> bytes:
    path = os.path.join(ROOT, SITE_CONFIG)
    if os.path.isfile(path):
        with open(path, "rb") as fh:
            return fh.read()
    try:
        deleted_in = git(
            "log", "-1", "--format=%H", "--diff-filter=D", "--", SITE_CONFIG
        ).decode().strip()
        ref = f"{deleted_in}^" if deleted_in else "HEAD"
        return git("show", f"{ref}:{SITE_CONFIG}")
    except subprocess.CalledProcessError:
        return b"{}\n"


def add(zf: zipfile.ZipFile, name: str, data: bytes) -> None:
    info = zipfile.ZipInfo(PREFIX + name, date_time=FIXED_TIME)
    info.compress_type = zipfile.ZIP_DEFLATED
    info.external_attr = 0o644 << 16
    zf.writestr(info, data)


def main() -> int:
    files = project_files()
    os.makedirs(os.path.dirname(ARCHIVE), exist_ok=True)
    tmp = ARCHIVE + ".tmp"
    with zipfile.ZipFile(tmp, "w", compresslevel=9) as zf:
        for rel in files:
            with open(os.path.join(ROOT, rel), "rb") as fh:
                add(zf, rel, fh.read())
        add(zf, SITE_CONFIG, site_config())
    os.replace(tmp, ARCHIVE)
    print(f"Wrote {ARCHIVE_REL}: {len(files) + 1} files, "
          f"{os.path.getsize(ARCHIVE)} bytes")
    return 0


if __name__ == "__main__":
    sys.exit(main())
