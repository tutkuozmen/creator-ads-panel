"""Runs the panel on your own computer, with note saving.

    python3 serve.py        then open http://localhost:8765

Notes you add in an ad's details are written to data/notes.json and the page
is rebuilt. Listens on 127.0.0.1 only, so nothing outside this computer can
reach it. On GitHub Pages there is no server: notes stay in the visitor's browser.
"""
import json
import re
import subprocess
import sys
from datetime import date
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
NOTES = ROOT / "data" / "notes.json"
ADS = ROOT / "data" / "ads.json"
PORT = 8765


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/api/ping":
            return self._json(200, {"ok": True})
        return super().do_GET()

    def do_POST(self):
        if self.path != "/api/notes":
            return self._json(404, {"error": "not found"})
        length = int(self.headers.get("Content-Length") or 0)
        if length <= 0 or length > 20000:
            return self._json(400, {"error": "bad size"})
        try:
            body = json.loads(self.rfile.read(length))
        except ValueError:
            return self._json(400, {"error": "bad json"})

        notes_doc = json.loads(NOTES.read_text())
        ad_ids = {a["library_id"] for a in json.loads(ADS.read_text())["ads"]}
        lib = str(body.get("library_id", ""))
        role = body.get("role")
        text = str(body.get("text", "")).strip()
        if lib not in ad_ids:
            return self._json(400, {"error": "unknown ad"})
        if role not in notes_doc.get("roles", {}):
            return self._json(400, {"error": "unknown role"})
        if not text or len(text) > 2000:
            return self._json(400, {"error": "note is empty or too long"})

        nums = [int(n["id"][1:]) for n in notes_doc["notes"] if re.fullmatch(r"n\d+", str(n.get("id", "")))]
        note = {
            "id": f"n{(max(nums) + 1 if nums else 1):03d}",
            "library_id": lib,
            "role": role,
            "date": date.today().isoformat(),
            "text": text,
            "example": False,
            "status": "new",
            "outcome": None,
        }
        notes_doc["notes"].append(note)
        NOTES.write_text(json.dumps(notes_doc, ensure_ascii=False, indent=2) + "\n")
        subprocess.run([sys.executable, str(ROOT / "build.py")], capture_output=True)
        return self._json(201, note)


if __name__ == "__main__":
    print(f"Creator Ads Panel: http://localhost:{PORT}  (Ctrl+C to stop)")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
