#!/usr/bin/env python3
"""Our own simple drawings (one style), used until a photo exists: public/pictures/drawings/*.svg."""
from pathlib import Path

OUT = Path(__file__).resolve().parents[2] / "public" / "pictures" / "drawings"
INK, BG, WOOD, BLUE, RED, GREEN, YEL, WHITE = "#2b2f36", "#f4efe6", "#c58b55", "#5b8fd6", "#d9604f", "#6aa76a", "#f2c14e", "#ffffff"

def svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" stroke="{INK}" stroke-width="3" '
            f'stroke-linejoin="round" stroke-linecap="round"><rect width="120" height="120" rx="14" fill="{BG}" stroke="none"/>{body}</svg>\n')

def r(x, y, w, h, fill, rx=3): return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}"/>'
def c(x, y, rad, fill): return f'<circle cx="{x}" cy="{y}" r="{rad}" fill="{fill}"/>'
def p(d, fill="none"): return f'<path d="{d}" fill="{fill}"/>'

D = {
 "tisch": r(14,48,92,10,WOOD)+r(22,58,8,42,WOOD)+r(90,58,8,42,WOOD),
 "stuhl": r(36,16,10,86,WOOD)+r(36,62,50,10,WOOD)+r(76,72,10,30,WOOD)+r(46,24,8,28,WOOD),
 "lampe": p("M36 56 L48 22 H72 L84 56 Z",YEL)+p("M60 56 V98")+r(40,98,40,8,INK)+p("M30 70 L24 76 M90 70 L96 76"),
 "buch": p("M14 30 Q38 22 60 34 Q82 22 106 30 V92 Q82 84 60 96 Q38 84 14 92 Z",WHITE)+p("M60 34 V96")+p("M24 46 L48 50 M24 60 L48 64 M72 50 L96 46 M72 64 L96 60"),
 "auto": p("M14 80 V66 L28 62 L40 42 H80 L94 62 L106 66 V80 Z",RED)+p("M44 48 H58 V62 H34 Z",WHITE)+p("M64 48 H78 L88 62 H64 Z",WHITE)+c(36,82,11,INK)+c(86,82,11,INK),
 "handy": r(38,12,44,96,INK,8)+r(43,22,34,70,BLUE)+c(60,100,3,WHITE),
 "apfel": p("M60 40 C36 26 20 48 26 70 C32 96 48 106 60 96 C72 106 88 96 94 70 C100 48 84 26 60 40 Z",RED)+p("M60 40 Q58 26 66 16")+p("M66 26 Q80 14 88 24 Q78 34 66 26 Z",GREEN),
 "tuer": r(32,10,56,100,WOOD)+r(40,20,40,34,WOOD)+r(40,66,40,34,WOOD)+c(76,62,4,YEL),
 "haus": r(24,54,72,52,WHITE)+p("M14 58 L60 16 L106 58 Z",RED)+r(50,74,20,32,WOOD)+r(30,66,14,14,BLUE)+r(78,66,14,14,BLUE),
 "fenster": r(22,18,76,84,WOOD)+r(30,26,60,68,BLUE)+p("M60 26 V94 M30 60 H90"),
 "bett": r(10,58,100,30,BLUE)+r(10,34,10,70,WOOD)+r(100,58,10,46,WOOD)+r(22,46,28,16,WHITE,8),
 "glas": p("M38 24 H82 L76 102 H44 Z",WHITE)+p("M41 52 H79 L76 102 H44 Z",BLUE),
 "flasche": p("M50 12 H70 V34 Q84 44 84 58 V104 Q84 108 80 108 H40 Q36 108 36 104 V58 Q36 44 50 34 Z",BLUE)+r(36,62,48,24,WHITE)+r(48,8,24,8,RED),
 "kaffee": p("M26 50 H84 V76 Q84 100 55 100 Q26 100 26 76 Z",WHITE)+p("M84 56 Q106 56 100 72 Q96 82 82 80")+r(30,50,50,9,WOOD)+p("M44 38 q-7 -9 0 -18 M62 38 q-7 -9 0 -18")+p("M18 108 H94"),
 "tee": p("M26 48 H84 V74 Q84 100 55 100 Q26 100 26 74 Z",WHITE)+p("M84 54 Q106 54 100 70 Q96 80 82 78")+r(30,48,50,9,GREEN)+p("M62 52 Q92 24 96 44")+r(88,44,14,16,YEL),
 "milch": p("M38 40 L50 22 H74 L84 40 V104 H38 Z",WHITE)+p("M38 40 H84 M50 22 L62 40")+r(46,56,30,30,BLUE)+c(61,72,8,WHITE),
 "kuchen": p("M20 62 L92 40 L100 62 V92 H20 Z",YEL)+p("M20 62 H100")+p("M20 77 H100",RED)+c(84,34,8,RED),
 "kind": c(60,36,20,"#e8b98f")+p("M40 32 Q60 4 80 32",WOOD)+p("M40 66 H80 L86 96 H34 Z",YEL)+p("M48 96 V110 M72 96 V110 M40 70 L24 86 M80 70 L96 86")+c(53,36,2,INK)+c(67,36,2,INK)+p("M52 45 Q60 51 68 45"),
 "schwimmen": p("M0 74 q15 -10 30 0 t30 0 t30 0 t30 0 V120 H0 Z",BLUE)+c(76,54,12,"#e8b98f")+p("M20 70 Q44 36 68 62")+p("M10 92 q15 -10 30 0 t30 0 t30 0"),
 "lesen": c(60,28,16,"#e8b98f")+p("M36 52 H84 L90 108 H30 Z",GREEN)+p("M28 66 Q44 58 60 68 Q76 58 92 66 V94 Q76 86 60 96 Q44 86 28 94 Z",WHITE)+p("M60 68 V96"),
}

OUT.mkdir(parents=True, exist_ok=True)
for name, body in D.items():
    (OUT / f"{name}.svg").write_text(svg(body), encoding="utf-8")
print(len(D), "drawings")
