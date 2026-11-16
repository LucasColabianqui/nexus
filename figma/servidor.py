"""Servidor local dos scripts do Nexus para o Figma.

Só responde em 127.0.0.1 e só para a página do Figma (CORS restrito).
  GET  /nx-fundacoes.js, /scripts/<nome>.js   -> entrega o script (a página faz fetch + eval)
  POST /capturas/<nome>.png                   -> grava a captura exportada pelo Figma
  POST /estado/<nome>.json                    -> grava a evidência devolvida por um script
Uso: python -I figma/servidor.py [porta]      (porta padrão 8765)
"""
import os
import re
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

BASE = os.path.dirname(os.path.abspath(__file__))
ORIGEM = "https://www.figma.com"
GET_OK = re.compile(r"^/(nx-fundacoes\.js|scripts/[A-Za-z0-9_-]+\.js)$")
POST_OK = re.compile(r"^/(capturas/[A-Za-z0-9_-]+\.png|estado/[A-Za-z0-9_-]+\.json)$")
LIMITE = 40 * 1024 * 1024


class Handler(BaseHTTPRequestHandler):
    def _fim(self, codigo, corpo=b"", tipo="text/plain; charset=utf-8"):
        self.send_response(codigo)
        self.send_header("Access-Control-Allow-Origin", ORIGEM)
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.send_header("Access-Control-Allow-Private-Network", "true")
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(corpo)))
        self.end_headers()
        if corpo:
            self.wfile.write(corpo)

    def do_OPTIONS(self):
        self._fim(204)

    def do_GET(self):
        caminho = self.path.split("?")[0]
        if not GET_OK.match(caminho):
            return self._fim(404, b"nao encontrado")
        arquivo = os.path.join(BASE, *caminho.strip("/").split("/"))
        if not os.path.isfile(arquivo):
            return self._fim(404, b"nao encontrado")
        with open(arquivo, "rb") as f:
            self._fim(200, f.read(), "text/javascript; charset=utf-8")

    def do_POST(self):
        caminho = self.path.split("?")[0]
        if not POST_OK.match(caminho):
            return self._fim(404, b"nao encontrado")
        tamanho = int(self.headers.get("Content-Length") or 0)
        if tamanho <= 0 or tamanho > LIMITE:
            return self._fim(413, b"tamanho invalido")
        dados = self.rfile.read(tamanho)
        arquivo = os.path.join(BASE, *caminho.strip("/").split("/"))
        os.makedirs(os.path.dirname(arquivo), exist_ok=True)
        with open(arquivo, "wb") as f:
            f.write(dados)
        self._fim(200, b'{"ok":true}', "application/json")

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    porta = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    srv = ThreadingHTTPServer(("127.0.0.1", porta), Handler)
    print(f"servindo {BASE} em http://127.0.0.1:{porta}", flush=True)
    srv.serve_forever()
