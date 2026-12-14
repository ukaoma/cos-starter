#!/usr/bin/env python3
"""Fill the release placeholders on the public pages in one step, then run the checks.

Written for the Control 0.5.474 / server 7.0.181 sweep (branch claude/gotcos-sweep-181).
The pages carry tokens only where the value is not known until the release is
published. Everything else on the branch is already true.

  {{CONTROL_VER}}    Control version on the appcast, e.g. 0.5.474
  {{CONTROL_PATCH}}  its last part, used in anchors (#release-474)
  {{CONTROL_BUILD}}  CFBundleVersion of the published build
  {{CONTROL_SHA}}    SHA-256 of the published versioned ZIP
  {{SERVER_VER}}     the server npm latest will carry, e.g. 7.0.181
  {{RELEASE_DATE}}   YYYY-MM-DD of the publish, in the docs badge comment
  {{GLASSES_HEY_VER}} the first COS Glasses build on Even Hub's PUBLIC channel
                     with the Set up Hey Even page. Omit it while that build is
                     beta only: the phone path is then taken out of the copy.

It also rewrites control/appcast.json's stable channel (version, build, url,
sha256, serverTarget, publishedAt, notes, whatsNew from the release's own
Resources/WhatsNew.json). The publisher notice and kill switch are kept.

Order at publish: GitHub release assets (versioned ZIP, latest alias, both
.sha256) are up, the server is on npm, then run this, review the diff, commit,
push, and move npm latest. check-version-drift.py compares the pages with npm
latest, so it passes only once latest is the server named here.

Example:
  python3 scripts/fill-release-placeholders.py \\
    --control-version 0.5.474 --control-build 529 \\
    --zip ~/path/COS-Control-macOS-arm64-0.5.474.zip \\
    --server-version 7.0.181 \\
    --whatsnew ~/cos-control-macos/Resources/WhatsNew.json \\
    --hub-public 6.12.696 --run-checks
"""
from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import pathlib
import re
import subprocess
import sys
import urllib.request

ROOT = pathlib.Path(__file__).resolve().parent.parent
FILES = ["docs/index.html", "control/index.html", "control/docs/index.html", "index.html", "llms.txt", "wizard/index.html"]
TOKEN_RE = re.compile(r"\{\{(CONTROL_VER|CONTROL_PATCH|CONTROL_BUILD|CONTROL_SHA|SERVER_VER|RELEASE_DATE|GLASSES_HEY_VER)\}\}")
VER_RE = re.compile(r"^\d+\.\d+\.\d+$")
NOTES = ("Make your own COS the Even AI agent with Hey Even, set it up from Settings on the Mac or in Control Web, "
         "and build Routines step by step. Meeting chat works while you record.")
# The values the branch filled from the 2026-12-14 check (hub_store.py status, Hub repo origin/main).
HUB_PUBLIC_ON_PAGES = "6.12.696"
PLANNED_CONTROL = "0.5.474"

# Sentences that only hold once the glasses Set up Hey Even page is public. Without
# --glasses-hey-even each is replaced as written here; every anchor must exist once.
GLASSES_PENDING = [
    ("docs/index.html",
     " The Set up Hey Even page needs COS Glasses {{GLASSES_HEY_VER}} or newer. The card and the page give you the same URL and token.",
     ""),
    ("docs/index.html",
     " Or on the phone, in COS Glasses {{GLASSES_HEY_VER}} or newer, open <strong>Settings</strong>, <strong>System</strong>, <strong>Set up Hey Even</strong>.",
     ""),
    ("wizard/index.html",
     " or in COS Glasses {{GLASSES_HEY_VER}} or newer from Settings, System, Set up Hey Even,",
     ""),
]


def die(msg: str) -> None:
    print(f"fill-release-placeholders: {msg}", file=sys.stderr)
    raise SystemExit(2)


