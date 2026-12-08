"""Bangun public/index.html dari src/ (data soal + template + gambar).
Jalankan:  python3 build.py
"""
import json, sys, pathlib
ROOT = pathlib.Path(__file__).parent
sys.path.insert(0, str(ROOT / "src"))
from data import *  # noqa

D = {
    "e13": dict(title="[E13] Transport Layer",
                subtitle="Multiplexing, UDP, Reliable Data Transfer, Go-Back-N & Selective Repeat",
                sections=[[k, v] for k, v in E13_SECTIONS.items()], questions=E13),
    "tcp": dict(title="Transport Layer: TCP",
                subtitle="TCP, Flow Control, Connection Management, Congestion Control, QUIC",
                sections=[[k, v] for k, v in TCP_SECTIONS.items()], questions=TCP),
}
imgs = json.loads((ROOT / "src/imgs.json").read_text())
t = (ROOT / "src/template.html").read_text()
t = t.replace("__DATA__", json.dumps(D, ensure_ascii=False)).replace("__IMGS__", json.dumps(imgs))
out = ROOT / "public/index.html"
out.write_text(t)
print(f"OK -> {out} ({len(t)//1024} KB, E13={len(E13)} soal, TCP={len(TCP)} soal)")
