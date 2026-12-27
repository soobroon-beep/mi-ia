#!/usr/bin/env python3
"""Genera los iconos de Mi iA con su avatar, Zelda.

- zelda (a color) es el icono por defecto: vive en la raíz de icons/ (icon-192.png, etc.).
- zelda-bn (blanco y negro) vive en icons/zelda-bn/.
- zelda-ilustrada (dibujo plano de colores) vive en icons/zelda-ilustrada/.
- burbuja, neon y clasico son los anteriores: sus imágenes ya están hechas y aquí NO se tocan,
  solo se escriben sus manifests. Se eligen en Conexiones → Icono de la app.

Originales en icons/src/ por cada diseño:
  <id>.png               con fondo, avatar centrado (iPhone, celular)
  <id>-maskable.png      con fondo y aire alrededor (Android recorta a círculo sin cortar al avatar)
  <id>-recorte.png       sin fondo (PC: barra de tareas, escritorio, pestaña)
  <id>-recorte-chico.png sin fondo, con más luz en el contorno (48 px o menos)
"""
import json
from pathlib import Path
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
ICONS = ROOT / "icons"
SRC = ICONS / "src"
DEFAULT = "zelda"
NUEVOS = ["zelda", "zelda-bn", "zelda-ilustrada"]
ANTERIORES = ["burbuja", "neon", "clasico"]
V = "v=7"
SIZES = (16, 32, 48, 64, 72, 96, 144, 192, 256, 384, 512)
PC_SIZES = (32, 48, 96, 192, 256, 512)
ICO = (16, 24, 32, 48, 64, 256)


def fit(im, s):
    r = im.resize((s, s), Image.Resampling.LANCZOS)
    if s <= 64:  # en chico se afila un poco para que ojos y sonrisa no se borren
        f = r.filter(ImageFilter.UnsharpMask(0.6, 70, 0))
        if r.mode == "RGBA":
            f.putalpha(r.getchannel("A"))
        r = f
    return r


def cut(name, s, fill=0.97):
    """El avatar solo, sin fondo y llenando el lienzo, del mismo tamaño que el de VORTEX."""
    art = Image.open(SRC / f"{name}-recorte{'-chico' if s <= 48 else ''}.png").convert("RGBA")
    k = s if s <= 32 else round(s * fill)
    can = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    can.paste(fit(art, k), ((s - k) // 2, (s - k) // 2))
    return can


def ico(path, make):
    ims = [make(s) for s in ICO]
    ims[-1].save(path, format="ICO", sizes=[(s, s) for s in ICO], append_images=ims[:-1])


def build(name, out):
    out.mkdir(parents=True, exist_ok=True)
    art = Image.open(SRC / f"{name}.png").convert("RGB")
    for s in SIZES:
        fit(art, s).save(out / f"icon-{s}.png", optimize=True)
    fit(art, 180).save(out / "apple-touch-icon.png", optimize=True)
    mk = Image.open(SRC / f"{name}-maskable.png").convert("RGB")
    for s in (192, 512):
        fit(mk, s).save(out / f"maskable-{s}.png", optimize=True)
    ico(out / "favicon.ico", lambda s: cut(name, s))
    pc = ICONS / "pc"
    pc.mkdir(exist_ok=True)
    for s in PC_SIZES:
        cut(name, s).save(pc / f"{name}-{s}.png", optimize=True)
    ico(pc / f"{name}.ico", lambda s: cut(name, s))


for n in NUEVOS:
    build(n, ICONS if n == DEFAULT else ICONS / n)
fit(Image.open(SRC / "zelda-insignia.png").convert("RGBA"), 96).save(ICONS / "insignia-96.png", optimize=True)

# Manifests: uno por icono para celular y otro para PC (misma app: mismo id)
base = json.loads((ROOT / "manifest.json").read_text(encoding="utf-8"))
png = lambda src, s, p: {"src": f"{src}?{V}", "sizes": f"{s}x{s}", "type": "image/png", "purpose": p}


def write(fn, icons, short):
    m = dict(base, icons=icons)
    m["shortcuts"] = [dict(sc, icons=[{"src": f"{short}?{V}", "sizes": "96x96"}]) for sc in base["shortcuts"]]
    (ROOT / fn).write_text(json.dumps(m, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


for n in NUEVOS + ANTERIORES:
    p = "icons/" if n == DEFAULT else f"icons/{n}/"
    big = lambda s: f"{p}launch/icon-{s}.png" if n in ANTERIORES and s in (96, 192, 256, 512) else f"{p}icon-{s}.png"
    write("manifest.json" if n == DEFAULT else f"manifest-{n}.json",
          [png(big(s), s, "any") for s in SIZES if s >= 32] +
          [png(f"{p}maskable-{s}.png", s, "maskable") for s in (192, 512)], big(96))
    write(f"manifest-pc-{n}.json", [png(f"icons/pc/{n}-{s}.png", s, "any") for s in PC_SIZES], f"icons/pc/{n}-96.png")
print("Iconos listos:", ", ".join(NUEVOS), "· por defecto:", DEFAULT)
