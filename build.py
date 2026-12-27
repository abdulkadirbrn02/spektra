"""Spektra'yı tek dosyaya paketler. Yalnızca Python 3.9+ standart kütüphanesi gerekir."""
import argparse
import base64
import gzip
import http.server
import webbrowser
from pathlib import Path

ROOT = Path(__file__).resolve().parent
BLOBS = {
    "lib": "vision_bundle.mjs",
    "loader": "vision_wasm_internal.js",
    "wasm": "vision_wasm_internal.wasm",
    "face": "face.task",
    "hand": "hand.task",
    "skull": "skull.bin",
}


def encode(path, compress=False):
    data = path.read_bytes()
    if compress:
        data = gzip.compress(data, compresslevel=3, mtime=0)
    return base64.b64encode(data).decode("ascii")


def build():
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    for pattern in ("*.js", "*.css", "fonts/*.txt", "assets/*.txt", "assets/*.json"):
        for path in ROOT.glob(pattern):
            name = path.relative_to(ROOT).as_posix()
            html = html.replace("@@" + name + "@@", path.read_text(encoding="utf-8"))
    for path in [*ROOT.glob("fonts/*.woff2"), ROOT / "assets/demo.jpg"]:
        html = html.replace("@@" + path.name + "@@", encode(path))
    tags = []
    for key, filename in BLOBS.items():
        data = encode(ROOT / "assets" / filename, compress=key != "skull")
        tags.append(f'<script id="asset-{key}" type="application/octet-stream">{data}</script>')
    html = html.replace("@@ASSETS@@", "\n".join(tags))
    if "@@" in html:
        raise ValueError("Şablonda doldurulmamış bir alan kaldı.")
    return html.encode("utf-8")


def serve(data):
    # Kaynak klasörünü açmadan yalnızca oluşturulan sayfayı sun.
    class LocalPage(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path.split("?")[0] not in ("/", "/Spektra.html"):
                self.send_error(404)
                return
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), LocalPage) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"{url} adresi açılıyor. Kapatmak için Ctrl+C.", flush=True)
        webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--serve", action="store_true", help="Yerel tarayıcıda aç")
    options = parser.parse_args()
    page = build()
    destination = ROOT / "Spektra.html"
    destination.write_bytes(page)
    print(f"{destination.name} hazır ({len(page) / 1048576:.1f} MiB).")
    if options.serve:
        serve(page)
