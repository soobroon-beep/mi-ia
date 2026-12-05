#!/usr/bin/env python3
"""Genera los iconos de Mi iA desde los 3 diseños de icons/src/.

- burbuja (robot blanco con antenas de color) es el icono por defecto:
  sus archivos también se copian a la raíz de icons/ (icon-192.png, etc.).
- neon y clasico se pueden elegir en Conexiones → Icono de la app.
Cada diseño queda en icons/<id>/ con todos los tamaños y su manifest-<id>.json.
"""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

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


PC_SIZES = (32, 48, 96, 192, 256, 512)


def symbol(name):
    """El robot solo, sin el fondo negro: los brillos neón quedan semitransparentes y los
    huecos oscuros pequeños dentro del robot (visor, ojos) se quedan opacos."""
    rgb = np.asarray(Image.open(ICONS / "src" / f"{name}.png").convert("RGB")).astype(np.float32) / 255
    mx = rgb.max(axis=2)
    alpha = np.clip(mx / 0.55, 0, 1)
    col = np.clip(rgb / np.maximum(alpha[..., None], 1e-6), 0, 1)
    fg = mx > 0.16
    lab, n = ndimage.label(ndimage.binary_fill_holes(fg) & ~fg)
    for i in range(1, n + 1):
        m = lab == i
        if m.sum() < 0.10 * m.size:
            m = ndimage.binary_dilation(m, iterations=2) & ~(alpha >= 1)
            col[m] = rgb[m]
            alpha[m] = 1
    img = Image.fromarray((np.dstack([col, alpha]) * 255).astype(np.uint8), "RGBA")
    return img.crop(img.getchannel("A").point(lambda v: 255 if v > 14 else 0).getbbox())


def build_pc(name, out, fill=0.96):
    """PC (barra de tareas, escritorio, pestaña y favoritos de Chrome): solo el robot, sin fondo
    y llenando el lienzo, igual que VORTEX y Nova Hub. En el celular no se usa."""
    art = symbol(name)
    out.mkdir(parents=True, exist_ok=True)
    big = None
    for s in PC_SIZES:
        k = s * fill / max(art.size)
        r = art.resize((max(1, round(art.width * k)), max(1, round(art.height * k))), Image.Resampling.LANCZOS)
        can = Image.new("RGBA", (s, s), (0, 0, 0, 0))
        can.paste(r, ((s - r.width) // 2, (s - r.height) // 2), r)
        can.save(out / f"{name}-{s}.png", optimize=True)
        big = can if s == 256 else big
    big.save(out / f"{name}.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48), (64, 64)])


for n in IDS:
    build(n, ICONS / n)
    build_pc(n, ICONS / "pc")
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
    # PC: mismo app (mismo id), pero con el robot sin fondo y grande
    pc = dict(m)
    pc["icons"] = [{"src": f"icons/pc/{n}-{s}.png?{V}", "sizes": f"{s}x{s}", "type": "image/png", "purpose": "any"}
                   for s in PC_SIZES]
    pc["shortcuts"] = [dict(sc, icons=[{"src": f"icons/pc/{n}-96.png?{V}", "sizes": "96x96"}]) for sc in base["shortcuts"]]
    (ROOT / f"manifest-pc-{n}.json").write_text(json.dumps(pc, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print("Iconos listos:", ", ".join(IDS), "· por defecto:", DEFAULT)