def npm_tags() -> dict | None:
    try:
        with urllib.request.urlopen("https://registry.npmjs.org/@gotcos%2fglasses-server", timeout=20) as r:
            data = json.load(r)
        return {"tags": data.get("dist-tags", {}), "versions": set(data.get("versions", {}))}
    except Exception as e:  # network is a separate axis; say so, never guess
        print(f"  warning: npm registry not reachable ({e}); server publication NOT verified")
        return None


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--control-version", required=True)
    ap.add_argument("--control-build", required=True, type=int)
    sha = ap.add_mutually_exclusive_group(required=True)
    sha.add_argument("--control-sha", help="SHA-256 of the published versioned ZIP")
    sha.add_argument("--zip", type=pathlib.Path, help="the published versioned ZIP; its SHA-256 is computed")
    ap.add_argument("--server-version", required=True)
    ap.add_argument("--whatsnew", type=pathlib.Path, help="Resources/WhatsNew.json from the release build (required unless --skip-appcast)")
    ap.add_argument("--notes", default=NOTES, help="appcast one-line notes")
    ap.add_argument("--release-date", default=dt.date.today().isoformat())
    ap.add_argument("--published-at", default=dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"))
    ap.add_argument("--glasses-hey-even", help="first PUBLIC Even Hub COS Glasses build with Set up Hey Even")
    ap.add_argument("--hub-public", help="Even Hub public pointer now (hub_store.py status); must equal what the pages say")
    ap.add_argument("--skip-appcast", action="store_true")
    ap.add_argument("--dry-run", action="store_true", help="show what would change, write nothing")
    ap.add_argument("--run-checks", action="store_true")
    a = ap.parse_args()

    for label, v in (("--control-version", a.control_version), ("--server-version", a.server_version)):
        if not VER_RE.match(v):
            die(f"{label} {v!r} is not N.N.N")
    if a.glasses_hey_even and not VER_RE.match(a.glasses_hey_even):
        die("--glasses-hey-even is not N.N.N")
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", a.release_date):
        die("--release-date must be YYYY-MM-DD")

    if a.zip:
        if not a.zip.name == f"COS-Control-macOS-arm64-{a.control_version}.zip":
            die(f"--zip is {a.zip.name}; expected COS-Control-macOS-arm64-{a.control_version}.zip")
        control_sha = hashlib.sha256(a.zip.read_bytes()).hexdigest()
    else:
        control_sha = a.control_sha.lower()
    if not re.fullmatch(r"[0-9a-f]{64}", control_sha):
        die("the Control SHA-256 must be 64 hex characters")

    # --- external facts, stated rather than assumed
    if a.control_version != PLANNED_CONTROL:
        print(f"  warning: this branch was written for Control {PLANNED_CONTROL}. Its release notes say "
              f"'Includes 0.5.462 to 0.5.473'; re-read them for {a.control_version} before publishing.")
    npm = npm_tags()
    if npm is not None:
        if a.server_version not in npm["versions"]:
            print(f"  warning: server {a.server_version} is NOT on npm yet. Do not publish these pages until it is.")
        latest = npm["tags"].get("latest")
        if latest != a.server_version:
            print(f"  note: npm latest is {latest}; check-version-drift.py passes only once latest is {a.server_version}.")
    if a.hub_public is None:
        print(f"  warning: --hub-public not given. The pages say Even Hub public is {HUB_PUBLIC_ON_PAGES} "
              "(checked 2026-12-14). Re-run hub_store.py status before publishing.")
    elif a.hub_public != HUB_PUBLIC_ON_PAGES:
        die(f"Even Hub public is {a.hub_public} but the pages say {HUB_PUBLIC_ON_PAGES}. "
            "Update the glasses claims by anchor first (docs Covers, Updating, FAQ, wn-more, wizard, llms.txt, homepage).")

    values = {
        "CONTROL_VER": a.control_version,
        "CONTROL_PATCH": a.control_version.rsplit(".", 1)[-1],
        "CONTROL_BUILD": str(a.control_build),
        "CONTROL_SHA": control_sha,
        "SERVER_VER": a.server_version,
        "RELEASE_DATE": a.release_date,
    }
    if a.glasses_hey_even:
        values["GLASSES_HEY_VER"] = a.glasses_hey_even

    texts = {f: (ROOT / f).read_text(encoding="utf-8") for f in FILES}
    if not a.glasses_hey_even:
        for f, old, new in GLASSES_PENDING:
            n = texts[f].count(old)
            if n != 1:
                die(f"{f}: glasses-pending anchor found {n} times: {old[:70]!r}")
            texts[f] = texts[f].replace(old, new)
        print("  Set up Hey Even (COS Glasses) is not public: the phone path was left out of the copy.")

    counts = {}
    for f in FILES:
        def sub(m):
            counts[m.group(1)] = counts.get(m.group(1), 0) + 1
            return values[m.group(1)]
        texts[f] = TOKEN_RE.sub(sub, texts[f])
        left = re.findall(r"\{\{[A-Z_]+\}\}", texts[f])
        if left:
            die(f"{f}: placeholders left after the swap: {sorted(set(left))}")
    if not counts:
        die("no placeholders found; was this already run?")
    print("  filled: " + ", ".join(f"{k} x{v}" for k, v in sorted(counts.items())))

    appcast_path = ROOT / "control" / "appcast.json"
    appcast_text = None
    if not a.skip_appcast:
        if not a.whatsnew:
            die("--whatsnew is required to write the appcast (or pass --skip-appcast)")
        wn = json.loads(a.whatsnew.read_text(encoding="utf-8"))
        if wn.get("version") != a.control_version:
            die(f"{a.whatsnew} is What's New for {wn.get('version')}, not {a.control_version}")
        appcast = json.loads(appcast_path.read_text(encoding="utf-8"))
        stable = appcast["channels"]["stable"]
        stable.update({
            "version": a.control_version,
            "build": a.control_build,
            "url": f"https://github.com/ukaoma/cos-starter/releases/download/control-v{a.control_version}/COS-Control-macOS-arm64-{a.control_version}.zip",
            "sha256": control_sha,
            "serverTarget": a.server_version,
            "publishedAt": a.published_at,
            "notes": a.notes,
            "whatsNew": wn["whatsNew"],
        })
        appcast_text = json.dumps(appcast, indent=2, ensure_ascii=False) + "\n"
        json.loads(appcast_text)

    if a.dry_run:
        print("  dry run: nothing written")
        return 0
    for f, t in texts.items():
        (ROOT / f).write_text(t, encoding="utf-8")
    if appcast_text is not None:
        appcast_path.write_text(appcast_text, encoding="utf-8")
        print(f"  appcast stable -> {a.control_version} build {a.control_build}, serverTarget {a.server_version}")

    if not a.run_checks:
        print("  done. Run with --run-checks, or the Step 4 commands, before committing.")
        return 0
    return run_checks()


def run_checks() -> int:
    from html.parser import HTMLParser

    failed = []
    try:
        json.loads((ROOT / "control" / "appcast.json").read_text(encoding="utf-8"))
        print("  appcast JSON valid")
    except ValueError as e:
        failed.append(f"appcast JSON: {e}")

    class P(HTMLParser):
        def __init__(self):
            super().__init__()
            self.stack = []

        def handle_starttag(self, t, attrs):
            if t not in ("br", "img", "meta", "link", "input", "hr", "source", "path", "circle", "rect", "line"):
                self.stack.append(t)

        def handle_endtag(self, t):
            if self.stack and self.stack[-1] == t:
                self.stack.pop()

    for n in ["index.html", "control/index.html", "control/docs/index.html", "docs/index.html", "wizard/index.html"]:
        p = P()
        p.feed((ROOT / n).read_text(encoding="utf-8"))
        print(f"  {n}: unclosed={p.stack[:3] if p.stack else 'none'}")

    cmds = [
        [sys.executable, "scripts/test_check_version_drift.py"],
        [sys.executable, "scripts/check-version-drift.py"],
        ["node", "--test", "tests/ring-3d.test.cjs", "tests/docs-hud-paint.test.cjs", "tests/ring-sync.test.cjs",
         "tests/docs-control.test.cjs", "tests/docs-signals.test.cjs", "tests/pet-cast.test.cjs"],
    ]
    for cmd in cmds:
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True)
        tail = (r.stdout + r.stderr).strip().splitlines()[-6:]
        print(f"  $ {' '.join(cmd[1:] if cmd[0] == sys.executable else cmd)} -> exit {r.returncode}")
        for line in tail:
            print(f"      {line}")
        if r.returncode != 0:
            failed.append(" ".join(cmd))
    if failed:
        print("  FAILED: " + "; ".join(failed), file=sys.stderr)
        return 1
    print("  all checks passed")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
