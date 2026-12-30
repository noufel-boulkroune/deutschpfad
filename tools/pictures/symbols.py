# Copy the chosen Mulberry Symbols (CC BY-SA 4.0, (c) Steve Lee) and list them in pictures.json.
# usage: python3 -I tools/pictures/symbols.py <clone of github.com/mulberrysymbols/mulberry-symbols>
import json, shutil, sys, pathlib
MAP = """der Tisch=table|der Stuhl=chair|die Lampe=lamp|das Buch=read_book_,_to|das Auto=car|das Handy=mobile_phone|der Apfel=apple|die Tür=door|das Haus=house|das Fenster=window|das Bett=single_bed|das Glas=glass_,_drinking|die Flasche=milk_bottle|der Kaffee=coffee|der Tee=tea|die Milch=milk_carton|der Kuchen=cake|die Tasche=hand_bag|der Schlüssel=key_1|die Zeitung=newspaper|der Stift=pen|der Hund=dog|der Regenschirm=umbrella|das Brot=bread|das Fleisch=meat|das Hähnchen=chicken_leg|der Fisch=fish|die Suppe=soup|der Salat=salad|die Pommes=chips|die Banane=banana|die Tomate=tomato|die Kartoffel=potato|die Zwiebel=onion|der Käse=cheese|das Ei=egg|der Zucker=sugar_bowl|das Wasser=water|der Orangensaft=orange_juice|die Speisekarte=menu|die Nachspeise=dessert|die Toilette=toilet|die Treppe=stairs|der Kühlschrank=fridge|das Bad=bath|die Uhr=clock|der Vater=grandfather|das Frühstück=breakfast_1|das Mittagessen=lunch_1|das Abendessen=dinner|der Bruder=brother|die Schwester=sister|der Sohn=son|die Tochter=daughter|der Opa=grandfather|die Oma=grandmother|die Großeltern=grandparents|die Eltern=parents|die Familie=family|der Onkel=uncle_paternal|die Tante=aunt_paternal|der Arzt / die Ärztin=doctor_1a|der Lehrer / die Lehrerin=teacher_1a|der Koch / die Köchin=cook_chef_1a|der Mechaniker / die Mechanikerin=car_mechanic_1a|schwimmen=swim_,_to|lesen=read_,_to|schreiben=write_,_to|aufmachen=open_door_,_to|zumachen=close_door_,_to|sich setzen=sit_,_to|tanzen=dance_,_to|zeichnen=draw_,_to|kochen=cook_,_to|essen=eat_,_to|trinken=drink_,_to|aufstehen=get_up_,_to|duschen=shower_1_,_to|schlafen gehen=sleep_male_,_to|helfen=help_,_to|warten=wait_,_to|aufräumen=tidy_up_,_to|singen=sing_,_to|Auto fahren=drive_,_to|Gitarre spielen=guitar|Fußball spielen=dribble_football_,_to|Musik hören=music|reisen=travel|fotografieren=photographs|arbeiten=work_,_to|der Hunger=hungry|Hunger haben=hungry|Durst haben=thirsty|der Sommer=summer|der Winter=winter|der Frühling=spring|der Herbst=autumn|der Morgen=morning|die Nacht=night|der Geburtstag=birthday_cake|das Datum=calendar|links=left|rechts=right|Hallo!=hello|alt=old_person_1|Algerien=country_Algeria"""
src = pathlib.Path(sys.argv[1]) / "EN"
root = pathlib.Path(__file__).resolve().parents[2]
out = root / "public/pictures/symbols"
out.mkdir(parents=True, exist_ok=True)
path = root / "src/content/pictures.json"
data = json.loads(path.read_text())
words = data["words"]
for pair in MAP.split("|"):
    de, name = pair.split("=")
    if de == "der Vater":
        continue  # no father symbol: better none than a grandfather
    f = src / f"{name}.svg"
    if not f.exists():
        print("missing", de, name); continue
    slug = name.replace("_,_to", "").lower().replace("_", "-")
    shutil.copyfile(f, out / f"{slug}.svg")
    words.setdefault(de, {})["symbol"] = slug
lines = ",\n".join(f"    {json.dumps(k, ensure_ascii=False)}: {json.dumps(v, ensure_ascii=False)}" for k, v in words.items())
path.write_text('{\n  "_comment": "Word → picture. `symbol` = Mulberry Symbols (tools/pictures/symbols.py), `drawing` = ours (draw.py); `npm run pictures` adds `photo` + `credit` for words with `wiki`.",\n  "words": {\n' + lines + '\n  }\n}\n')
print(len(words), "words", len(list(out.iterdir())), "files")
