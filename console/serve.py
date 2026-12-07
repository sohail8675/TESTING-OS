#!/usr/bin/env python3
"""Static server for the AIAD console (serves console/ at the origin root)."""
import os, posixpath, http.server, socketserver

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "8090"))

class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)
    def end_headers(self):
        self.send_header("X-Frame-Options", "ALLOWALL")
        self.send_header("Content-Security-Policy", "frame-ancestors *")
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()
    def guess_type(self, path):
        if posixpath.splitext(path)[1].lower() in (".js", ".mjs"):
            return "text/javascript"
        return super().guess_type(path)
    def log_message(self, *a):
        pass

socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("0.0.0.0", PORT), Handler) as s:
    print(f"console ready on 0.0.0.0:{PORT} (root {ROOT})", flush=True)
    s.serve_forever()
