#!/usr/bin/env python3
"""
Agente «Monitor de precios de materiales»: lunes y jueves busca el precio público
de los materiales que más se cortan en CNC en México (MDF, triplay, acrílico,
lámina de acero, aluminio, inoxidable, filamento) en tiendas y distribuidores,
saca la mediana, el mínimo y el máximo y lo manda a n8n (webhook hetna-precios),
que guarda el historial, compara con la semana anterior y te avisa por Telegram.

Sólo lee precios publicados (páginas de producto con su precio en la página); no
inicia sesión ni usa APIs privadas. Sin IA: el precio se valida con palabras
clave de la medida y un rango razonable por material.

    python precios_materiales.py --enviar http://127.0.0.1:5678/webhook/hetna-precios
    python precios_materiales.py --probar --solo mdf_15
"""
from __future__ import annotations

import argparse
import html as html_mod
import json
import os
import re
import statistics
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from buscar_prospectos import DATOS, UA, buscar_web, dominio_de  # noqa: E402

# clave, nombre, búsqueda, palabras que debe tener el título (todas, sin acentos), rango MXN razonable
def _mdf(e, r):
    return (f"mdf_{e}", f"MDF {e} mm (hoja 1.22×2.44)", f"precio hoja MDF {e} mm 1.22 x 2.44", ["mdf", str(e)], r)


# Las claves deben ser las mismas de packages/api/src/lib/materiales-precios.ts
MATERIALES = [
    _mdf(3, (100, 700)), _mdf(6, (180, 900)), _mdf(9, (250, 1200)), _mdf(12, (330, 1500)), _mdf(15, (400, 1800)), _mdf(18, (480, 2100)), _mdf(25, (700, 3000)),
    *[(f"triplay_{e}", f"Triplay pino {e} mm (hoja)", f"precio triplay pino {e} mm 1.22 x 2.44", ["triplay", str(e)], r)
      for e, r in [(6, (200, 1000)), (9, (300, 1300)), (12, (380, 1600)), (15, (450, 1900)), (18, (550, 2300))]],
    ("melamina_16", "Melamina blanca 16 mm (hoja)", "precio hoja melamina blanca 16 mm 1.22 x 2.44", ["melamina", "16"], (500, 2200)),
    *[(f"acrilico_{e}", f"Acrílico cristal {e} mm (hoja 1.22×2.44)", f"precio lámina acrílico cristal {e} mm 1.22 x 2.44", ["acrilico", str(e)], r)
      for e, r in [(2, (400, 1800)), (3, (600, 2500)), (4, (800, 3200)), (6, (1200, 4500)), (9, (1800, 6500)), (12, (2400, 8500))]],
    ("acrilico_color_3", "Acrílico de color 3 mm (hoja)", "precio lámina acrílico color 3 mm 1.22 x 2.44", ["acrilico", "3"], (700, 3000)),
    *[(f"pvc_{e}", f"PVC espumado {e} mm (hoja)", f"precio lámina PVC espumado {e} mm 1.22 x 2.44", ["pvc", str(e)], r)
      for e, r in [(3, (200, 1200)), (6, (350, 1800)), (10, (550, 2800))]],
    ("acm_3", "Aluminio compuesto ACM 3 mm (hoja)", "precio lámina aluminio compuesto ACM 3 mm 1.22 x 2.44", ["3"], (500, 2500)),
    ("policarbonato_6", "Policarbonato celular 6 mm (hoja)", "precio policarbonato celular 6 mm 1.22 x 2.44", ["policarbonato", "6"], (300, 2000)),
    *[(f"negra_cal{c}", f"Lámina negra cal. {c} (4×8 ft)", f"precio lámina negra calibre {c} 4x8", ["negra", str(c)], r)
      for c, r in [(10, (2000, 7000)), (12, (1500, 5500)), (14, (900, 4000)), (16, (700, 3200)), (18, (550, 2500)), (20, (400, 2000))]],
    *[(f"galv_cal{c}", f"Lámina galvanizada cal. {c} (4×8 ft)", f"precio lámina galvanizada calibre {c} 4x8", ["galvanizada", str(c)], r)
      for c, r in [(18, (500, 2500)), (20, (400, 2000)), (22, (300, 1600)), (24, (250, 1300))]],
    *[(f"inox_cal{c}", f"Lámina inoxidable 304 cal. {c} (4×8 ft)", f"precio lámina acero inoxidable 304 calibre {c} 4x8", ["inox", str(c)], r)
      for c, r in [(14, (2000, 12000)), (16, (1500, 9000)), (18, (1200, 7000)), (20, (900, 5500))]],
    ("aluminio_116", 'Lámina aluminio 1/16" (4×8 ft)', "precio lámina aluminio 1/16 4x8", ["aluminio", "1/16"], (1200, 6000)),
    ("aluminio_18", 'Placa aluminio 1/8" (4×8 ft)', "precio placa aluminio 1/8 4x8 hoja", ["aluminio", "1/8"], (2000, 9000)),
    ("aluminio_14", 'Placa aluminio 1/4" (4×8 ft)', "precio placa aluminio 1/4 4x8", ["aluminio", "1/4"], (4000, 18000)),
    ("pla_1kg", "Filamento PLA 1 kg 1.75 mm", "precio filamento PLA 1kg 1.75 mm", ["pla", "1"], (220, 650)),
    ("petg_1kg", "Filamento PETG 1 kg 1.75 mm", "precio filamento PETG 1kg 1.75 mm", ["petg", "1"], (250, 700)),
    ("abs_1kg", "Filamento ABS 1 kg 1.75 mm", "precio filamento ABS 1kg 1.75 mm", ["abs", "1"], (230, 650)),
    ("tpu_1kg", "Filamento TPU 1 kg 1.75 mm", "precio filamento TPU flexible 1kg 1.75 mm", ["tpu"], (350, 1000)),
    ("resina_1l", "Resina estándar 1 L", "precio resina impresora 3D estándar 1 litro", ["resina"], (300, 1500)),
]
NO_TIENDA = ("youtube.", "facebook.", "instagram.", "tiktok.", "pinterest.", "wikipedia.", "reddit.", "listado.mercadolibre", "ebay.", "alibaba.", "aliexpress.", "/blog/", "/blogs/", "/noticias/")
PRECIO_RE = re.compile(r"\$\s?(\d{1,3}(?:,\d{3})+|\d{2,6})(?:\.(\d{2}))?")


