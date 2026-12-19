"""All file paths are relative to this repository."""

import os, json, hashlib, base64, urllib.request, sys, subprocess
from pathlib import Path

os.chdir(Path(__file__).resolve().parent)
config = json.loads(Path("project.json").read_text())


def fetch():
    for file, entry in config["sources"].items():
        p = Path("data") / file
        p.parent.mkdir(parents=True, exist_ok=True)
        if not p.exists():
            try:
                urllib.request.urlretrieve(entry["url"], p)
            except Exception as exc:
                if p.exists():
                    p.unlink()
                if entry.get("optional"):
                    print("Optional artifact unavailable:", file, exc)
                    continue
                raise
        with p.open("rb") as f:
            if hashlib.file_digest(f, "sha256").hexdigest() != entry["sha256"]:
                raise ValueError("Source changed: " + file)


def build(metrics, data):
    def read(file):
        return Path("frontend", file).read_text(encoding="utf8")

    name = config["name"]
    payload = json.dumps(
        dict(metrics=metrics, **data), allow_nan=False, separators=(",", ":")
    ).replace("</", "<\\/")
    font = base64.b64encode(Path("frontend/manrope.woff2").read_bytes()).decode()
    out = f"""<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{name} · Henry Le</title><meta name="description" content="{config['description']}"><meta name="author" content="Henry Le"><meta property="og:image" content="https://henryledsai.github.io/{name}/cover.png"><link rel="icon" href="data:,">
<style>/*{read('manrope.txt')}*/
@font-face{{font-family:Manrope;src:url(data:font/woff2;base64,{font})}}:root{{--c:{config['color']}}}{read('style.css')}</style>
<header><div class="head"><div class="brand"><svg viewBox="0 0 36 36" aria-hidden="true"><rect width="36" height="36" rx="10" fill="var(--c)"/><path d="{config['logo']}" fill="none" stroke="white" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>{name}</div>
<nav id="nav"></nav><div class="tools"><span>Henry Le</span><button id="lang">EN</button></div></div></header>
<main id="app"></main><footer><b>Henry Le · {name}</b><span>{config['source']}</span><a href="https://github.com/henryledsai/{name}">GitHub ↗</a></footer>
<script>const D={payload};
{read('dashboard.js')}
{read('common.js')}</script></html>"""
    for folder in ["docs", "dist"]:
        Path(folder).mkdir(exist_ok=True)
        Path(folder, "index.html").write_text(out, encoding="utf8")


def export(m, d):
    Path("reports").mkdir(exist_ok=True)
    Path("reports/metrics.json").write_text(json.dumps(m, indent=2, allow_nan=False))
    if config["name"] == "SignalWatch":
        state = {k: d[k] for k in ["expected", "mad", "start"]}
        state["limit"] = m["methods"]["MAD"]["limit"]
        Path("reports/state.json").write_text(json.dumps(state))
    build(m, d)


if __name__ == "__main__":
    cmd = sys.argv[1] if len(sys.argv) > 1 else "all"
    if cmd == "setup":
        subprocess.check_call(
            [sys.executable, "-m", "pip", "install", "-r", "requirements.txt"]
        )
    elif cmd == "demo":
        subprocess.call(
            [
                sys.executable,
                "-m",
                "http.server",
                "8044",
                "--bind",
                "127.0.0.1",
                "--directory",
                "docs",
            ]
        )
    elif cmd == "test":
        subprocess.check_call([sys.executable, "-m", "pytest", "-q"])
    elif cmd in ["data", "all", "analyze", "train", "evaluate", "build"]:
        fetch()
        if cmd != "data":
            from python.analysis import run

            Path("reports").mkdir(exist_ok=True)
            export(*run())
            if cmd == "all":
                subprocess.check_call([sys.executable, "-m", "pytest", "-q"])
    else:
        raise SystemExit("Use setup/data/all/analyze/evaluate/build/test/demo")
