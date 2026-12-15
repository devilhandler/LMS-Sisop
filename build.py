"""Bangun public/index.html dari src/ (data soal + template + gambar).
Jalankan:  python3 build.py
"""
import json, sys, pathlib
ROOT = pathlib.Path(__file__).parent
sys.path.insert(0, str(ROOT / "src"))
from data import *  # noqa
from eas_bank import *  # noqa

# Urutan di sini = urutan di menu / beranda. Tambah kuis baru: bikin list soal di src/data.py,
# tambahkan entri di D (id kuis = awalan kunci gambar di imgs.json, mis. "net1" -> net11, net12, ...).
D = {
    "net1": dict(title="Computer Networking Introduction (Part 1)",
                 subtitle="Network edge, access networks, network core, ISP hierarchy, switching & multiplexing",
                 nav="Kuis Networking", navSub="Computer Networking Part 1", tab="Networking P1",
                 module="ch1",
                 sections=[[k, v] for k, v in NET_SECTIONS.items()], questions=NET),
    "net2": dict(title="Computer Networking Introduction (Part 2)",
                 subtitle="Delay, loss & throughput, protocol layers & encapsulation, network security, core calculations",
                 nav="Kuis Networking 2", navSub="Computer Networking Part 2", tab="Networking P2",
                 module="ch1",
                 sections=[[k, v] for k, v in NET2_SECTIONS.items()], questions=NET2),
    "app2": dict(title="Application Layer (Part 2)",
                 subtitle="DNS, video streaming & CDN, P2P (BitTorrent), socket programming (UDP & TCP)",
                 nav="Kuis Application Layer 2", navSub="Application Layer Part 2", tab="Application P2",
                 module="ch2",
                 sections=[[k, v] for k, v in APP2_SECTIONS.items()], questions=APP2),
    "e13": dict(title="[E13] Transport Layer",
                subtitle="Multiplexing, UDP, Reliable Data Transfer, Go-Back-N & Selective Repeat",
                nav="Kuis E13", navSub="Transport Layer", tab="Kuis E13",
                sections=[[k, v] for k, v in E13_SECTIONS.items()], questions=E13),
    "tcp": dict(title="Transport Layer: TCP",
                subtitle="TCP, Flow Control, Connection Management, Congestion Control, QUIC",
                nav="Kuis TCP", navSub="TCP & Congestion", tab="Kuis TCP",
                sections=[[k, v] for k, v in TCP_SECTIONS.items()], questions=TCP),
    # ---- Prediksi EAS (group="eas" -> tampil di grup sendiri di sidebar & beranda)
    "eas1": dict(title="Prediksi EAS · Bab 1: Computer Networks and the Internet",
                 subtitle="Network edge & access, physical media, switching, struktur Internet, delay/loss/throughput, layering, security, sejarah",
                 nav="EAS Bab 1", navSub="Chapter 1", tab="EAS Bab 1", group="eas",
                 module="ch1",
                 sections=[[k, v] for k, v in EAS1_SECTIONS.items()], questions=EAS1),
    "eas2": dict(title="Prediksi EAS · Bab 2: Application Layer",
                 subtitle="Prinsip aplikasi, HTTP & cookies & caching, HTTP/2–3 & QUIC, e-mail, DNS, video streaming & CDN, socket",
                 nav="EAS Bab 2", navSub="Chapter 2", tab="EAS Bab 2", group="eas",
                 module="ch2",
                 sections=[[k, v] for k, v in EAS2_SECTIONS.items()], questions=EAS2),
    "eas3": dict(title="Prediksi EAS · Bab 3: Transport Layer",
                 subtitle="Mux/demux & UDP, rdt, Go-Back-N & Selective Repeat, TCP (seq/ACK, RTT, flow control, handshake), congestion control, QUIC",
                 nav="EAS Bab 3", navSub="Chapter 3", tab="EAS Bab 3", group="eas",
                 module="ch3",
                 sections=[[k, v] for k, v in EAS3_SECTIONS.items()], questions=EAS3),
    "eas": dict(title="Prediksi EAS · Campuran Bab 1 & 2",
                subtitle="Latihan campuran dari modul Chapter 1 & 2: hitungan delay/throughput, HTTP & caching, e-mail, DNS, CDN, socket, plus uraian",
                nav="EAS Campuran", navSub="Chapter 1 & 2", tab="EAS Campuran", group="eas",
                module="ch1", modmap=[[1, "ch1"], [16, "ch2"]],
                sections=[[k, v] for k, v in EAS_SECTIONS.items()], questions=EAS),
}

# Modul PDF: taruh file di public/modul/ lalu tambahkan entri di sini.
# drive = ID file Google Drive (dari link drive.google.com/file/d/<ID>/view, dibagikan "Siapa saja yang memiliki link").
#         Kosong = penampil Google memakai URL PDF di situs ini.
MODULES = [
    dict(id="ch1", title="Chapter 1 · Computer Networks and the Internet",
         desc="Slide Kurose & Ross (v9.0): Internet, network edge, access networks, network core, delay/loss/throughput, protocol layers, security.",
         file="modul/Chapter_1_v9.0.pdf", drive="1X8uxewVhqTGVMAESpzs9sEt96ow84O9R", pages=302, quizzes=[["net1", "Kuis Part 1"], ["net2", "Kuis Part 2"]]),
    dict(id="ch2", title="Chapter 2 · Application Layer",
         desc="Slide Kurose & Ross (v9.0): Web & HTTP, email, DNS, P2P, video streaming & CDN, socket programming. Kuis Part 1 menyusul.",
         file="modul/Chapter_2_v9.0.pdf", drive="1-l_pT041SehB82PJ1C61pOOtfgHe6P2m", pages=476, quizzes=[["app2", "Kuis Part 2"]]),
    dict(id="ch3", title="Chapter 3 · Transport Layer",
         desc="Slide Kurose & Ross (v9.0): multiplexing, UDP, reliable data transfer, TCP, congestion control, QUIC.",
         file="modul/Chapter_3_v9.0.pdf", drive="", pages=152, quizzes=[["eas3", "Prediksi EAS Bab 3"]]),
]

imgs = json.loads((ROOT / "src/imgs.json").read_text())
t = (ROOT / "src/template.html").read_text()
t = (t.replace("__DATA__", json.dumps(D, ensure_ascii=False))
      .replace("__IMGS__", json.dumps(imgs))
      .replace("__MODULES__", json.dumps(MODULES, ensure_ascii=False)))
out = ROOT / "public/index.html"
out.write_text(t)
print(f"OK -> {out} ({len(t)//1024} KB) | " + ", ".join(f"{k}={len(v['questions'])} soal" for k, v in D.items()))
