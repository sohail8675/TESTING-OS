#!/usr/bin/env python3
"""Static server for the 3D audit floor.

Serves vitrine/ at the origin root so the preview URL and a plain Chrome tab
both open the floor. Adds ES-module MIME types, no-store caching and headers
that allow iframe embedding.
"""
import os
import posixpath
import http.server
import socketserver

ROOT = os.path.dirname(os.path.abspath(__file__))
PORT = int(os.environ.get("PORT", "8080"))


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=ROOT, **kw)

    def end_headers(self):
        self.send_header("X-Frame-Options", "ALLOWALL")
        self.send_header("Content-Security-Policy", "frame-ancestors *")
        self.send_header("Cache-Control", "no-store, max-age=0")
        super().end_headers()

    def guess_type(self, path):
        ext = posixpath.splitext(path)[1].lower()
        if ext in (".js", ".mjs"):
            return "text/javascript"
        return super().guess_type(path)

    def log_message(self, fmt, *args):
        pass


socketserver.TCPServer.allow_reuse_address = True
with socketserver.ThreadingTCPServer(("0.0.0.0", PORT), Handler) as httpd:
    print(f"3D audit floor ready on 0.0.0.0:{PORT} (root {ROOT})", flush=True)
    httpd.serve_forever()