# Búsquedas de respaldo por material: si la primera no encuentra 3 tiendas (o el
# buscador falla) se prueban éstas. Usan los nombres comerciales con que se vende
# en México (Trovicel/Sintra, Alucobond…).
def alternas(clave: str, nombre: str) -> list[str]:
    n = re.search(r"(\d+(?:/\d+)?)", clave.split("_", 1)[-1])
    x = n.group(1) if n else ""
    if clave.startswith("acrilico_color"):
        return ["lámina acrílico de color 3 mm precio", "acrílico negro 3mm hoja precio México"]
    if clave.startswith("acrilico"):
        return [f"lámina de acrílico transparente {x} mm precio", f"acrílico cristal {x}mm hoja precio México"]
    if clave.startswith("pvc"):
        return [f"trovicel {x} mm precio hoja", f"sintra {x} mm precio", f"lámina PVC espumado {x}mm precio México"]
    if clave.startswith("acm"):
        return ["alucobond 3 mm precio hoja", "panel de aluminio compuesto 3mm precio México"]
    if clave.startswith("inox"):
        return [f"hoja acero inoxidable 304 calibre {x} precio", f"lámina inoxidable cal {x} 4x8 precio México"]
    if clave.startswith("galv"):
        return [f"lámina galvanizada lisa calibre {x} precio"]
    if clave.startswith("negra"):
        return [f"lámina rolada en frío calibre {x} precio"]
    if clave.startswith("aluminio"):
        pulg = {"116": "1/16", "18": "1/8", "14": "1/4"}.get(x, x)
        return [f"lámina de aluminio {pulg} pulgada precio México", f"placa aluminio {pulg} 4 x 8 precio"]
    if clave.startswith("mdf"):
        return [f"tablero MDF {x} mm precio", f"MDF {x}mm 4x8 precio México"]
    if clave.startswith("triplay"):
        return [f"triplay {x} mm precio hoja México"]
    if clave.endswith("_1kg"):
        mat = clave.split("_")[0].upper()
        return [f"filamento {mat} 1.75 1kg precio México", f"rollo {mat} 1kg impresora 3D precio"]
    if clave.startswith("resina"):
        return ["resina estándar impresora 3D 1 kg precio México"]
    return []


