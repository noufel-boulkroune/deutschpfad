# Converts the teacher's documents into private/class-private.js (plain, for your own copy)
# Usage: python3 tools/make_private.py /Users/mac/Downloads/GR private/class-private.js
import json, base64, sys, os, io, mammoth
from PIL import Image
SRC = sys.argv[1]; OUT = sys.argv[2]
# Class video share links are PRIVATE: they live in private/videos.json (git-ignored),
# e.g. {"s1": "https://www.awesomescreenshot.com/video/<id>?key=<key>", ...}. Never put them in this file.
VIDEOS_FILE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "private", "videos.json")
videos = json.load(open(VIDEOS_FILE, encoding="utf-8"))
docs = {
 "s1": [("Stunde 1 — Notizen", "stunde A1 1.docx")],
 "s2": [("Stunde 2 — Notizen", "stunde 2 A1.docx"), ("Übungen A1.1 (Zahlen, formell/informell)", "Übungen A1.1.docx")],
 "s3": [("Stunde 3 — Notizen", "stunde 3 A1.docx"), ("Hausaufgaben Sitzung 3", "Hausaufgaben sitzung 3.docx")],
 "s4": [("Stunde 4 — Notizen", "Stunde 4 A1.1.docx")],
 "s5": [("Stunde 5 — Notizen", "Stunde 5 A1.1.docx"), ("Übungen: Im Café", "Übungen تمارين (1)cafe.docx")],
 "s6": [("Stunde 6 — Notizen", "Stunde 6 A1.1.docx")],
 "s7": [("Stunde 7 — Notizen", "studio 7 A1.1.docx")],
 "s8": [("Stunde 8 — Notizen", "Stunde 8A1.1.docx"), ("Übungen: Negation", "Übungen Negation.docx")],
 "s9": [("Stunde 9 — Notizen", "stunde 9 A1.1.docx"), ("Übungen: Wohnung", "Übungen wohnung.docx")],
 "rev": [("Revision A1.1", "revision A1.1.docx")],
}
images = {"s1": [("Bitte — 5 Bedeutungen", "photo_5778521959107858926_y.jpg")], "s4": [("Arbeitsblatt: Verben im Präsens", "photo_5771723038763192680_y.jpg")]}

def shrink(data, maxw=900):
    im = Image.open(io.BytesIO(data)).convert("RGB")
    if im.width > maxw: im = im.resize((maxw, int(im.height * maxw / im.width)))
    b = io.BytesIO(); im.save(b, "JPEG", quality=78); return "data:image/jpeg;base64," + base64.b64encode(b.getvalue()).decode()

def conv_image(image):
    with image.open() as f: return {"src": shrink(f.read())}

out = {"videos": videos, "notes": {}}
for unit, items in docs.items():
    parts = []
    for title, fn in items:
        with open(os.path.join(SRC, fn), "rb") as f:
            html = mammoth.convert_to_html(f, convert_image=mammoth.images.img_element(conv_image)).value
        parts.append({"title": title, "html": html})
    for title, fn in images.get(unit, []):
        with open(os.path.join(SRC, fn), "rb") as f:
            parts.append({"title": title, "html": f'<img alt="{title}" src="{shrink(f.read(), 1000)}">'})
    out["notes"][unit] = parts
js = "/* PRIVATE — class videos and teacher's notes. Do not publish this file. */\nwindow.CLASS = " + json.dumps(out, ensure_ascii=False) + ";\n"
open(OUT, "w").write(js.replace("</", "<\\/"))
print("written", OUT, len(js)//1024, "KB")
