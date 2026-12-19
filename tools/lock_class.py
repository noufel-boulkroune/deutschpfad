"""Encrypt private/class-private.js -> public/class-locked.js with a class code.

Usage:  python3 tools/lock_class.py "your-class-code"
The public site includes public/class-locked.js safely: without the code,
the videos and teacher's notes cannot be read. Needs: pip install cryptography
"""
import sys, json, os, base64, re
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC
from cryptography.hazmat.primitives import hashes

code = sys.argv[1].strip()
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = open(os.path.join(root, "private", "class-private.js"), encoding="utf-8").read()
data = json.loads(re.search(r"window\.CLASS = (.*);\s*$", src, re.S).group(1).replace("<\\/", "</"))
salt, iv, it = os.urandom(16), os.urandom(12), 200000
key = PBKDF2HMAC(algorithm=hashes.SHA256(), length=32, salt=salt, iterations=it).derive(code.encode())
ct = AESGCM(key).encrypt(iv, json.dumps(data, ensure_ascii=False).encode(), None)
units = sorted(set(data["videos"]) | set(data["notes"]))
e = lambda b: base64.b64encode(b).decode()
out = {"salt": e(salt), "iv": e(iv), "iter": it, "units": units, "data": e(ct)}
open(os.path.join(root, "public", "class-locked.js"), "w").write("/* Encrypted class materials. Unlock in the app with the class code. */\nwindow.CLASS_LOCKED = " + json.dumps(out) + ";\n")
print("Wrote public/class-locked.js for units:", ", ".join(units))