# Títulos que no son una hoja o un rollo suelto: paquetes, servicios con
# impresión o instalación, y hojas de otro tamaño en los metales de 4×8 pies.
EXCLUIR = re.compile(r"\b(pack|kit|paquete|lote|combo|mayoreo|x[2-9]|[2-9] (piezas|hojas|rollos|pzas))\b|impresion|instalacion|servicio de|renta")
OTRO_TAMANO = re.compile(r"\b(3|5) ?pies\b|\b(3|4|5) ?x ?(10|12)\b|\b3 ?x ?8\b|\b(1|2) ?x ?(1|2)\b ?m")
METAL_4X8 = ("negra_", "galv_", "inox_", "aluminio_")
# Tiendas de otros países (precios en otra moneda): fuera
TLD_EXTRANJERO = (".cl", ".co", ".ar", ".pe", ".ec", ".uy", ".py", ".bo", ".ve", ".gt", ".cr", ".es", ".br", ".com.co", ".com.ar", ".com.pe", ".com.br")
# El MDF y el triplay con melamina u otra cara no son la hoja natural
CON_CUBIERTA = re.compile(r"melamina|melaminico|chapado|enchapado|laminado|ranurado|hidrofugo|\brh\b|color")


# Palabras que valen por otra en el título de la tienda
SINONIMOS = {"pvc": ["pvc", "trovicel", "sintra", "espumado"], "acrilico": ["acrilico", "acrylic", "plexiglas"], "inox": ["inox", "inoxidable", "stainless"],
             "galvanizada": ["galvanizada", "galvanizado"], "negra": ["negra", "rolada", "hr", "cr"]}


def sin_acentos(s: str) -> str:
    return s.lower().translate(str.maketrans("áéíóúüñ", "aeiouun"))


def pagina(url: str) -> str:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "es-MX,es;q=0.9"})
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.read(2_000_000).decode("utf-8", "ignore")
    except Exception:
        return ""


def titulo_de(h: str) -> str:
    m = re.search(r'<meta[^>]+property=["\']og:title["\'][^>]+content=["\']([^"\']+)', h, re.I) or re.search(r"<title[^>]*>(.*?)</title>", h, re.I | re.S)
    return html_mod.unescape(m.group(1)).strip()[:200] if m else ""


MONEDA_RE = re.compile(r'(?:"priceCurrency"\s*:\s*"|product:price:currency["\'][^>]+content=["\']|itemprop=["\']priceCurrency["\'][^>]+content=["\'])([A-Za-z]{3})', re.I)


def precio_de(h: str) -> float | None:
    """Precio de la página de producto: JSON-LD, meta de Open Graph o itemprop.
    Si la página dice la moneda y no es MXN (dólares, euros…), no sirve."""
    m = MONEDA_RE.search(h)
    if m and m.group(1).upper() != "MXN":
        return None
    for patron in (
        r'"price"\s*:\s*"?(\d+(?:\.\d+)?)',
        r'product:price:amount["\'][^>]+content=["\'](\d+(?:\.\d+)?)',
        r'itemprop=["\']price["\'][^>]+content=["\'](\d+(?:\.\d+)?)',
    ):
        for m in re.finditer(patron, h, re.I):
            v = float(m.group(1))
            if v > 0:
                return v
    return None


def precio_texto(t: str) -> list[float]:
    return [float(m.group(1).replace(",", "") + "." + (m.group(2) or "00")) for m in PRECIO_RE.finditer(t)]


def coincide(palabra: str, titulo: str) -> bool:
    """Números: que no estén pegados a otros dígitos («Espumado6MM» sí trae el 6).
    Palabras: que no estén pegadas a otras letras («6mmTrovicel» sí trae trovicel)."""
    def una(p: str) -> bool:
        if re.fullmatch(r"[\d/.]+", p):
            return re.search(r"(^|[^0-9./])" + re.escape(p) + r"($|[^0-9/])", titulo) is not None
        return re.search(r"(^|[^a-z])" + re.escape(p) + r"($|[^a-z])", titulo) is not None
    return any(una(p) for p in SINONIMOS.get(palabra, [palabra]))


