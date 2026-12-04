#!/usr/bin/env python3
"""Genera los iconos de Mi iA desde los 3 diseños de icons/src/.

- burbuja (robot blanco con antenas de color) es el icono por defecto:
  sus archivos también se copian a la raíz de icons/ (icon-192.png, etc.).
- neon y clasico se pueden elegir en Conexiones → Icono de la app.
Cada diseño queda en icons/<id>/ con todos los tamaños y su manifest-<id>.json.
"""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "icons"
DEFAULT = "burbuja"
IDS = ["burbuja", "neon", "clasico"]
BG = (0, 0, 0)
SIZES = (16, 32, 48, 64, 72, 96, 144, 192, 256, 384, 512)


def build(name, out):
    art = Image.open(ICONS / "src" / f"{name}.png").convert("RGB")
    out.mkdir(parents=True, exist_ok=True)
    res = lambda s: art.resize((s, s), Image.Resampling.LANCZOS)
    for s in SIZES:
        res(s).save(out / f"icon-{s}.png", optimize=True)
    res(180).save(out / "apple-touch-icon.png", optimize=True)
    # Maskable: fondo negro hasta el borde y el robot dentro de la zona segura,
    # así Android no le corta las orejas ni las antenas (el fondo es negro, no se nota marco).
    for s in (192, 512):
        can = Image.new("RGB", (s, s), BG)
        inner = round(s * 0.84)
        can.paste(res(inner), ((s - inner) // 2, (s - inner) // 2))
        can.save(out / f"maskable-{s}.png", optimize=True)
    res(256).save(out / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


for n in IDS:
    build(n, ICONS / n)
build(DEFAULT, ICONS)  # copia en la raíz: el icono por defecto

# Manifests: uno por icono (el de por defecto es manifest.json)
base = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
V = "v=5"
for n in IDS:
    p = "icons/" if n == DEFAULT else f"icons/{n}/"
    m = dict(base)
    m["icons"] = [{"src": f"{p}icon-{s}.png?{V}", "sizes": f"{s}x{s}", "type": "image/png", "purpose": "any"}
                  for s in SIZES if s >= 32] + \
                 [{"src": f"{p}maskable-{s}.png?{V}", "sizes": f"{s}x{s}", "type": "image/png", "purpose": "maskable"}
                  for s in (192, 512)]
    m["shortcuts"] = [dict(sc, icons=[{"src": f"{p}icon-96.png?{V}", "sizes": "96x96"}]) for sc in base["shortcuts"]]
    fn = "manifest.json" if n == DEFAULT else f"manifest-{n}.json"
    (ROOT / fn).write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Iconos listos:", ", ".join(IDS), "· por defecto:", DEFAULT)
