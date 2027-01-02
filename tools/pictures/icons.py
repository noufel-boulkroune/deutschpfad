# Word pictures: plain one-colour line icons from Phosphor (MIT), listed in pictures.json.
# usage: python3 -I tools/pictures/icons.py <unpacked @phosphor-icons/core package>
# A word gets a picture only when the icon shows that word unambiguously; otherwise none.
import json, pathlib, shutil, sys

MAP = """der Stuhl=chair|das Buch=book|das Auto=car|das Handy=device-mobile|die Tür=door|das Haus=house|das Bett=bed|der Kaffee=coffee|das Brot=bread|das Ei=egg|der Fisch=fish|das Wasser=drop|der Käse=cheese|die Tasche=handbag|der Schlüssel=key|die Zeitung=newspaper|der Stift=pen|der Hund=dog|der Regenschirm=umbrella|die Toilette=toilet|das Bad=bathtub|die Dusche=shower|die Uhr=clock|die Suppe=bowl-steam|die Pommes=|die Zwiebel=|die Kartoffel=|das Sofa=couch|lesen=book-open|schreiben=pencil-line|kochen=cooking-pot|essen=fork-knife|trinken=pint-glass|aufstehen=alarm|helfen=handshake|warten=hourglass|aufräumen=broom|singen=microphone-stage|Gitarre spielen=guitar|Fußball spielen=soccer-ball|Musik hören=headphones|reisen=suitcase-rolling|fotografieren=camera|arbeiten=laptop|schwimmen=person-simple-swim|zeichnen=palette|der Sommer=sun|der Winter=snowflake|der Frühling=flower-tulip|der Herbst=leaf|der Morgen=sun-horizon|die Nacht=moon|der Geburtstag=cake|das Datum=calendar-blank|links=arrow-left|rechts=arrow-right|Hallo!=hand-waving|das Auge=eye|das Ohr=ear|der Zahn=tooth|das Herz=heart|die Tablette=pill|die Hose=pants|das T-Shirt=t-shirt|das Kleid=dress|die Stiefel=boot|die Stadt=city|der Bus=bus|der Zug=train|die U-Bahn=subway|das Fahrrad=bicycle|das Taxi=taxi|das Flugzeug=airplane|das Krankenhaus=hospital|die Bank=bank|der Supermarkt=shopping-cart|die Schule=graduation-cap|der Park=park|die Sonne=sun|der Regen=cloud-rain|der Schnee=cloud-snow|der Wind=wind|die Wolke=cloud|das Gewitter=cloud-lightning|das Heft=notebook|das Papier=file|der Computer=desktop|das Geld=money|der Brief=envelope|das Foto=image|die Brille=eyeglasses|der Ausweis=identification-card|die Fahrkarte=ticket|das Wörterbuch=books|der Euro=currency-eur|die Packung=package|die Quittung=receipt|die Rechnung=invoice|das Büro=buildings|die Musik=music-notes|der Film=film-slate|das Spiel=game-controller|der Urlaub=island|das Meer=waves|der Berg=mountains|das Baby=baby|der Fußball=soccer-ball|die Adresse=map-pin|die Arbeit=briefcase|der Termin=calendar-check|die Prüfung=exam|das Wetter=cloud-sun"""

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = pathlib.Path(sys.argv[1])
OUT = ROOT / "public/pictures/icons"
DATA = ROOT / "src/content/pictures.json"

shutil.rmtree(OUT, ignore_errors=True)
OUT.mkdir(parents=True)
words = {}
for pair in MAP.split("|"):
    de, name = pair.split("=")
    if not name:
        continue
    svg = SRC / "assets/regular" / f"{name}.svg"
    if not svg.exists():
        print("missing", de, name)
        continue
    shutil.copyfile(svg, OUT / svg.name)
    words[de] = {"icon": name}
shutil.copyfile(SRC / "LICENSE", OUT / "LICENSE.txt")
data = json.loads(DATA.read_text())
data["words"] = words
DATA.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
print(len(words), "words,", len(list(OUT.glob("*.svg"))), "pictures")
