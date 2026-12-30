# Build the word pictures from Microsoft Fluent Emoji 3D (MIT) and list them in pictures.json.
# usage: python3 -I tools/pictures/fluent.py <clone of github.com/microsoft/fluentui-emoji>   (needs Pillow)
# A word gets a picture only when it shows that word unambiguously; otherwise none.
import json, pathlib, shutil, sys
from PIL import Image

MAP = """der Stuhl=Chair|das Buch=Green book|das Auto=Automobile|das Handy=Mobile phone|der Apfel=Red apple|die Tür=Door|das Haus=House|das Fenster=Window|das Bett=Bed|das Glas=Tumbler glass|der Kaffee=Hot beverage|der Tee=Teacup without handle|die Milch=Glass of milk|der Kuchen=Shortcake|das Kind=Child|die Tasche=Handbag|der Schlüssel=Key|die Zeitung=Newspaper|der Stift=Pen|der Hund=Dog|der Regenschirm=Umbrella|das Brot=Bread|das Fleisch=Cut of meat|das Hähnchen=Poultry leg|der Fisch=Fish|die Suppe=Pot of food|der Salat=Green salad|die Pommes=French fries|die Banane=Banana|die Tomate=Tomato|die Kartoffel=Potato|die Zwiebel=Onion|der Käse=Cheese wedge|das Ei=Egg|das Wasser=Droplet|die Nachspeise=Custard|die Toilette=Toilet|das Bad=Bathtub|die Uhr=Mantelpiece clock|das Frühstück=Croissant|das Mittagessen=Fork and knife with plate|der Bruder=Boy|die Schwester=Girl|der Opa=Old man|die Oma=Old woman|der Arzt / die Ärztin=Health worker|der Lehrer / die Lehrerin=Teacher|der Koch / die Köchin=Cook|der Mechaniker / die Mechanikerin=Mechanic|schwimmen=Person swimming|lesen=Open book|schreiben=Writing hand|tanzen=Woman dancing|zeichnen=Artist palette|kochen=Cooking|essen=Fork and knife|trinken=Cup with straw|aufstehen=Alarm clock|duschen=Shower|schlafen gehen=Person in bed|helfen=Handshake|warten=Hourglass not done|aufräumen=Broom|singen=Microphone|Auto fahren=Oncoming automobile|Gitarre spielen=Guitar|Fußball spielen=Soccer ball|Musik hören=Headphone|reisen=Luggage|fotografieren=Camera with flash|arbeiten=Laptop|der Sommer=Sun|der Winter=Snowflake|der Frühling=Tulip|der Herbst=Fallen leaf|der Morgen=Sunrise|die Nacht=Crescent moon|der Geburtstag=Birthday cake|das Datum=Calendar|links=Left arrow|rechts=Right arrow|Hallo!=Waving hand|die Butter=Butter|die Orange=Tangerine|der Reis=Cooked rice|die Nudeln=Spaghetti|das Gemüse=Broccoli|das Obst=Grapes|das Salz=Salt|der Saft=Beverage box|das Sofa=|die Dusche=Shower|der Spiegel=Mirror|das Auge=Eye|das Ohr=Ear|die Nase=Nose|der Mund=Mouth|der Zahn=Tooth|der Fuß=Foot|das Bein=Leg|die Zunge=Tongue|das Herz=Red heart|die Tablette=Pill|der Arzt=Health worker|die Hose=Jeans|das T-Shirt=T-shirt|der Mantel=Coat|das Kleid=Dress|die Socken=Socks|die Bluse=Womans clothes|der Schal=Scarf|die Handschuhe=Gloves|der Hut=Top hat|die Stiefel=Womans boot|die Stadt=Cityscape|der Bahnhof=Station|der Bus=Bus|der Zug=Train|die U-Bahn=Metro|das Fahrrad=Bicycle|das Taxi=Taxi|das Flugzeug=Airplane|die Haltestelle=Bus stop|das Krankenhaus=Hospital|die Bank=Bank|die Post=Post office|der Supermarkt=Shopping cart|die Schule=School|das Hotel=Hotel|der Park=National park|die Sonne=Sun|der Regen=Cloud with rain|der Schnee=Cloud with snow|der Wind=Wind face|die Wolke=Cloud|das Gewitter=Cloud with lightning and rain|der Nebel=Fog|das Heft=Notebook|der Kugelschreiber=Pen|das Papier=Page facing up|der Computer=Desktop computer|das Geld=Euro banknote|der Brief=Envelope|das Foto=Framed picture|die Brille=Glasses|der Ausweis=Identification card|die Fahrkarte=Ticket|das Wörterbuch=Books|der Euro=Euro banknote|die Packung=Package|die Quittung=Receipt|das Büro=Office building|die Musik=Musical notes|der Film=Clapper board|das Spiel=Video game|der Urlaub=Beach with umbrella|das Meer=Water wave|der Berg=Mountain|das Baby=Baby|der Junge=Boy|das Mädchen=Girl|das Restaurant=Fork and knife with plate|die Rechnung=Receipt|der Markt=Convenience store|der Fußball=Soccer ball|die Adresse=Round pushpin|die Straße=Motorway|die Kaffeetasse=Hot beverage|das Schulbuch=Books|das Dach=House with garden|die Frage=|der Balkon=|die Küche=|das Wohnzimmer=Couch and lamp|das Schlafzimmer=|das Badezimmer=|der Garten=Potted plant|die Arbeit=Briefcase|die Prüfung=Memo|der Termin=Spiral calendar|das Wetter=Sun behind cloud"""

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = pathlib.Path(sys.argv[1]) / "assets"
OUT = ROOT / "public/pictures/icons"
DATA = ROOT / "src/content/pictures.json"

def render(asset):
    for folder in (SRC / asset / "3D", SRC / asset / "Default/3D"):
        found = sorted(folder.glob("*.png"))
        if found:
            return found[0]
    return None

# decorative art used by the interface (not words)
UI = {"books": "Books", "wave": "Waving hand", "mic": "Studio microphone", "headphone": "Headphone", "party": "Party popper", "trophy": "Trophy", "locked": "Locked", "rocket": "Rocket", "cap": "Graduation cap", "speech": "Speech balloon"}
art = ROOT / "public/pictures/ui"
shutil.rmtree(art, ignore_errors=True)
art.mkdir(parents=True)
for name, asset in UI.items():
    Image.open(render(asset)).convert("RGBA").resize((192, 192), Image.LANCZOS).save(art / f"{name}.webp", quality=90, method=6)

data = json.loads(DATA.read_text())
old = data["words"]
shutil.rmtree(OUT, ignore_errors=True)
OUT.mkdir(parents=True)
words = {}
for pair in MAP.split("|"):
    de, asset = pair.split("=")
    if not asset:
        continue
    png = render(asset)
    if not png:
        print("missing", de, asset)
        continue
    slug = asset.lower().replace(" ", "-")
    Image.open(png).convert("RGBA").resize((192, 192), Image.LANCZOS).save(OUT / f"{slug}.webp", quality=88, method=6)
    words[de] = {"icon": slug}
    for k in ("wiki", "photo", "credit"):  # keep the optional photo settings
        if k in old.get(de, {}):
            words[de][k] = old[de][k]
shutil.copyfile(SRC.parent / "LICENSE", OUT / "LICENSE.txt")
data["words"] = words
DATA.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n")
print(len(words), "words,", len(list(OUT.glob("*.webp"))), "pictures")