def resultados(consultas: list[str]):
    """Resultados de la búsqueda principal y, después, de las de respaldo (con su número)."""
    for i, c in enumerate(consultas):
        for r in buscar_web(c, 15):
            yield i, r


def medir(clave: str, nombre: str, consulta: str, palabras: list[str], rango: tuple[int, int]) -> dict:
    vistos, fuentes = set(), []
    for i, r in resultados([consulta] + alternas(clave, nombre)):
        if i > 0 and len(fuentes) >= 3:  # con 3 tiendas ya no hace falta el respaldo
            break
        url = r.get("href") or r.get("url") or ""
        dom = dominio_de(url)
        if not url.startswith("http") or dom in vistos or any(x in url for x in NO_TIENDA) or dom.endswith(TLD_EXTRANJERO):
            continue
        texto_busqueda = sin_acentos((r.get("title", "") + " " + r.get("body", "")))
        h = pagina(url)
        titulo = titulo_de(h) or r.get("title", "")
        t = sin_acentos(titulo)
        if not all(coincide(p, t) for p in palabras):
            continue
        if EXCLUIR.search(t) or (clave.startswith(METAL_4X8) and OTRO_TAMANO.search(t)) or (clave.startswith(("mdf_", "triplay_")) and CON_CUBIERTA.search(t)):
            continue
        p = precio_de(h)
        mon = MONEDA_RE.search(h)
        if mon and mon.group(1).upper() != "MXN":
            continue
        if p is None:  # sin dato estructurado: el precio que trae el resultado de búsqueda
            candidatos = [x for x in precio_texto(texto_busqueda) if rango[0] <= x <= rango[1]]
            p = candidatos[0] if candidatos else None
        if p is not None and p > rango[1] and rango[0] <= p / 100 <= rango[1]:
            p = p / 100  # algunas tiendas publican el precio en centavos (34800 = $348.00)
        if p is None or not (rango[0] <= p <= rango[1]):
            continue
        vistos.add(dom)
        fuentes.append({"tienda": dom, "precio": round(p, 2), "url": url, "titulo": titulo})
        if len(fuentes) >= 8:
            break
        time.sleep(1)
    # Con 3 o más tiendas se quitan los precios muy alejados del resto (hojas de
    # otro tamaño o mal leídas): fuera lo que está a menos de la mitad o a más
    # de 1.8 veces la mediana.
    if len(fuentes) >= 3:
        med = statistics.median(f["precio"] for f in fuentes)
        fuentes = [f for f in fuentes if med * 0.55 <= f["precio"] <= med * 1.8]
    precios = [f["precio"] for f in fuentes]
    return {
        "clave": clave, "nombre": nombre, "n": len(precios),
        "mediana": round(statistics.median(precios), 2) if precios else None,
        "minimo": min(precios) if precios else None,
        "maximo": max(precios) if precios else None,
        "fuentes": fuentes,
    }


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--enviar", metavar="URL", help="webhook hetna-precios de n8n")
    ap.add_argument("--probar", action="store_true", help="sólo imprime")
    ap.add_argument("--solo", help="clave de un material (p. ej. mdf_15)")
    a = ap.parse_args()
    lista = [m for m in MATERIALES if not a.solo or m[0] == a.solo]
    resultado = []
    for m in lista:
        r = medir(*m)
        print(f"• {r['nombre']}: mediana {r['mediana']} (n={r['n']}) " + ", ".join(f"{f['tienda']} ${f['precio']}" for f in r["fuentes"]))
        resultado.append(r)
    datos = {"fecha": date.today().isoformat(), "materiales": resultado}
    DATOS.mkdir(exist_ok=True)
    with (DATOS / "precios_materiales.jsonl").open("a", encoding="utf-8") as f:
        f.write(json.dumps(datos, ensure_ascii=False) + "\n")
    if a.enviar and not a.probar:
        req = urllib.request.Request(a.enviar, data=json.dumps(datos).encode(), headers={"Content-Type": "application/json", "User-Agent": "precios-hetna",
                                          **({"x-hetna-token": os.environ["N8N_REDES_TOKEN"]} if os.environ.get("N8N_REDES_TOKEN") else {})})
        with urllib.request.urlopen(req, timeout=60) as r:
            print(f"n8n respondió {r.status}")


if __name__ == "__main__":
    main()
