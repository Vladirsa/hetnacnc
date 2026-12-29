"""Bridge CAM 2D por operaciones (CAM Studio, fase B).

Igual que dxf_gcode.py, pero en vez de un solo "corta la pieza" recibe una
lista de operaciones, cada una con su capa del DXF, su herramienta y su
profundidad:

    corte          la pieza completa: barrenos por dentro, borde por fuera, pestañas
    fuera / dentro contorno por fuera o por dentro de la línea
    linea          sobre la línea (sirve con trazos abiertos)
    cajeado        vaciar el área a una profundidad
    grabado_v      grabado en V (profundidad según el ancho, como un V-carve)
    barrenado      barrenos en el centro de cada círculo
    planeado       rectificar la cara: pasadas paralelas de ida y vuelta sobre el área
    chaflan        bisel en la orilla con fresa en V, del ancho que se pida
    laser_corte    láser: cortar el contorno
    laser_linea    láser: marcar la línea
    laser_relleno  láser: rellenar el área con líneas (grabado)

El postprocesador cambia el encabezado y el final (Mach3, GRBL, LinuxCNC o
láser GRBL). Devuelve el mismo contrato de errores que dxf_gcode.py.

uso: cam2d.py entrada.dxf salida.nc config.json
"""
from __future__ import annotations

import json
import math
import os
import re
import sys
from dataclasses import dataclass
from functools import reduce

import random

import ezdxf
from ezdxf import disassemble
from ezdxf import path as dxfpath
from shapely.geometry import LineString, MultiPolygon, Point, Polygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(__file__))
from dxf_gcode import error, parametros_de_corte  # noqa: E402

CAPA_REGISTRO = "REGISTRO"  # barrenos de registro de un trabajo a doble cara
TOL = 0.05  # mm al pasar curvas a rectas
UNIR = 0.02  # mm para unir trazos sueltos punta con punta
MAX_LINEAS = 400_000  # G-code demasiado grande = algo salió mal (relleno o V muy finos)

TIPOS_ROUTER = {"corte", "fuera", "dentro", "linea", "cajeado", "grabado_v", "barrenado", "roscado", "acanalado", "textura", "incrustacion_hembra", "incrustacion_macho", "planeado", "chaflan", "v_fondo", "prisma", "puntos_v", "foto_v"}
TIPOS_LASER = {"laser_corte", "laser_linea", "laser_relleno"}
TIPOS_PLASMA = {"plasma_corte"}

NOMBRES = {
    "corte": "Corte de pieza",
    "fuera": "Perfilado por fuera",
    "dentro": "Perfilado por dentro",
    "linea": "Perfilado sobre la línea",
    "cajeado": "Cajeado",
    "grabado_v": "Grabado en V",
    "barrenado": "Barrenado",
    "roscado": "Roscado",
    "acanalado": "Acanalado",
    "textura": "Textura",
    "incrustacion_hembra": "Incrustación: caja",
    "incrustacion_macho": "Incrustación: pieza",
    "planeado": "Planeado",
    "chaflan": "Chaflán",
    "v_fondo": "Grabado en V: vaciar el fondo",
    "prisma": "Prisma",
    "puntos_v": "Semitono: puntos con V",
    "foto_v": "Foto en V: líneas de ancho variable",
    "laser_corte": "Láser: corte",
    "laser_linea": "Láser: línea",
    "laser_relleno": "Láser: relleno",
    "plasma_corte": "Plasma: corte",
}


@dataclass
class Trazo:
    capa: str
    pts: list[tuple[float, float]]
    cerrado: bool


# --- Lectura -------------------------------------------------------------


def _unir_sueltos(trazos: list[Trazo]) -> list[Trazo]:
    """Une líneas y arcos sueltos que se tocan en la punta (muchos DXF traen
    el contorno en pedacitos). Sólo dentro de la misma capa."""
    abiertos = [t for t in trazos if not t.cerrado]
    listos = [t for t in trazos if t.cerrado]
    porcapa: dict[str, list[list[tuple[float, float]]]] = {}
    for t in abiertos:
        porcapa.setdefault(t.capa, []).append(list(t.pts))
    for capa, piezas in porcapa.items():
        while piezas:
            cadena = piezas.pop()
            cambio = True
            while cambio:
                cambio = False
                for i, p in enumerate(piezas):
                    a0, a1 = cadena[0], cadena[-1]
                    b0, b1 = p[0], p[-1]
                    d = lambda u, v: math.hypot(u[0] - v[0], u[1] - v[1])  # noqa: E731
                    if d(a1, b0) < UNIR:
                        cadena = cadena + p[1:]
                    elif d(a1, b1) < UNIR:
                        cadena = cadena + p[::-1][1:]
                    elif d(a0, b1) < UNIR:
                        cadena = p + cadena[1:]
                    elif d(a0, b0) < UNIR:
                        cadena = p[::-1] + cadena[1:]
                    else:
                        continue
                    piezas.pop(i)
                    cambio = True
                    break
            cerrado = len(cadena) > 3 and math.hypot(cadena[0][0] - cadena[-1][0], cadena[0][1] - cadena[-1][1]) < UNIR
            if cerrado:
                cadena = cadena[:-1]
            listos.append(Trazo(capa, cadena, cerrado))
    return listos


def leer_trazos(ruta: str) -> tuple[list[Trazo], list[str], float]:
    doc = ezdxf.readfile(ruta)
    msp = doc.modelspace()
    avisos: list[str] = []
    # $INSUNITS: 1 pulgadas, 4 mm, 5 cm, 6 m. Sólo se respeta si el archivo
    # de verdad lo trae: cuando falta, ezdxf rellena el encabezado con su
    # plantilla (metros) y una pieza de 80 mm saldría de 80 m.
    try:
        with open(ruta, "rb") as f:
            trae_unidades = b"$INSUNITS" in f.read()
    except OSError:
        trae_unidades = False
    unidades = int(doc.header.get("$INSUNITS", 4) or 4) if trae_unidades else 4
    escala = {1: 25.4, 5: 10.0, 6: 1000.0}.get(unidades, 1.0)
    if escala != 1.0:
        avisos.append(f"El DXF viene en otras unidades: se convirtió a milímetros (×{escala:g}).")
    trazos: list[Trazo] = []
    ignorados: dict[str, int] = {}
    for e in disassemble.recursive_decompose(msp):
        tipo = e.dxftype()
        if tipo in ("TEXT", "MTEXT"):
            ignorados["texto"] = ignorados.get("texto", 0) + 1
            continue
        if tipo in ("HATCH", "DIMENSION", "POINT", "IMAGE", "SOLID", "3DFACE", "MESH"):
            ignorados[tipo] = ignorados.get(tipo, 0) + 1
            continue
        try:
            p = dxfpath.make_path(e)
        except (TypeError, ValueError):
            ignorados[tipo] = ignorados.get(tipo, 0) + 1
            continue
        capa = str(getattr(e.dxf, "layer", "0") or "0")
        for sub in p.sub_paths():
            pts = [(v.x * escala, v.y * escala) for v in sub.flattening(TOL)]
            if len(pts) < 2:
                continue
            cerrado = sub.is_closed or (len(pts) > 3 and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < UNIR)
            if cerrado and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < UNIR:
                pts = pts[:-1]
            trazos.append(Trazo(capa, pts, cerrado and len(pts) >= 3))
    trazos = _unir_sueltos(trazos)
    if ignorados.get("texto"):
        avisos.append(f"{ignorados.pop('texto')} texto(s) del DXF no se cortan: conviértelos a curvas en tu programa de dibujo.")
    for tipo, n in sorted(ignorados.items()):
        avisos.append(f"{n} entidad(es) {tipo} se omitieron.")
    return trazos, avisos, escala


def _poligonos(trazos: list[Trazo]) -> list[Polygon]:
    salida = []
    for t in trazos:
        if not t.cerrado or len(t.pts) < 3:
            continue
        p = Polygon(t.pts)
        if not p.is_valid:
            p = p.buffer(0)
        if not p.is_empty and p.area > 0.01:
            salida.append(p)
    return salida


def _region(polys: list[Polygon]):
    """Área con la regla par-impar: una figura dentro de otra es hueco."""
    if not polys:
        return Polygon()
    return reduce(lambda a, b: a.symmetric_difference(b), polys[1:], polys[0]).buffer(0)


def aliviar(geom, r: float, herramienta_afuera: bool, tipo: str):
    """Alivios en las esquinas que la fresa no alcanza (cabeza de fémur o en
    T), para que las piezas embonen a escuadra (cajas, espigas, dedos).

    herramienta_afuera: la fresa corre por fuera de la región (corte de pieza,
    perfilado por fuera); si no, por dentro (perfilado por dentro, cajeado).
    Una esquina necesita alivio cuando, visto desde el lado de la fresa, su
    ángulo es menor de ~170°. El círculo del alivio (radio de la fresa) pasa
    por la esquina; se le quita a la región (fresa afuera) o se le suma
    (fresa adentro)."""
    if tipo not in ("hueso", "t") or r <= 0 or geom is None or geom.is_empty:
        return geom
    circulos = []
    partes = list(geom.geoms) if hasattr(geom, "geoms") else [geom]
    for parte in partes:
        if not isinstance(parte, Polygon):
            continue
        parte = orient(parte, 1.0)  # exterior antihorario, huecos horario: la región queda a la izquierda
        for anillo in [list(parte.exterior.coords)] + [list(h.coords) for h in parte.interiors]:
            pts = anillo[:-1] if len(anillo) > 1 and anillo[0] == anillo[-1] else anillo
            n = len(pts)
            if n < 3:
                continue
            for i in range(n):
                a, v, b = pts[i - 1], pts[i], pts[(i + 1) % n]
                ux, uy = v[0] - a[0], v[1] - a[1]
                wx, wy = b[0] - v[0], b[1] - v[1]
                lu, lw = math.hypot(ux, uy), math.hypot(wx, wy)
                if lu < 1e-6 or lw < 1e-6:
                    continue
                ux, uy, wx, wy = ux / lu, uy / lu, wx / lw, wy / lw
                giro = ux * wy - uy * wx  # > 0: esquina convexa de la región (gira a la izquierda)
                coseno = max(-1.0, min(1.0, -(ux * wx + uy * wy)))
                interior = math.degrees(math.acos(coseno))  # ángulo entre las dos orillas (0..180)
                if interior > 170:
                    continue
                convexa = giro > 0
                # la fresa no llega a la esquina si la esquina apunta hacia el lado de la fresa
                if herramienta_afuera == convexa:
                    continue
                # en T: el alivio se mete en la pared de la orilla más corta (como en Muebles);
                # si esa orilla es muy corta para la fresa, va de cabeza de fémur (si no, no embonaría)
                corta_cabe = (lw if lu >= lw else lu) * 0.45 >= 2 * r
                if tipo == "t" and corta_cabe:
                    if lu >= lw:
                        cx, cy = v[0] + r * wx, v[1] + r * wy
                    else:
                        cx, cy = v[0] - r * ux, v[1] - r * uy
                else:
                    bx, by = wx - ux, wy - uy  # bisectriz hacia el lado del ángulo agudo
                    lb = math.hypot(bx, by)
                    if lb < 1e-9:
                        continue
                    cx, cy = v[0] + r * bx / lb, v[1] + r * by / lb
                circulos.append(Point(cx, cy).buffer(r + 0.01, 24))
    if not circulos:
        return geom
    union = unary_union(circulos)
    salida = geom.difference(union) if herramienta_afuera else geom.union(union)
    return salida.buffer(0)


def _anillos(geom) -> list[list[tuple[float, float]]]:
    salida = []
    if geom is None or geom.is_empty:
        return salida
    partes = list(geom.geoms) if hasattr(geom, "geoms") else [geom]
    for parte in partes:
        if isinstance(parte, Polygon):
            salida.append(list(parte.exterior.coords))
            for h in parte.interiors:
                salida.append(list(h.coords))
        elif isinstance(parte, LineString):
            salida.append(list(parte.coords))
        elif hasattr(parte, "geoms"):
            salida.extend(_anillos(parte))
    return salida


def _largo(pts) -> float:
    return sum(math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) for i in range(len(pts) - 1))


# --- Escritor de G-code ----------------------------------------------------


# Controladores: cómo empieza y termina el programa, cómo se pausa para cambiar
# la herramienta y si acepta comentarios. NcStudio (Weihong), Richauto (DSP
# A11/A18) y Syntec son los más comunes en los routers chinos que se venden en
# México; los tres leen G-code ISO con G0/G1.
#   - Richauto DSP no acepta comentarios ni pausa a mitad del programa: el
#     archivo sale sin comentarios y con una sola herramienta.
#   - Syntec es tipo Fanuc: "%" al principio y al final y número de programa.
# Controladores donde «G4 P3» espera 3 segundos (en Mach3 es así de fábrica; si alguien marcó «G04 Dwell in ms»
# en su configuración, la pausa dura 3 milésimas: no estorba, pero tampoco protege).
POSTS_G4_SEGUNDOS = {"mach3", "grbl", "linuxcnc", "centroid", "centroid_pulg", "shopbot", "shopbot_pulg"}
POSTS = {
    "mach3": {"inicio": ["G21 G90 G17 G94"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": False},
    "grbl": {"inicio": ["G21 G90 G17 G94"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": False},
    "linuxcnc": {"inicio": ["G21 G90 G17 G94"], "fin": "M2", "pausa": "M0", "comentarios": True, "envolver": True, "programa": None, "crlf": False},
    "laser_grbl": {"inicio": ["G21 G90 G17 G94"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": False},
    "ncstudio": {"inicio": ["G17 G21 G90"], "fin": "M30", "pausa": "M00", "comentarios": True, "envolver": False, "programa": None, "crlf": True},
    "richauto": {"inicio": ["G21 G90"], "fin": "M30", "pausa": None, "comentarios": False, "envolver": False, "programa": None, "crlf": True},
    "syntec": {"inicio": ["G21 G90 G17"], "fin": "M30", "pausa": "M00", "comentarios": True, "envolver": True, "programa": "O0001", "crlf": True},
    # --- Biblioteca de controladores (fase 3A) --------------------------------
    # Escritos con sus propios formatos; no copian archivos de otros programas.
    # Fanuc y los que lo imitan: "%", número de programa "O" y cabecera de seguridad
    "fanuc": {"inicio": ["G21 G90 G17 G40 G49 G80 G94"], "fin": "M30", "pausa": "M00", "comentarios": True, "envolver": True, "programa": "O0001", "crlf": False},
    # Haas: igual que Fanuc, programa de cinco cifras
    "haas": {"inicio": ["G21 G90 G17 G40 G49 G80 G94"], "fin": "M30", "pausa": "M00", "comentarios": True, "envolver": True, "programa": "O00001", "crlf": False},
    # Centroid (Acorn, Oak): sin "%" ni número de programa
    "centroid": {"inicio": ["G21 G90 G17 G40 G49 G80"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": False},
    # Siemens Sinumerik 802D/840D en su lenguaje propio: G71 = milímetros y comentarios con ";"
    "siemens": {"inicio": ["G17 G90 G71 G94"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": False, "comentario": ";"},
    # ShopBot (OpenSBP, .sbp): el programa se traduce al escribirlo (ver _a_sbp)
    "shopbot": {"inicio": ["G21 G90"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": True, "formato": "sbp"},
    "shopbot_pulg": {"inicio": ["G20 G90"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": True, "formato": "sbp", "unidades": "pulg"},
    # HPGL (plotters y cortadores de vinil): el programa se traduce al escribirlo (ver _a_hpgl)
    "hpgl": {"inicio": ["G21 G90"], "fin": "M30", "pausa": None, "comentarios": False, "envolver": False, "programa": None, "crlf": True, "formato": "hpgl"},
    # Las mismas en pulgadas (G20): el programa se convierte al escribirlo
    "mach3_pulg": {"inicio": ["G20 G90 G17 G94"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": False, "unidades": "pulg"},
    "fanuc_pulg": {"inicio": ["G20 G90 G17 G40 G49 G80 G94"], "fin": "M30", "pausa": "M00", "comentarios": True, "envolver": True, "programa": "O0001", "crlf": False, "unidades": "pulg"},
    "haas_pulg": {"inicio": ["G20 G90 G17 G40 G49 G80 G94"], "fin": "M30", "pausa": "M00", "comentarios": True, "envolver": True, "programa": "O00001", "crlf": False, "unidades": "pulg"},
    "centroid_pulg": {"inicio": ["G20 G90 G17 G40 G49 G80"], "fin": "M30", "pausa": "M0", "comentarios": True, "envolver": False, "programa": None, "crlf": False, "unidades": "pulg"},
    # Plasma de controles industriales (tipo StarCAM/MultiCAM): el soplete se
    # prende y apaga con códigos M y no hay eje Z en el programa. El cero se fija
    # donde está el soplete (G92). Los códigos son los de los controles más
    # comunes; confírmalos con el manual de tu control (plasma_enciende/apaga).
    "plasma_codigos_m": {"inicio": ["G90", "G92 X0 Y0"], "fin": "M02", "pausa": None, "comentarios": False, "envolver": False, "programa": None, "crlf": True,
                         "sin_z": True, "plasma_enciende": "M07", "plasma_apaga": "M08", "ceros_g": True},
}


_COORD = re.compile(r"(?<![A-Za-z])([XYZIJ])(-?\d+(?:\.\d+)?)")
_AVANCE = re.compile(r"(?<![A-Za-z])F(\d+(?:\.\d+)?)")


def _a_pulgadas(linea: str) -> str:
    """Convierte una línea de milímetros a pulgadas: X Y Z I J con 4 decimales y
    el avance F en pulgadas por minuto con 2. La espera (P) y la velocidad (S)
    no cambian."""
    linea = _COORD.sub(lambda m: f"{m.group(1)}{float(m.group(2)) / 25.4:.4f}", linea)
    return _AVANCE.sub(lambda m: f"F{float(m.group(1)) / 25.4:.2f}", linea)


_PALABRAS_G = re.compile(r"([A-Z])(-?\d+(?:\.\d+)?)")


def _a_sbp(lineas: list[str], pulgadas: bool) -> list[str]:
    """Traduce el programa (G-code del motor) a OpenSBP, el lenguaje de ShopBot.
    Solo entiende lo que este motor escribe en un router: G0/G1 (arcos no hay:
    el motor los parte en tramos), G4, M3/M5, M0, refrigerante y el fin.
    Las velocidades de ShopBot son unidades POR SEGUNDO: el avance F (por
    minuto) se divide entre 60. Los comentarios van con apóstrofo."""
    sal: list[str] = []
    pos = {"X": None, "Y": None, "Z": None}
    vel = {"xy": None, "z": None}
    vel_puesta = (None, None)
    nombres = {"G0": "J", "G1": "M"}
    for l in lineas:
        t = l.strip()
        if not t:
            continue
        if t.startswith("(") or t.startswith(";"):
            sal.append("'" + t.strip("();").rstrip() if t.startswith("(") else "'" + t[1:])
            continue
        pal = [(m.group(1), float(m.group(2))) for m in _PALABRAS_G.finditer(t)]
        codigos = [f"{c}{int(v)}" for c, v in pal if c in "GM"]
        d = {c: v for c, v in pal if c in "XYZFSP"}
        mov = next((c for c in codigos if c in ("G0", "G1")), None)
        if mov:
            if mov == "G1" and "F" in d:
                eje_z = "Z" in d and "X" not in d and "Y" not in d
                vel["z" if eje_z else "xy"] = d["F"] / 60
                if vel["xy"] is None:
                    vel["xy"] = vel["z"]
                if vel["z"] is None:
                    vel["z"] = vel["xy"]
                if (vel["xy"], vel["z"]) != vel_puesta:
                    sal.append(f"MS,{vel['xy']:.3f},{vel['z']:.3f}")
                    vel_puesta = (vel["xy"], vel["z"])
            pref = nombres[mov]
            ejes = [e for e in "XYZ" if e in d]
            if not ejes:
                continue
            if set(ejes) == {"Z"}:
                sal.append(f"{pref}Z,{d['Z']:.4f}")
            elif set(ejes) == {"X"} or set(ejes) == {"Y"}:
                sal.append(f"{pref}{ejes[0]},{d[ejes[0]]:.4f}")
            elif set(ejes) == {"X", "Y"}:
                sal.append(f"{pref}2,{d['X']:.4f},{d['Y']:.4f}")
            else:
                # X o Y junto con Z: se necesitan los tres para M3/J3. Si aún no
                # se conoce algún eje, se separa en dos movimientos.
                completo = {e: d.get(e, pos[e]) for e in "XYZ"}
                if all(v is not None for v in completo.values()):
                    sal.append(f"{pref}3,{completo['X']:.4f},{completo['Y']:.4f},{completo['Z']:.4f}")
                else:
                    if "X" in d and "Y" in d:
                        sal.append(f"{pref}2,{d['X']:.4f},{d['Y']:.4f}")
                    else:
                        sal.append(f"{pref}{ejes[0]},{d[ejes[0]]:.4f}")
                    sal.append(f"{pref}Z,{d['Z']:.4f}")
            for e in ejes:
                pos[e] = d[e]
            continue
        if "G4" in codigos:
            sal.append(f"PAUSE,{d.get('P', 0):.2f}")
        elif "M3" in codigos or "M4" in codigos:
            if "S" in d:
                sal.append(f"TR,{d['S']:.0f}")
            sal.append("C6")
            sal.append("PAUSE,2")  # espera a que el husillo llegue a su velocidad
        elif "M5" in codigos:
            sal.append("C7")
        elif "M0" in codigos or "M00" in t.split():
            sal.append("PAUSE")
        elif "M30" in codigos or "M2" in codigos:
            sal.append("END")
        elif any(c in codigos for c in ("M7", "M8", "M9")):
            sal.append("'" + t + " (refrigerante: ShopBot no lo maneja desde el programa)")
        elif "G21" in codigos or "G20" in codigos:
            sal.append("SA")  # coordenadas absolutas
        # G90, G17, G94, G40, G49, G43... no tienen equivalente: se omiten
    return sal


UNIDADES_HPGL_POR_MM = 40  # HPGL mide en pasos de 0.025 mm


def _a_hpgl(lineas: list[str]) -> list[str]:
    """Traduce el programa a HPGL (plotters y cortadores de vinil). La "pluma"
    baja cuando la herramienta corta: en un programa con Z, cuando Z es
    negativa; en uno sin Z (láser), mientras el láser está encendido. Los
    rápidos (G0) siempre van con la pluma arriba. El avance F pasa a VS
    (cm/s); la potencia y las rpm no existen en HPGL y se omiten."""
    usa_z = any(re.search(r"(?<![A-Za-z])Z-?\d", l) for l in lineas if not l.startswith("("))
    sal = ["IN", "SP1"]
    x = y = None
    z = None
    encendido = False
    abajo = False
    tramo: list[str] = []
    vs_puesta = None

    vistos: set[str] = set()

    def cerrar():
        nonlocal tramo
        if tramo:
            texto = "PD" + ",".join(tramo)
            if texto not in vistos:  # una segunda pasada por el mismo contorno no se vuelve a dibujar
                vistos.add(texto)
                sal.append(texto)
            tramo = []

    def pasos(v: float) -> int:
        return int(round(v * UNIDADES_HPGL_POR_MM))

    for l in lineas:
        t = l.strip()
        if not t or t.startswith(("(", ";")):
            continue
        pal = {m.group(1): float(m.group(2)) for m in _PALABRAS_G.finditer(t) if m.group(1) in "XYZFS"}
        codigos = [f"{m.group(1)}{int(float(m.group(2)))}" for m in _PALABRAS_G.finditer(t) if m.group(1) in "GM"]
        if "M3" in codigos or "M4" in codigos:
            encendido = True
        elif "M5" in codigos:
            encendido = False
        mov = next((c for c in codigos if c in ("G0", "G1")), None)
        if not mov:
            continue
        if "Z" in pal:
            z = pal["Z"]
        nx, ny = pal.get("X", x), pal.get("Y", y)
        if "X" not in pal and "Y" not in pal:
            # solo cambió la altura: puede bajar o subir la pluma en el mismo punto
            if mov == "G1" and usa_z and z is not None and z < 0 and not abajo and x is not None:
                cerrar()
                sal.append(f"PU{pasos(x)},{pasos(y)}")
                abajo = True
            elif abajo and usa_z and (z is None or z >= 0):
                cerrar()
                abajo = False
            elif abajo and usa_z and mov == "G1":
                cerrar()  # bajó otra pasada: el siguiente tramo se compara con los ya dibujados
            continue
        corta = mov == "G1" and ((z is not None and z < 0) if usa_z else encendido)
        if mov == "G1" and "F" in pal:
            vs = round(pal["F"] / 600, 1)
            if vs > 0 and vs != vs_puesta:
                cerrar()
                sal.append(f"VS{vs:g}")
                vs_puesta = vs
        if corta:
            if not abajo:
                cerrar()
                if x is not None:
                    sal.append(f"PU{pasos(x)},{pasos(y)}")
                abajo = True
            tramo.append(f"{pasos(nx)},{pasos(ny)}")
        else:
            cerrar()
            abajo = False
            sal.append(f"PU{pasos(nx)},{pasos(ny)}")
        x, y = nx, ny
    cerrar()
    sal += ["PU", "SP0"]
    return [l for i, l in enumerate(sal) if i == 0 or l != sal[i - 1]]


POSTS_PLASMA = ("mach3", "linuxcnc", "grbl", "mach3_pulg", "plasma_codigos_m")


_LIMITES_RECETA = (("avance", 10, 30000), ("penetracion", 5, 10000), ("profundidad_pasada", 0.05, 50), ("rpm", 500, 60000))


def validar_material_propio(datos) -> tuple[dict | None, str]:
    """Material de la biblioteca del cliente: {nombre, notas, por_diametro:
    {"6": {avance, penetracion, profundidad_pasada, rpm}}}. Devuelve el
    material limpio o el motivo por el que no sirve."""
    if not isinstance(datos, dict) or not isinstance(datos.get("por_diametro"), dict) or not datos["por_diametro"]:
        return None, "El material propio no trae su tabla de corte."
    if len(datos["por_diametro"]) > 20:
        return None, "El material propio trae demasiados diámetros (máximo 20)."
    tabla: dict = {}
    for d, r in datos["por_diametro"].items():
        try:
            dia = float(d)
        except (TypeError, ValueError):
            return None, f"El diámetro «{d}» del material propio no es un número."
        if not (math.isfinite(dia) and 0.1 <= dia <= 30) or not isinstance(r, dict):
            return None, f"El diámetro {d} del material propio no es válido (0.1 a 30 mm)."
        fila = {}
        for campo, lo, hi in _LIMITES_RECETA:
            try:
                v = float(r.get(campo))
            except (TypeError, ValueError):
                return None, f"Al material propio le falta «{campo}» en el diámetro {d}."
            if not (math.isfinite(v) and lo <= v <= hi):
                return None, f"En el material propio, «{campo}» del diámetro {d} debe estar entre {lo} y {hi}."
            fila[campo] = int(round(v)) if campo == "rpm" else v
        tabla[(str(int(dia)) if dia.is_integer() else str(dia))] = fila
    return {"nombre": str(datos.get("nombre") or "Material propio")[:40], "notas": str(datos.get("notas") or "")[:200], "por_diametro": tabla}, ""


def _positivo(v) -> float:
    try:
        n = float(v)
    except (TypeError, ValueError):
        return 0.0
    return n if math.isfinite(n) and n > 0 else 0.0


def avisos_de_maquina(maquina: dict, tipo_maquina: str, lineas: list[str], xs, ys, espesor: float, seguridad: float) -> list[str]:
    """Compara el programa con la ficha de la máquina (mesa, husillo, avance).
    Sólo avisa: no cambia lo que se programó. Lo que la ficha no trae (0) no se revisa."""
    a: list[str] = []
    ejes = int(_positivo(maquina.get("ejes")) or 3)
    if ejes > 3:
        a.append(f"Esta máquina es de {ejes} ejes: el CAM 2D programa solo X, Y y Z. Para usar los ejes rotativos usa el CAM 3D y multieje.")
    mx, my, mz = _positivo(maquina.get("mesa_x")), _positivo(maquina.get("mesa_y")), _positivo(maquina.get("mesa_z"))
    if mx and max(xs) > mx + 0.01:
        a.append(f"La pieza llega hasta X {max(xs):.0f} mm y tu mesa recorre {mx:.0f} mm: no cabe a lo largo de X.")
    if my and max(ys) > my + 0.01:
        a.append(f"La pieza llega hasta Y {max(ys):.0f} mm y tu mesa recorre {my:.0f} mm: no cabe a lo largo de Y.")
    if mz and tipo_maquina == "router" and espesor + seguridad > mz:
        a.append(f"El material ({espesor:g} mm) más la altura de seguridad ({seguridad:g} mm) suman más que el recorrido en Z de tu máquina ({mz:.0f} mm).")
    rpm_max, avance_max = _positivo(maquina.get("rpm_max")), _positivo(maquina.get("avance_max"))
    if rpm_max and tipo_maquina == "router":
        pedidas = [int(m.group(1)) for l in lineas if not l.startswith("(") for m in [re.search(r"(?<![A-Za-z])S(\d+)", l)] if m]
        if pedidas and max(pedidas) > rpm_max:
            a.append(f"El programa pide hasta {max(pedidas)} rpm y tu husillo llega a {rpm_max:.0f}: baja las rpm de la fresa o revisa la ficha de la máquina.")
    if avance_max:
        avances = [float(m.group(1)) for l in lineas if l.startswith("G1") for m in [re.search(r"F(\d+(?:\.\d+)?)", l)] if m]
        if avances and max(avances) > avance_max:
            a.append(f"El programa pide hasta {max(avances):.0f} mm/min de avance y tu máquina da {avance_max:.0f}: la máquina irá más lento de lo calculado.")
    return a


def _num_g(v: float) -> str:
    t = f"{v:.3f}".rstrip("0").rstrip(".")
    return "0" if t in ("", "-0") else t


def con_cero_z_en_cama(lineas: list[str], espesor: float) -> list[str]:
    """Pasa el programa de "Z0 en la cara de arriba del material" a "Z0 en la cama
    de la máquina": a cada Z se le suma el espesor. Los comentarios no se tocan.
    Así la cara de arriba queda en Z=espesor y el fondo de un corte pasante en Z=0."""
    salida = []
    for l in lineas:
        if l.startswith(("(", ";")):
            salida.append(l)
            continue
        codigo, sep, nota = l.partition("(")
        codigo = re.sub(r"(?<![A-Za-z])Z(-?\d+(?:\.\d+)?)", lambda m: "Z" + _num_g(float(m.group(1)) + espesor), codigo)
        salida.append(codigo + sep + nota)
    return salida


_G1_XY = re.compile(r"^G1 X(-?\d+\.\d+) Y(-?\d+\.\d+) F(\d+)$")
_POS_XY = re.compile(r"(?<![A-Za-z])([XY])(-?\d+(?:\.\d+)?)")


def _circulo(a, b, c):
    """Centro y radio del círculo que pasa por tres puntos; None si están en línea."""
    d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]))
    if abs(d) < 1e-9:
        return None
    a2, b2, c2 = a[0] ** 2 + a[1] ** 2, b[0] ** 2 + b[1] ** 2, c[0] ** 2 + c[1] ** 2
    cx = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d
    cy = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d
    return cx, cy, math.hypot(a[0] - cx, a[1] - cy)


def _es_arco(pts, tol: float):
    """Si los puntos (5 o más) caen sobre un mismo arco devuelve (cx, cy, r, horario).
    Condiciones: todos los puntos a menos de `tol` del círculo, siempre girando
    hacia el mismo lado, cada tramo corto frente al radio (un hexágono no es un
    círculo) y el arco completo de media vuelta o menos."""
    if len(pts) < 5:
        return None
    c = _circulo(pts[0], pts[len(pts) // 2], pts[-1])
    if not c:
        return None
    cx, cy, r = c
    if r < 0.3 or r > 5000:
        return None
    giro = 0.0
    lado = 0
    for i, p in enumerate(pts):
        if abs(math.hypot(p[0] - cx, p[1] - cy) - r) > tol:
            return None
        if i == 0:
            continue
        q = pts[i - 1]
        cuerda = math.hypot(p[0] - q[0], p[1] - q[1])
        if cuerda > 2 * r:
            return None
        paso = 2 * math.asin(min(1.0, cuerda / (2 * r)))
        # flecha del tramo: lo que la recta se mete respecto al arco verdadero
        if paso > math.radians(30) or r * (1 - math.cos(paso / 2)) > 0.1:
            return None
        cruz = (q[0] - cx) * (p[1] - cy) - (q[1] - cy) * (p[0] - cx)
        s = 1 if cruz > 0 else -1
        if lado and s != lado:
            return None
        lado = s
        giro += paso
        if giro > math.pi + 1e-6:
            return None
    return cx, cy, r, lado < 0


def con_arcos(lineas: list[str], tol: float = 0.01) -> tuple[list[str], int]:
    """Cambia las tiras de tramos rectos cortos que forman una curva por arcos
    G2/G3 (plano XY, centro con I J medidos desde el punto de inicio). El
    programa sale más corto y la máquina recorre la curva de un jalón en vez de
    frenar en cada tramito. Sólo toca tramos en XY al mismo avance y sin Z: las
    bajadas, rampas, pestañas y traslados quedan igual. Devuelve las líneas y
    cuántos arcos escribió."""
    salida: list[str] = []
    arcos = 0
    x = y = 0.0
    i = 0
    n = len(lineas)
    while i < n:
        m = _G1_XY.match(lineas[i])
        if not m:
            l = lineas[i]
            if not l.startswith(("(", ";")):
                for eje, v in _POS_XY.findall(l.partition("(")[0]):
                    if eje == "X":
                        x = float(v)
                    else:
                        y = float(v)
            salida.append(l)
            i += 1
            continue
        # tira de G1 X Y seguidos con el mismo avance
        f = m.group(3)
        j = i
        pts = [(x, y)]
        while j < n:
            mj = _G1_XY.match(lineas[j])
            if not mj or mj.group(3) != f:
                break
            pts.append((float(mj.group(1)), float(mj.group(2))))
            j += 1
        k = 0  # pts[k] es donde está la fresa; lineas[i + k] lleva a pts[k + 1]
        while k < len(pts) - 1:
            fin = None
            if k + 4 < len(pts) and _es_arco(pts[k:k + 5], tol):
                e = k + 4
                arco = _es_arco(pts[k:e + 1], tol)
                while e + 1 < len(pts) and e - k < 400:
                    sig = _es_arco(pts[k:e + 2], tol)
                    if not sig:
                        break
                    e += 1
                    arco = sig
                fin = e
            if fin is None:
                salida.append(lineas[i + k])
                k += 1
                continue
            cx, cy, r, horario = arco
            ini, ult = pts[k], pts[fin]
            # centro sobre la mediatriz de inicio y fin (ya redondeados a milésimas):
            # así el radio medido desde los dos extremos es el mismo y el control no lo rechaza
            mx, my = (ini[0] + ult[0]) / 2, (ini[1] + ult[1]) / 2
            dx, dy = ult[0] - ini[0], ult[1] - ini[1]
            media = math.hypot(dx, dy) / 2
            alto = math.sqrt(max(r * r - media * media, 0.0))
            nx, ny = -dy / (2 * media), dx / (2 * media)
            if (mx + nx * alto - cx) ** 2 + (my + ny * alto - cy) ** 2 > (mx - nx * alto - cx) ** 2 + (my - ny * alto - cy) ** 2:
                alto = -alto
            cx, cy = mx + nx * alto, my + ny * alto
            ij = [f"{v:.3f}".replace("-0.000", "0.000") for v in (cx - ini[0], cy - ini[1])]
            salida.append(f"{'G2' if horario else 'G3'} X{ult[0]:.3f} Y{ult[1]:.3f} I{ij[0]} J{ij[1]} F{f}")
            arcos += 1
            k = fin
        x, y = pts[-1]
        i = j
    return salida, arcos


def texto_para_maquina(lineas: list[str], post: str) -> str:
    """El programa como lo lee el controlador: sin comentarios si no los
    acepta, con "%" y número de programa si los pide, y con fin de línea de
    Windows para los que se cargan desde su software de escritorio."""
    perfil = POSTS.get(post, POSTS["mach3"])
    salida = [l for l in lineas if perfil["comentarios"] or not l.startswith("(")]
    if perfil.get("comentario") == ";":
        salida = ["; " + l[1:-1] if l.startswith("(") and l.endswith(")") else l for l in salida]
    if perfil.get("unidades") == "pulg":
        salida = [l if l.startswith(("(", ";")) else _a_pulgadas(l) for l in salida]
    if perfil.get("ceros_g"):
        # G0 → G00, G1 → G01...: así los escribe la configuración de StarCAM
        salida = [l if l.startswith(("(", ";")) else re.sub(r"^G(\d)(?!\d)", r"G0\1", l) for l in salida]
    if perfil.get("formato") == "hpgl":
        salida = _a_hpgl(salida)
        salida = [l + ";" for l in salida]
    if perfil.get("formato") == "sbp":
        pul = perfil.get("unidades") == "pulg"
        salida = ["'HETNA CAM Studio 2D - OpenSBP: las medidas salen en " + ("PULGADAS" if pul else "MILIMETROS") + "; el control de ShopBot debe estar en " + ("pulgadas" if pul else "mm")] + _a_sbp(salida, pul)
    if perfil["programa"]:
        salida = [perfil["programa"]] + salida
    if perfil["envolver"]:
        salida = ["%"] + salida + ["%"]
    nl = "\r\n" if perfil["crlf"] else "\n"
    return nl.join(salida) + nl


class Gcode:
    def __init__(self, post: str, seguridad: float, laser: bool, smax: float):
        self.post = post
        self.seg = seguridad
        self.laser = laser
        self.perfil = POSTS.get(post, POSTS["mach3"])
        # sin eje Z en el programa: láser, o plasma de control industrial
        self.sinz = laser or bool(self.perfil.get("sin_z"))
        self.smax = smax
        self.lineas: list[str] = []
        self.x = 0.0
        self.y = 0.0
        self.z = seguridad
        # "optimo": figuras en orden de cercanía (menos recorrido en vacío);
        # "archivo": en el orden en que vienen en el dibujo
        self.orden = "optimo"
        # Al arrancar no se sabe dónde está la máquina: el primer traslado se
        # escribe siempre, aunque la figura empiece justo en X0 Y0.
        self.ubicado = False
        self.corte = 0.0
        self.rapido = 0.0
        self.minutos = 0.0
        # Entrada en rampa (mm de recorrido para bajar cada pasada). 0 = la
        # fresa baja en vertical, como antes.
        self.rampa = 0.0

    def c(self, texto: str):
        self.lineas.append(f"({texto.replace('(', '[').replace(')', ']')})")

    def emitir(self, linea: str):
        self.lineas.append(linea)
        if len(self.lineas) > MAX_LINEAS:
            raise OverflowError("demasiadas líneas")

    def subir(self):
        if not self.sinz and self.z < self.seg:
            self.emitir(f"G0 Z{self.seg:.3f}")
            self.z = self.seg

    def subir_a(self, z: float):
        """Sube hasta z (la altura de seguridad) aunque ya esté en la de transición."""
        if not self.sinz and self.z < z:
            self.emitir(f"G0 Z{z:.3f}")
            self.z = z

    def ir(self, x: float, y: float):
        d = math.hypot(x - self.x, y - self.y)
        if d < 1e-4 and self.ubicado:
            return
        self.subir()
        self.emitir(f"G0 X{x:.3f} Y{y:.3f}")
        self.ubicado = True
        self.rapido += d
        self.minutos += d / 5000
        self.x, self.y = x, y

    def bajar(self, z: float, f: float):
        if self.sinz:
            return
        self.emitir(f"G1 Z{z:.3f} F{f:.0f}")
        self.minutos += abs(self.z - z) / max(1, f)
        self.z = z

    def mover(self, x: float, y: float, f: float, z: float | None = None):
        d = math.hypot(x - self.x, y - self.y)
        if d < 1e-4 and (z is None or abs(z - self.z) < 1e-4):
            return
        if z is not None and not self.sinz:
            self.emitir(f"G1 X{x:.3f} Y{y:.3f} Z{z:.3f} F{f:.0f}")
            self.z = z
        else:
            self.emitir(f"G1 X{x:.3f} Y{y:.3f} F{f:.0f}")
        self.corte += d
        self.minutos += d / max(1, f)
        self.x, self.y = x, y

    def encender_laser(self, potencia: float):
        s = max(0, min(self.smax, self.smax * potencia / 100))
        self.emitir(f"M4 S{s:.0f}" if self.post == "laser_grbl" else f"M3 S{s:.0f}")

    def apagar_laser(self):
        self.emitir("M5")

    # --- Plasma: el cero de Z es la cara superior de la lámina ---------------
    def perforar(self, altura_perforacion: float, retardo: float, altura_corte: float, descenso: float):
        """Baja a la altura de perforación, enciende el arco, espera a que
        perfore y baja a la altura de corte. (M3 = encender el soplete.)"""
        if self.sinz:
            # control industrial: un código M enciende el soplete y el control
            # maneja la altura solo
            self.emitir(self.perfil["plasma_enciende"])
            if retardo > 0:
                self.emitir(f"G4 P{retardo:.2f}")
                self.minutos += retardo / 60
            return
        self.emitir(f"G0 Z{altura_perforacion:.3f}")
        self.z = altura_perforacion
        self.emitir("M3")
        if retardo > 0:
            self.emitir(f"G4 P{retardo:.2f}")
            self.minutos += retardo / 60
        self.emitir(f"G1 Z{altura_corte:.3f} F{descenso:.0f}")
        self.minutos += abs(altura_perforacion - altura_corte) / max(1, descenso)
        self.z = altura_corte

    def apagar_plasma(self):
        self.emitir(self.perfil["plasma_apaga"] if self.sinz else "M5")


def _punto_a(anillo, dist: float):
    """Punto a `dist` mm desde el inicio del anillo, y el índice del vértice
    que sigue a ese punto."""
    rec = 0.0
    for i in range(1, len(anillo)):
        (x1, y1), (x2, y2) = anillo[i - 1], anillo[i]
        L = math.hypot(x2 - x1, y2 - y1)
        if rec + L >= dist and L > 1e-9:
            u = (dist - rec) / L
            return (x1 + (x2 - x1) * u, y1 + (y2 - y1) * u), i
        rec += L
    return anillo[-1], len(anillo) - 1


def _recorrer_en_rampa(g: Gcode, anillo, z: float, f: float, fz: float) -> bool:
    """Anillo cerrado entrando en rampa: baja de la cara del material (o de la
    pasada anterior) a `z` mientras avanza `g.rampa` mm siguiendo el contorno
    — si el contorno es más corto, da varias vueltas bajando, en hélice —, y
    luego da una vuelta completa a `z`. Cuida la fresa (no entra de punta) y
    deja menos marca. Con g.rampa = 0 no hace nada y se baja en vertical."""
    if g.laser or g.rampa <= 0 or len(anillo) < 3:
        return False
    if math.hypot(anillo[0][0] - anillo[-1][0], anillo[0][1] - anillo[-1][1]) > 1e-3:
        return False  # sólo contornos cerrados
    per = _largo(anillo)
    if per < 0.5:
        return False
    g.ir(anillo[0][0], anillo[0][1])
    z0 = min(g.z, 0.0)
    if z >= z0 - 1e-4:
        return False
    if g.z > z0 + 1e-4:
        g.bajar(z0, fz)  # del aire a la cara del material (o a la pasada anterior)
    # Nunca más empinada que ~25° aunque la rampa pedida sea corta
    D = max(g.rampa, (z0 - z) / math.tan(math.radians(25)))
    D = min(D, per * 20)
    f_rampa = min(f, fz * 2)
    total = D + per  # bajando D mm y luego una vuelta completa a la profundidad
    rec = 0.0
    while rec < total - 1e-6:
        for i in range(1, len(anillo)):
            (x1, y1), (x2, y2) = anillo[i - 1], anillo[i]
            Lseg = math.hypot(x2 - x1, y2 - y1)
            if Lseg < 1e-9:
                continue
            a_, b_ = rec, rec + Lseg
            # partir el segmento donde termina la rampa y donde termina la vuelta
            cortes = sorted({a_, b_, *[c for c in (D, total) if a_ < c < b_]})
            for c in cortes[1:]:
                u = (c - a_) / Lseg
                x, y = x1 + (x2 - x1) * u, y1 + (y2 - y1) * u
                if c <= D + 1e-9:
                    g.mover(x, y, f_rampa, z0 + (z - z0) * (c / D))
                else:
                    g.mover(x, y, f)
                if c >= total - 1e-9:
                    return True
            rec = b_
    return True


def _recorrer(g: Gcode, anillo, z: float, f: float, fz: float, tramos=(), z_pestana: float | None = None):
    """Un anillo (o trazo) a la profundidad z, subiendo a z_pestana dentro de
    los tramos de pestaña (distancias acumuladas desde el inicio)."""
    if not tramos and _recorrer_en_rampa(g, anillo, z, f, fz):
        return
    g.ir(anillo[0][0], anillo[0][1])
    g.bajar(z, fz)
    if not tramos:
        for x, y in anillo[1:]:
            g.mover(x, y, f)
        return
    rec = 0.0
    for i in range(1, len(anillo)):
        (x1, y1), (x2, y2) = anillo[i - 1], anillo[i]
        L = math.hypot(x2 - x1, y2 - y1)
        if L < 1e-6:
            continue
        # cortes del segmento en los bordes de las pestañas
        marcas = sorted({0.0, L, *[t - rec for par in tramos for t in par if rec < t < rec + L]})
        for a, b in zip(marcas, marcas[1:]):
            medio = rec + (a + b) / 2
            dentro = any(ini <= medio <= fin for ini, fin in tramos)
            zz = z_pestana if dentro and z_pestana is not None and z_pestana > z else z
            if abs(zz - g.z) > 1e-4:
                g.bajar(zz, fz)
            u = b / L
            g.mover(x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, f)
        rec += L


def _pestanas(anillo, cuantas: int, largo: float, diametro: float = 0.0):
    """Tramos donde la fresa sube. `largo` es el material que debe quedar: la
    fresa se come un radio por cada lado, así que el tramo levantado mide el
    largo más el diámetro."""
    largo += diametro
    per = _largo(anillo)
    # en una pieza chica caben menos: mejor dos pestañas que ninguna
    while cuantas > 2 and per < largo * cuantas * 3:
        cuantas -= 1
    if cuantas <= 0 or per < largo * cuantas * 3:
        return []
    paso = per / cuantas
    return [(i * paso + paso / 2 - largo / 2, i * paso + paso / 2 + largo / 2) for i in range(cuantas)]


def _profundidades(total: float, pasada: float) -> list[float]:
    n = max(1, math.ceil(total / max(0.1, pasada) - 1e-6))
    return [-min(total, total * (i + 1) / n) for i in range(n)]


# --- Operaciones -----------------------------------------------------------


def _por_cercania(g, items, punto):
    """Reordena `items` visitando siempre el más cercano a donde está la
    herramienta (vecino más cercano). `punto(item)` da donde empieza cada
    uno. Con orden "archivo" no cambia nada. Es estable: a igual distancia
    se respeta el orden original."""
    if getattr(g, "orden", "optimo") != "optimo" or len(items) < 3:
        return list(items)
    pendientes = list(items)
    x, y = g.x, g.y
    salida = []
    while pendientes:
        mejor = min(range(len(pendientes)), key=lambda i: math.hypot(punto(pendientes[i])[0] - x, punto(pendientes[i])[1] - y))
        it = pendientes.pop(mejor)
        salida.append(it)
        x, y = punto(it)
    return salida


def _profundidad_de_anidado(trazos):
    """Cuántas figuras cerradas contiene cada trazo cerrado por fuera (0 = exterior)."""
    polys = {}
    for i, t in enumerate(trazos):
        if t.cerrado and len(t.pts) >= 3:
            q = Polygon(t.pts)
            if not q.is_valid:
                q = q.buffer(0)
            if not q.is_empty:
                polys[i] = q
    prof = {}
    for i, q in polys.items():
        pt = Point(trazos[i].pts[0])
        prof[i] = sum(1 for j, o in polys.items() if j != i and o.area > q.area and o.bounds[0] <= pt.x <= o.bounds[2] and o.bounds[1] <= pt.y <= o.bounds[3] and o.contains(pt))
    return prof


def op_contorno(g, polys, modo, r, prof, receta, pestanas, altura_pestana, avisos, nombre, sobre=0.0, alivio="ninguno", largo_pestana=6.0,
                piel=0.0, piel_area_mm2=0.0):
    """piel > 0 = «piel de cebolla»: las piezas de menos de `piel_area_mm2` no se cortan hasta el fondo
    en su turno; se les deja una lámina de `piel` mm que las mantiene en su lugar mientras se corta lo
    demás, y al final de la operación una pasada las suelta. Van sin pestañas: la piel hace ese trabajo."""
    figuras = 0
    con_piel = []  # anillos de las piezas chicas, para la pasada final
    if modo == "corte":
        # barrenos por dentro primero, luego el borde por fuera
        exteriores, interiores = [], []
        for i, p in enumerate(polys):
            (interiores if any(j != i and o.contains(p) for j, o in enumerate(polys)) else exteriores).append(p)
        inicio = lambda q: q.exterior.coords[0]  # noqa: E731
        interiores = _por_cercania(g, interiores, inicio)
        exteriores = _por_cercania(g, exteriores, inicio)
        trabajos = [(p, -r, False) for p in interiores] + [(p, r, True) for p in exteriores]
    else:
        polys = _por_cercania(g, polys, lambda q: q.exterior.coords[0])
        trabajos = [(p, r if modo == "fuera" else -r, modo == "fuera") for p in polys]
    # alivios en las esquinas que la fresa no alcanza (afuera si el desfase es positivo)
    if alivio in ("hueso", "t"):
        trabajos = [(aliviar(p, r, d > 0, alivio), d, cp) for p, d, cp in trabajos]
    chicos = 0
    for p, desfase, con_pestanas in trabajos:
        def anillos_a(d, p=p):
            return _anillos(p.buffer(d, join_style=2 if d > 0 else 1, quad_segs=8)) if abs(d) > 1e-6 else _anillos(p)

        anillos = anillos_a(desfase)
        if not anillos:
            chicos += 1
            continue
        figuras += 1
        # piel de cebolla: sólo en piezas que se sueltan (las que llevarían pestañas) y que son chicas
        lleva_piel = bool(piel > 0 and con_pestanas and p.area < piel_area_mm2)
        if lleva_piel:
            hasta_piel = prof - piel
            desb = anillos_a(desfase + math.copysign(sobre, desfase)) if sobre > 0 and abs(desfase) > 1e-6 else []
            for anillo in (desb or anillos):
                if len(anillo) < 3:
                    continue
                for z in _profundidades(hasta_piel, receta["profundidad_pasada"]):
                    _recorrer(g, anillo, z, receta["avance"], receta["penetracion"])
                g.subir()
            if desb:  # acabado sobre la línea, también hasta la piel
                for anillo in anillos:
                    if len(anillo) >= 3:
                        _recorrer(g, anillo, -hasta_piel, receta["avance"], receta["penetracion"])
                g.subir()
            con_piel.extend(a for a in anillos if len(a) >= 3)
            continue
        lleva_pestanas = bool(con_pestanas and pestanas)
        z_pest = -(prof - altura_pestana)
        desbaste = anillos_a(desfase + math.copysign(sobre, desfase)) if sobre > 0 and abs(desfase) > 1e-6 else []
        if desbaste:
            # Desbaste separado de la línea y una pasada de acabado sobre ella.
            # La zona de pestañas la corta sólo el acabado: así las pestañas
            # quedan donde deben y con todo su ancho.
            hasta = prof - altura_pestana if lleva_pestanas else prof
            for anillo in desbaste:
                if len(anillo) < 3:
                    continue
                for z in _profundidades(hasta, receta["profundidad_pasada"]):
                    _recorrer(g, anillo, z, receta["avance"], receta["penetracion"])
                g.subir()
            for anillo in anillos:
                if len(anillo) < 3:
                    continue
                _recorrer(g, anillo, -hasta, receta["avance"], receta["penetracion"])
                if lleva_pestanas:
                    tramos = _pestanas(anillo, pestanas, largo_pestana, 2 * r)
                    for z in _profundidades(altura_pestana, receta["profundidad_pasada"]):
                        _recorrer(g, anillo, -hasta + z, receta["avance"], receta["penetracion"], tramos, z_pest)
            g.subir()
            continue
        for anillo in anillos:
            if len(anillo) < 3:
                continue
            zs = _profundidades(prof, receta["profundidad_pasada"])
            for z in zs:
                tramos = _pestanas(anillo, pestanas, largo_pestana, 2 * r) if (lleva_pestanas and z < z_pest) else []
                _recorrer(g, anillo, z, receta["avance"], receta["penetracion"], tramos, z_pest)
        g.subir()
    if con_piel:
        # Pasada final: ya está cortado todo lo demás; ahora sí se sueltan las piezas chicas
        g.c(f"Piel de cebolla: pasada final que suelta {len(con_piel)} pieza(s) chica(s)")
        for anillo in con_piel:
            _recorrer(g, anillo, -prof, receta["avance"], receta["penetracion"])
            g.subir()
        avisos.append(f"{nombre}: {len(con_piel)} pieza(s) chica(s) van con piel de cebolla de {piel:g} mm y sin pestañas: se sueltan en la última pasada. Detén la máquina al terminar antes de retirarlas.")
    if chicos:
        avisos.append(f"{nombre}: {chicos} figura(s) más chicas que la fresa se saltaron. Usa una fresa más delgada.")
    return figuras


def op_linea(g, trazos, prof, receta):
    n = 0
    for t in _por_cercania(g, [t for t in trazos if t.pts], lambda t: t.pts[0]):
        pts = list(t.pts) + ([t.pts[0]] if t.cerrado else [])
        if len(pts) < 2:
            continue
        n += 1
        for z in _profundidades(prof, receta["profundidad_pasada"]):
            # trazo abierto: ida y vuelta para no levantar entre pasadas
            _recorrer(g, pts, z, receta["avance"], receta["penetracion"])
            if not t.cerrado:
                pts = pts[::-1]
        g.subir()
    return n


def _muestrear(pts, paso: float, marcas=()):
    """Puntos (x, y, s) a lo largo de un trazo, cada `paso` mm como máximo y
    con un punto exacto en cada distancia de `marcas`."""
    salida = [(pts[0][0], pts[0][1], 0.0)]
    rec = 0.0
    for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
        L = math.hypot(x2 - x1, y2 - y1)
        if L < 1e-9:
            continue
        cortes = sorted({L, *[m - rec for m in marcas if rec < m < rec + L]})
        a = 0.0
        for b in cortes:
            n = max(1, math.ceil((b - a) / paso))
            for i in range(1, n + 1):
                u = (a + (b - a) * i / n) / L
                salida.append((x1 + (x2 - x1) * u, y1 + (y2 - y1) * u, rec + u * L))
            a = b
        rec += L
    return salida


def op_acanalado(g, trazos, prof, receta, rampa):
    """Canal que sigue la línea y entra y sale del material en rampa: en las
    puntas la fresa está a ras y baja a toda la profundidad a `rampa` mm."""
    n = 0
    for t in trazos:
        pts = list(t.pts) + ([t.pts[0]] if t.cerrado else [])
        L = _largo(pts)
        if len(pts) < 2 or L < 0.5:
            continue
        n += 1
        r = 0.0 if t.cerrado else min(rampa, L / 2)
        puntos = _muestrear(pts, 2.0 if r else 1e9, (r, L - r) if r else ())
        factor = (lambda s_: min(1.0, s_ / r, (L - s_) / r)) if r else (lambda s_: 1.0)
        ida = True
        for z in _profundidades(prof, receta["profundidad_pasada"]):
            camino = puntos if ida else puntos[::-1]
            g.ir(camino[0][0], camino[0][1])
            g.bajar(z * factor(camino[0][2]), receta["penetracion"])
            for x, y, s_ in camino[1:]:
                g.mover(x, y, receta["avance"], z * factor(s_))
            if not t.cerrado:
                ida = not ida
        g.subir()
    return n


def op_textura(g, polys, prof, receta, separacion, angulo, onda, avisos):
    """Surcos paralelos cuya profundidad sube y baja en ondas, con el arranque
    de cada surco desfasado: el aspecto de tallado a mano."""
    region = _region(polys)
    if region.is_empty:
        return 0
    azar = random.Random(20240607)  # siempre el mismo dibujo para el mismo archivo
    a = math.radians(angulo)
    d, nrm = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    x0, y0, x1, y1 = region.bounds
    esquinas = [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]
    bs = [px * nrm[0] + py * nrm[1] for px, py in esquinas]
    ts = [px * d[0] + py * d[1] for px, py in esquinas]
    hechos, ida = 0, True
    b = min(bs) + separacion / 2
    while b < max(bs):
        linea = LineString([(nrm[0] * b + d[0] * (min(ts) - 1), nrm[1] * b + d[1] * (min(ts) - 1)),
                            (nrm[0] * b + d[0] * (max(ts) + 1), nrm[1] * b + d[1] * (max(ts) + 1))])
        tramos = [t for t in _anillos(linea.intersection(region)) if _largo(t) > 1.0]
        fase = azar.uniform(0, onda)
        estira = azar.uniform(0.8, 1.25)
        for tramo in (tramos if ida else [t[::-1] for t in tramos[::-1]]):
            puntos = _muestrear(tramo, max(0.5, onda / 24))
            L = puntos[-1][2]
            # a ras en las dos puntas y en cada valle de la onda
            hondo = lambda s_: -prof * (0.5 - 0.5 * math.cos(2 * math.pi * (s_ + fase) / (onda * estira))) * min(1.0, s_ / 3.0, (L - s_) / 3.0)
            g.ir(puntos[0][0], puntos[0][1])
            g.bajar(0.0, receta["penetracion"])
            for x, y, s_ in puntos[1:]:
                g.mover(x, y, receta["avance"], hondo(s_))
            g.subir()
            hechos += 1
        ida = not ida
        b += separacion
    return 1 if hechos else 0


def op_planeado(g, polys, r, prof, receta, traslape, angulo, pasar_borde, avisos):
    """Rectificar una cara (la cama de sacrificio o un tablón): pasadas
    paralelas de ida y vuelta sobre toda el área, enlazadas sin subir la fresa.
    Con `pasar_borde` el centro de la fresa llega hasta la orilla del área, así
    no queda un escalón en el contorno; sin él la fresa se queda adentro."""
    region = _region(polys)
    if region.is_empty:
        return 0
    zona = region if pasar_borde else region.buffer(-r, join_style=1, quad_segs=6)
    if zona.is_empty:
        avisos.append("Planeado: la fresa no cabe en el área sin pasarse del borde.")
        return 0
    paso = max(0.2, 2 * r * (1 - traslape))
    a = math.radians(angulo)
    d, nrm = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
    x0, y0, x1, y1 = zona.bounds
    esquinas = [(x0, y0), (x1, y0), (x0, y1), (x1, y1)]
    bs = [px * nrm[0] + py * nrm[1] for px, py in esquinas]
    ts = [px * d[0] + py * d[1] for px, py in esquinas]
    # las líneas se reparten parejo de orilla a orilla: la primera y la última caen sobre el borde de la zona
    ancho = max(bs) - min(bs)
    cuantas = max(1, math.ceil(ancho / paso - 1e-9))
    lineas = []
    for k in range(cuantas + 1):
        b = min(bs) + ancho * k / cuantas
        b = min(max(b, min(bs) + 1e-4), max(bs) - 1e-4)
        corte = LineString([(nrm[0] * b + d[0] * (min(ts) - 1), nrm[1] * b + d[1] * (min(ts) - 1)),
                            (nrm[0] * b + d[0] * (max(ts) + 1), nrm[1] * b + d[1] * (max(ts) + 1))])
        tramos = [t for t in _anillos(corte.intersection(zona)) if _largo(t) > 0.05]
        tramos.sort(key=lambda t: t[0][0] * d[0] + t[0][1] * d[1])
        lineas.append([[t[0], t[-1]] if (t[0][0] * d[0] + t[0][1] * d[1]) <= (t[-1][0] * d[0] + t[-1][1] * d[1]) else [t[-1], t[0]] for t in tramos])
    if not any(lineas):
        return 0
    permitida = zona.buffer(0.05)
    for z in _profundidades(prof, receta["profundidad_pasada"]):
        ida = True
        for tramos in lineas:
            for tramo in (tramos if ida else [t[::-1] for t in tramos[::-1]]):
                (ax, ay), (bx, by) = tramo
                enlace = LineString([(g.x, g.y), (ax, ay)])
                # de una línea a la siguiente se pasa cortando si el puente queda dentro del área; si no, se sube
                if g.z == z and enlace.length <= 2.5 * paso + 1e-6 and permitida.covers(enlace):
                    g.mover(ax, ay, receta["avance"])
                else:
                    g.ir(ax, ay)
                    g.bajar(z, receta["penetracion"])
                g.mover(bx, by, receta["avance"])
            if tramos:
                ida = not ida
        g.subir()
    return 1


def op_chaflan(g, polys, diam, angulo, ancho, punta_afuera, espesor, receta, avisos):
    """Bisel en la orilla de cada figura con fresa en V. La punta sigue la
    línea desplazada `punta_afuera` mm hacia el lado que se va a quitar y baja
    lo necesario para que el bisel mida `ancho` mm (medido en horizontal).
    Con la punta afuera corta el filo de la V y no la punta, que no tiene
    velocidad de corte. Devuelve (figuras, profundidad)."""
    region = _region(polys)
    if region.is_empty:
        return 0, 0.0
    t = math.tan(math.radians(max(10, min(150, angulo)) / 2))
    z = (ancho + punta_afuera) / t
    if z > espesor + 1e-6:
        avisos.append(f"Chaflán: para {ancho:g} mm de bisel la V bajaría {z:.2f} mm, más que el espesor ({espesor:g} mm). Se limitó al espesor: el bisel sale más angosto.")
        z = espesor
    if ancho + punta_afuera > diam / 2 + 1e-6:
        avisos.append(f"Chaflán: el bisel ({ancho:g} mm) más la punta afuera ({punta_afuera:g} mm) no caben en una V de Ø{diam:g} mm: quedaría un escalón. Usa una V más ancha o un bisel menor.")
    camino = region.buffer(punta_afuera, join_style=1, quad_segs=8) if punta_afuera > 0 else region
    hechos = 0
    for anillo in _anillos(camino):
        if len(anillo) < 2:
            continue
        for zz in _profundidades(z, receta["profundidad_pasada"]):
            _recorrer(g, anillo, zz, receta["avance"] * 0.8, receta["penetracion"])
        g.subir()
        hechos += 1
    return hechos, z


def medio_ancho_maximo(region, tol: float = 0.01) -> float:
    """La mitad del trazo más ancho de la figura: lo más que se puede meter la
    orilla hacia adentro antes de que la figura desaparezca."""
    if region.is_empty:
        return 0.0
    x0, y0, x1, y1 = region.bounds
    lo, hi = 0.0, max(x1 - x0, y1 - y0) / 2 + 1
    while hi - lo > tol:
        mid = (lo + hi) / 2
        if region.buffer(-mid, join_style=1, quad_segs=6).is_empty:
            hi = mid
        else:
            lo = mid
    return lo


def op_prisma(g, polys, diam, angulo, prof, completo, espesor, receta, avisos):
    """Letras y figuras en relieve con lomo afilado: la punta de la V sigue la
    orilla de la figura y sus flancos tallan un bisel hacia adentro. Con
    `completo` baja justo lo necesario para que los dos biseles del trazo más
    ancho se encuentren en una cresta a ras de la superficie. Devuelve
    (figuras, profundidad, ancho del trazo más ancho)."""
    region = _region(polys)
    if region.is_empty:
        return 0, 0.0, 0.0
    t = _tan_v(angulo)
    medio = medio_ancho_maximo(region)
    z = medio / t if completo else prof
    if z > espesor - 0.5:
        avisos.append(f"Prisma: para cerrar el lomo del trazo más ancho ({2 * medio:.1f} mm) la V bajaría {z:.1f} mm, casi todo el espesor ({espesor:g} mm). Se limitó a {max(0.5, espesor - 0.5):g} mm: ese trazo queda con la cima plana. Usa una V más abierta o un material más grueso.")
        z = max(0.5, espesor - 0.5)
    if z * t > diam / 2 + 1e-6:
        avisos.append(f"Prisma: a {z:.1f} mm de fondo el bisel mide {z * t:.1f} mm y no cabe en una V de Ø{diam:g} mm: quedaría un escalón en el lomo. Usa una V más ancha.")
    if not completo and z * t < medio - 0.05:
        avisos.append(f"Prisma: con {z:g} mm de fondo el trazo más ancho ({2 * medio:.1f} mm) queda con la cima plana. Para que cierre afilado enciende «Prisma completo» ({medio / t:.1f} mm).")
    hechos = 0
    for anillo in _anillos(region):
        if len(anillo) < 2:
            continue
        for zz in _profundidades(z, receta["profundidad_pasada"]):
            _recorrer(g, anillo, zz, receta["avance"] * 0.8, receta["penetracion"])
        g.subir()
        hechos += 1
    return hechos, z, 2 * medio


def forma_incrustable(polys, r: float, holgura: float):
    """La figura tal como la deja una fresa de radio r al vaciarla (esquinas
    interiores redondeadas), reducida por la holgura: es la pieza que embona."""
    region = _region(polys)
    if region.is_empty:
        return []
    forma = region.buffer(-r, join_style=1, quad_segs=8).buffer(r, join_style=1, quad_segs=8).buffer(-holgura, join_style=1, quad_segs=8)
    return [p for p in getattr(forma, "geoms", [forma]) if isinstance(p, Polygon) and p.area > 0.5]


def _enlazar_en_el_fondo(g, anillo, z: float, alcance: float, permitida):
    """Si la fresa ya está cortando a la profundidad `z` y el anillo queda cerca, devuelve los puntos para
    pasar a él y recorrerlo sin subir (el primero es el enlace). Devuelve None si hay que subir como siempre:
    la fresa está arriba, el anillo queda lejos o el camino recto tocaría la pared o una isla.
    En un anillo cerrado se entra por su punto más cercano, para que el enlace sea lo más corto posible."""
    if g.sinz or g.laser or not g.ubicado or abs(g.z - z) > 1e-4 or z >= 0:
        return None
    pts = list(anillo)
    cerrado = len(pts) > 3 and math.hypot(pts[0][0] - pts[-1][0], pts[0][1] - pts[-1][1]) < 1e-3
    if cerrado:
        k = min(range(len(pts) - 1), key=lambda i: math.hypot(pts[i][0] - g.x, pts[i][1] - g.y))
        pts = pts[k:-1] + pts[:k] + [pts[k]]
    d = math.hypot(pts[0][0] - g.x, pts[0][1] - g.y)
    if d > alcance + 1e-6:
        return None
    if d > 1e-4 and not LineString([(g.x, g.y), pts[0]]).within(permitida):
        return None
    return pts


def op_cajeado(g, polys, r, prof, receta, traslape, avisos, sobre=0.0, alivio="ninguno"):
    region = aliviar(_region(polys), r, False, alivio)
    if region.is_empty:
        return 0
    paso = min(2 * r, max(0.1, 2 * r * (1 - traslape)))
    partes = list(region.geoms) if isinstance(region, MultiPolygon) else [region]
    hechas = 0
    for parte in partes:
        anillos_por_nivel = []
        desfases = []
        d = r + max(0.0, sobre)
        while True:
            g_ = parte.buffer(-d, join_style=1, quad_segs=8)
            if g_.is_empty:
                break
            anillos_por_nivel.append(_anillos(g_))
            desfases.append(d)
            d += paso
            if len(anillos_por_nivel) > 2000:
                break
        if not anillos_por_nivel:
            avisos.append("Cajeado: una zona es más angosta que la fresa y no se vació.")
            continue
        if paso > r + 1e-9:
            # Cada anillo sólo asegura un radio hacia adentro. Con un paso
            # mayor, donde el anillo siguiente ya no cabe (el centro de una
            # franja, las esquinas) queda material: se repasa sólo ahí, con el
            # tramo del anillo que va un radio más adentro.
            barrido = unary_union([LineString(a) for nivel in anillos_por_nivel for a in nivel if len(a) >= 2])
            resto = parte.buffer(-r, join_style=1, quad_segs=8).buffer(r, quad_segs=8).difference(barrido.buffer(r, quad_segs=8))
            islas = [p for p in getattr(resto, "geoms", [resto]) if isinstance(p, Polygon) and p.area > 0.05]
            if islas:
                cerca = unary_union(islas).buffer(r)
                repaso = []
                for dd in desfases:
                    borde = parte.buffer(-(dd + r), join_style=1, quad_segs=8).boundary
                    repaso.extend(a for a in _anillos(borde.intersection(cerca)) if _largo(a) > 0.01)
                if repaso:
                    anillos_por_nivel.append(repaso)
        hechas += 1
        # Por dónde puede andar el centro de la fresa sin tocar la pared (con su sobrematerial)
        permitida = parte.buffer(-(r + max(0.0, sobre)) + 1e-4, join_style=1, quad_segs=8)
        for z in _profundidades(prof, receta["profundidad_pasada"]):
            # de adentro hacia afuera: la orilla queda al final, más limpia
            for nivel in reversed(anillos_por_nivel):
                for anillo in nivel:
                    if len(anillo) < 2:
                        continue
                    enlazado = _enlazar_en_el_fondo(g, anillo, z, 2 * paso, permitida)
                    if enlazado:
                        # la fresa ya está abajo y el anillo queda a un paso: se pasa cortando, sin subir ni volver a entrar
                        for x, y in enlazado:
                            g.mover(x, y, receta["avance"])
                    else:
                        _recorrer(g, anillo, z, receta["avance"], receta["penetracion"] * 0.5)
            g.subir()
        if sobre > 0:
            # pasada de acabado: la pared, a toda la profundidad, quitando sólo el sobrematerial
            for anillo in _anillos(parte.buffer(-r, join_style=1, quad_segs=8)):
                if len(anillo) >= 2:
                    _recorrer(g, anillo, -prof, receta["avance"], receta["penetracion"] * 0.5)
            g.subir()
    return hechas


def _tan_v(angulo: float) -> float:
    return math.tan(math.radians(max(10, min(150, angulo)) / 2))


def fondo_plano_v(polys, angulo, prof_max):
    """La parte de las figuras donde la V ya llegó a su profundidad máxima: el
    fondo plano de un grabado en V. Vacío si las figuras son angostas y la V
    cierra sola en el centro."""
    region = _region(polys)
    if region.is_empty:
        return region
    return region.buffer(-prof_max * _tan_v(angulo), join_style=1, quad_segs=6)


def op_fondo_v(g, polys, angulo_v, r, prof, receta, traslape, avisos):
    """Vacía con fresa recta el fondo plano de un grabado en V, para que la V
    sólo tenga que hacer las paredes inclinadas. Deja sin tocar la franja de
    las paredes: ahí la recta se comería el bisel."""
    fondo = fondo_plano_v(polys, angulo_v, prof)
    if fondo.is_empty:
        avisos.append("Fondo del grabado en V: las figuras son angostas y la V llega al centro sola; no hay fondo plano que vaciar.")
        return 0
    partes = list(fondo.geoms) if hasattr(fondo, "geoms") else [fondo]
    return op_cajeado(g, partes, r, prof, receta, traslape, avisos)


def op_grabado_v(g, polys, angulo, prof_max, receta, avisos, r_desbaste=0.0):
    """V-carve aproximado por desfases: la punta va a una distancia d de la
    orilla y a una profundidad d / tan(ángulo/2), así la pared queda justo en
    la línea. Donde se llega al máximo, se sigue plano.
    Con `r_desbaste` (radio de la fresa recta que ya vació el fondo) la V hace
    las paredes, una vuelta por el pie de la pared y sólo los rincones del
    fondo donde la recta no cupo."""
    region = _region(polys)
    if region.is_empty:
        return 0
    t = _tan_v(angulo)
    paso = max(0.15, min(0.6, prof_max * t / 6))
    d = paso / 2
    niveles = 0
    resto = None  # lo que la fresa recta dejó sin vaciar en el fondo
    vueltas_planas = 0
    if r_desbaste > 0:
        fondo = region.buffer(-prof_max * t, join_style=1, quad_segs=6)
        if not fondo.is_empty:
            alcanzado = fondo.buffer(-r_desbaste, join_style=1, quad_segs=6).buffer(r_desbaste + 0.05, join_style=1, quad_segs=6)
            resto = fondo.difference(alcanzado)
            resto = resto.buffer(paso, join_style=1, quad_segs=4) if not resto.is_empty and resto.area > 0.05 else Polygon()
    elif not region.buffer(-(prof_max * t + max(paso, 2 * prof_max * t * 0.7)), join_style=1, quad_segs=4).is_empty:
        avisos.append("Grabado en V: las figuras son anchas y el fondo se repasa sólo con la V, que deja surcos. Enciende «Vaciar el fondo con fresa recta» para que quede plano.")
    while True:
        z = -min(prof_max, d / t)
        g_ = region.buffer(-d, join_style=1, quad_segs=6)
        if g_.is_empty:
            break
        en_lo_plano = d / t >= prof_max
        if resto is not None and en_lo_plano and vueltas_planas >= 1:
            # el fondo ya lo vació la recta: sólo se repasan los rincones que le quedaron
            if resto.is_empty:
                break
            trabajo = False
            for anillo in _anillos(g_):
                if len(anillo) < 2:
                    continue
                for tramo in _anillos(LineString(anillo).intersection(resto)):
                    if len(tramo) < 2 or _largo(tramo) < 0.2:
                        continue
                    g.ir(tramo[0][0], tramo[0][1])
                    g.bajar(z, receta["penetracion"])
                    for x, y in tramo[1:]:
                        g.mover(x, y, receta["avance"] * 0.8)
                    g.subir()
                    trabajo = True
            if trabajo:
                niveles += 1
        else:
            for anillo in _anillos(g_):
                if len(anillo) >= 2:
                    _recorrer(g, anillo, z, receta["avance"] * 0.8, receta["penetracion"])
            g.subir()
            niveles += 1
            if en_lo_plano:
                vueltas_planas += 1
        # en lo plano el ancho de corte es mayor: se avanza más
        d += paso if d / t < prof_max else max(paso, 2 * prof_max * t * 0.7)
        if niveles > 3000:
            avisos.append("Grabado en V: la figura es muy grande para grabar en V; se cortó a la mitad. Usa cajeado.")
            break
    return 1 if niveles else 0


def _eje_de_cinta(pts):
    """Eje de una «cinta» (figura larga y simétrica respecto a su línea central): la lista de
    (x, y, ancho) a lo largo de su centro. Cada estación del eje tiene un punto de cada lado de la
    cinta; el ancho es la distancia entre ellos. None si la figura no tiene esa forma."""
    n = len(pts)
    if n < 4:
        return None
    mx, my = sum(p[0] for p in pts) / n, sum(p[1] for p in pts) / n
    sxx = sum((p[0] - mx) ** 2 for p in pts)
    syy = sum((p[1] - my) ** 2 for p in pts)
    sxy = sum((p[0] - mx) * (p[1] - my) for p in pts)
    a = 0.5 * math.atan2(2 * sxy, sxx - syy)  # dirección en la que la figura es más larga
    dx, dy = math.cos(a), math.sin(a)
    # Estaciones: los puntos que caen a la misma distancia a lo largo del eje (uno de cada orilla).
    # Se agrupan por cercanía, no redondeando: redondear separa a dos puntos que caen justo en .xx5
    proyectados = sorted(((x - mx) * dx + (y - my) * dy, -(x - mx) * dy + (y - my) * dx) for x, y in pts)
    estaciones: dict[float, list[float]] = {}
    inicio = None
    for s_, t_ in proyectados:
        if inicio is None or s_ - inicio > 0.02:
            inicio = s_
        estaciones.setdefault(inicio, []).append(t_)
    if len(estaciones) < 2:
        return None
    # una cinta tiene uno o dos puntos por estación; si hay muchas con más, es otra figura
    if sum(1 for v in estaciones.values() if len(v) > 2) > len(estaciones) / 4:
        return None
    largo = max(estaciones) - min(estaciones)
    ancho = max(max(v) - min(v) for v in estaciones.values())
    # una cinta es larga (al menos 3 veces su ancho), casi todas sus estaciones tienen sus dos orillas
    # y su centro es una recta: un contorno cualquiera no pasa estas tres pruebas
    if largo < 3 * ancho:
        return None
    if sum(1 for v in estaciones.values() if len(v) == 2) < 0.6 * len(estaciones):
        return None
    centros = [(max(v) + min(v)) / 2 for v in estaciones.values()]
    if max(centros) - min(centros) > 0.05:
        return None
    eje = []
    for s_ in sorted(estaciones):
        v = estaciones[s_]
        tc = (max(v) + min(v)) / 2
        eje.append((mx + s_ * dx - tc * dy, my + s_ * dy + tc * dx, max(v) - min(v)))
    return eje


def op_foto_v(g, trazos, diam, angulo, prof_max, receta, avisos):
    """Foto en V: cada «cinta» del dibujo (línea de ancho variable generada de una foto) se talla
    siguiendo su centro con la fresa en V; la profundidad sube y baja para que el surco mida lo
    que la cinta en cada punto (h = medio ancho / tan(ángulo/2)): zona oscura = surco ancho.
    Devuelve (surcos hechos, profundidad del más hondo)."""
    t = _tan_v(angulo)
    h_tope = min(prof_max, (diam / 2) / t)
    ejes, otros = [], 0
    for tr in trazos:
        eje = _eje_de_cinta(tr.pts) if tr.cerrado else None
        if not eje:
            otros += 1
            continue
        ejes.append(eje)
    if otros:
        avisos.append(f"Foto en V: {otros} figura(s) no son líneas de foto y se omitieron. Las líneas se generan en Diseñar → Foto tallada.")
    if not ejes:
        return 0, 0.0
    recortado = False
    # Zigzag por renglones (en la dirección de las líneas): se ordena con el marco de la primera cinta
    x0, y0, _ = ejes[0][0]
    x1, y1, _ = ejes[0][-1]
    L = math.hypot(x1 - x0, y1 - y0) or 1.0
    dx, dy = (x1 - x0) / L, (y1 - y0) / L
    a_lo_largo = lambda p: p[0] * dx + p[1] * dy  # noqa: E731
    de_lado = lambda p: -p[0] * dy + p[1] * dx  # noqa: E731
    renglones: dict[float, list] = {}
    for eje in ejes:
        if a_lo_largo(eje[0]) > a_lo_largo(eje[-1]):
            eje = eje[::-1]
        renglones.setdefault(round(sum(de_lado(p) for p in eje) / len(eje), 1), []).append(eje)
    hondo_max, hechos = 0.0, 0
    for n, k in enumerate(sorted(renglones)):
        fila = sorted(renglones[k], key=lambda e: a_lo_largo(e[0]))
        if n % 2:
            fila = [e[::-1] for e in fila[::-1]]
        for eje in fila:
            zs = []
            for _, _, w in eje:
                h = (w / 2) / t
                if h > h_tope + 1e-6:
                    recortado = True
                    h = h_tope
                zs.append(-h)
            g.ir(eje[0][0], eje[0][1])
            if not g.sinz and g.z > 0.5:
                g.emitir("G0 Z0.500")
                g.z = 0.5
            g.bajar(min(0.0, zs[0]), receta["penetracion"])
            for (x, y, _), z in zip(eje[1:], zs[1:]):
                g.mover(x, y, receta["avance"], z)
            g.subir()
            hondo_max = max(hondo_max, -min(zs))
            hechos += 1
    if recortado:
        avisos.append(f"Foto en V: hay surcos que piden más de lo que da la fresa o la profundidad máxima ({h_tope:.2f} mm): salen más angostos que en el dibujo. Usa una V más ancha, sube la profundidad o baja el ancho máximo de las líneas.")
    return hechos, hondo_max


def op_puntos_v(g, polys, diam, angulo, prof_max, receta, avisos):
    """Semitono: cada círculo del dibujo se vuelve un piquete de la fresa en V. La V baja justo
    lo necesario para que el punto mida lo que el círculo (h = radio / tan(ángulo/2)): círculos
    grandes = puntos hondos y anchos, círculos chicos = puntos apenas marcados.
    Devuelve (puntos hechos, profundidad del más hondo)."""
    t = _tan_v(angulo)
    # una V no puede hacer un punto más ancho que ella misma
    h_tope = min(prof_max, (diam / 2) / t)
    puntos, otros, recortados = [], 0, 0
    for p in polys:
        circ = 4 * math.pi * p.area / max(1e-9, p.length**2)
        if circ < 0.85:
            otros += 1
            continue
        r = math.sqrt(p.area / math.pi)
        h = r / t
        if h > h_tope + 1e-6:
            recortados += 1
            h = h_tope
        if h < 0.02:
            continue
        c = p.centroid
        puntos.append((c.x, c.y, h))
    if otros:
        avisos.append(f"Semitono: {otros} figura(s) no son círculos y se omitieron. Los puntos se generan en Diseñar → Foto tallada.")
    if recortados:
        avisos.append(f"Semitono: {recortados} punto(s) piden más de lo que da la fresa o la profundidad máxima ({h_tope:.2f} mm): salen más chicos que en el dibujo. Usa una V más ancha, sube la profundidad o baja el diámetro máximo de los puntos.")
    if not puntos:
        return 0, 0.0
    # Recorrido en zigzag por renglones: con miles de puntos, ir al más cercano uno por uno tarda demasiado
    alto_renglon = max(0.5, 2 * max(h for _, _, h in puntos) * t)
    renglones: dict[int, list] = {}
    for x, y, h in puntos:
        renglones.setdefault(int(round(y / alto_renglon)), []).append((x, y, h))
    orden = []
    for n, k in enumerate(sorted(renglones)):
        orden.extend(sorted(renglones[k], reverse=bool(n % 2)))
    f = receta["penetracion"]
    for x, y, h in orden:
        g.ir(x, y)
        if not g.sinz and g.z > 0.5:
            g.emitir("G0 Z0.500")  # acercarse en rápido: son muchos piquetes
            g.minutos += (g.z - 0.5) / 5000
            g.z = 0.5
        g.bajar(-h, f)
        g.subir()  # entre punto y punto viaja a la altura de traslado: el tablero puede no estar plano
    return len(orden), max(h for _, _, h in orden)


def op_barrenado(g, polys, diam, prof, receta, avisos):
    hechos = 0
    grandes = []
    for p in polys:
        # ¿es un círculo? (área contra perímetro)
        circ = 4 * math.pi * p.area / max(1e-9, p.length**2)
        if circ < 0.9:
            continue
        D = 2 * math.sqrt(p.area / math.pi)
        c = p.centroid
        if D > diam * 1.15:
            grandes.append(p)
            continue
        if D < diam * 0.85:
            avisos.append(f"Barreno de Ø{D:.1f} mm más chico que la fresa: sale de Ø{diam:g} mm.")
        g.ir(c.x, c.y)
        # picoteo: baja de a poco y sube para sacar viruta
        z = 0.0
        while z > -prof + 1e-6:
            z = max(-prof, z - receta["profundidad_pasada"])
            g.bajar(z, receta["penetracion"] * 0.6)
            g.emitir(f"G0 Z{0.5:.3f}")
            g.z = 0.5
        g.subir()
        hechos += 1
    if grandes:
        hechos += op_contorno(g, grandes, "dentro", diam / 2, prof, receta, 0, 0, avisos, "Barrenado")
    return hechos


def op_roscado(g, polys, diam, prof, receta, paso, izquierda, avisos, exterior=False):
    """Rosca interior fresada en cada círculo, con fresa de roscar de un solo
    perfil. El círculo dibujado es el diámetro nominal (M10 = círculo de 10) y
    el barreno previo ya debe estar hecho. La fresa baja por el centro, entra
    en arco y recorre una hélice de un paso por vuelta; todo va en tramos
    rectos cortos para que cualquier controlador lo corra."""
    hechos = 0
    if exterior:
        return _rosca_exterior(g, polys, diam, prof, receta, paso, izquierda, avisos)
    for p in polys:
        circ = 4 * math.pi * p.area / max(1e-9, p.length**2)
        if circ < 0.9:
            continue
        x0, y0, x1, y1 = p.bounds
        D = ((x1 - x0) + (y1 - y0)) / 2  # por la caja: el área de un círculo hecho de rectas sale un poco chica
        menor = D - 1.0825 * paso  # diámetro del barreno previo
        if diam >= menor - 0.2:
            avisos.append(f"Roscado: la fresa de Ø{diam:g} mm no entra en el barreno de una rosca de Ø{D:.1f} × {paso:g} (Ø{menor:.1f} mm). Usa una fresa de roscar más delgada.")
            continue
        c = p.centroid
        R = (D - diam) / 2
        vueltas = max(1, math.ceil(prof / paso))
        alto = -prof + vueltas * paso  # punto alto de la hélice (a ras o un poco arriba del material)
        # derecha: sube en contra del reloj (corte en concordancia); izquierda: baja en el mismo giro
        z0, z1 = (alto, -prof) if izquierda else (-prof, alto)
        f = max(20.0, receta["avance"] * (D - diam) / D)  # avance del centro de la fresa
        dth = 2 * math.acos(max(-1.0, 1 - 0.01 / max(R, 0.02)))
        dth = min(math.radians(15), max(math.radians(2), dth))
        g.ir(c.x, c.y)
        g.bajar(z0, receta["penetracion"])
        # entrada: medio círculo del centro a la pared, llega tangente
        n = max(6, math.ceil(math.pi / dth))
        for k in range(1, n + 1):
            a = math.pi + math.pi * k / n
            g.mover(c.x + R / 2 + R / 2 * math.cos(a), c.y + R / 2 * math.sin(a), f * 0.5)
        n = max(12, math.ceil(2 * math.pi / dth)) * vueltas
        for k in range(1, n + 1):
            a = 2 * math.pi * vueltas * k / n
            g.mover(c.x + R * math.cos(a), c.y + R * math.sin(a), f, z0 + (z1 - z0) * k / n)
        # salida: medio círculo de regreso al centro
        n = max(6, math.ceil(math.pi / dth))
        for k in range(1, n + 1):
            a = math.pi * k / n
            g.mover(c.x + R / 2 + R / 2 * math.cos(a), c.y + R / 2 * math.sin(a), f * 0.5)
        g.subir()
        hechos += 1
    if hechos:
        g.c("Roscado: el barreno previo debe estar hecho; prueba con el tornillo y ajusta el diametro de la fresa si queda apretado")
    return hechos


def _rosca_exterior(g, polys, diam, prof, receta, paso, izquierda, avisos):
    """Rosca exterior sobre un perno ya cilindrado al diámetro nominal. La fresa
    baja por fuera, entra en arco y rodea el perno a favor del reloj (corte en
    concordancia): bajando para rosca derecha, subiendo para izquierda."""
    hechos = 0
    for p in polys:
        circ = 4 * math.pi * p.area / max(1e-9, p.length**2)
        if circ < 0.9:
            continue
        x0, y0, x1, y1 = p.bounds
        D = ((x1 - x0) + (y1 - y0)) / 2
        fondo = D - 1.2269 * paso  # diámetro al fondo del filete
        if fondo < 1.0:
            avisos.append(f"Roscado: un perno de Ø{D:.1f} mm es demasiado delgado para un paso de {paso:g} mm.")
            continue
        c = p.centroid
        R = fondo / 2 + diam / 2  # centro de la fresa
        L = max(diam / 2, 2.0)  # ancho del arco de entrada
        vueltas = max(1, math.ceil(prof / paso))
        alto = -prof + vueltas * paso
        z0, z1 = (-prof, alto) if izquierda else (alto, -prof)
        f = float(receta["avance"])
        dth = min(math.radians(15), max(math.radians(2), 2 * math.acos(max(-1.0, 1 - 0.01 / max(R, 0.02)))))
        g.ir(c.x + R + L, c.y)
        g.bajar(z0, receta["penetracion"])
        n = max(6, math.ceil(math.pi / dth))
        for k in range(1, n + 1):  # entrada: medio círculo que llega tangente al perno
            a = math.pi * k / n
            g.mover(c.x + R + L / 2 + L / 2 * math.cos(a), c.y + L / 2 * math.sin(a), f * 0.5)
        n = max(12, math.ceil(2 * math.pi / dth)) * vueltas
        for k in range(1, n + 1):
            a = -2 * math.pi * vueltas * k / n
            g.mover(c.x + R * math.cos(a), c.y + R * math.sin(a), f, z0 + (z1 - z0) * k / n)
        n = max(6, math.ceil(math.pi / dth))
        for k in range(1, n + 1):  # salida: medio círculo hacia afuera
            a = math.pi + math.pi * k / n
            g.mover(c.x + R + L / 2 + L / 2 * math.cos(a), c.y + L / 2 * math.sin(a), f * 0.5)
        g.subir()
        hechos += 1
    if hechos:
        g.c("Rosca exterior: el perno debe estar cilindrado al diametro nominal y libre alrededor; prueba con la tuerca")
    return hechos


def op_laser(g, trazos, polys, modo, potencia, velocidad, pasadas, separacion, avisos):
    n = 0
    if modo in ("corte", "linea"):
        trazos = [t for t in trazos if t.pts]
        if getattr(g, "orden", "optimo") == "optimo" and modo == "corte":
            # lo de adentro primero (agujeros antes que el contorno), y dentro de cada nivel el más cercano
            prof_n = _profundidad_de_anidado(trazos)
            niveles = sorted({prof_n.get(i, 0) for i in range(len(trazos))}, reverse=True)
            ordenados = []
            for nivel in niveles:
                grupo = [t for i, t in enumerate(trazos) if prof_n.get(i, 0) == nivel]
                ordenados += _por_cercania(g, grupo, lambda t: t.pts[0])
            trazos = ordenados
        else:
            trazos = _por_cercania(g, trazos, lambda t: t.pts[0])
        for t in trazos:
            pts = list(t.pts) + ([t.pts[0]] if t.cerrado else [])
            if len(pts) < 2 or (modo == "corte" and not t.cerrado):
                continue
            n += 1
            for _ in range(max(1, pasadas)):
                g.ir(pts[0][0], pts[0][1])
                g.encender_laser(potencia)
                for x, y in pts[1:]:
                    g.mover(x, y, velocidad)
                g.apagar_laser()
        return n
    # relleno: líneas horizontales en zigzag, recortadas al área
    region = _region(polys)
    if region.is_empty:
        return 0
    x0, y0, x1, y1 = region.bounds
    sep = max(0.05, separacion)
    if (y1 - y0) / sep > 20000:
        avisos.append("Láser relleno: el área es muy grande para esa separación; se subió la separación.")
        sep = (y1 - y0) / 20000
    y = y0 + sep / 2
    derecha = True
    for _ in range(max(1, pasadas)):
        while y < y1:
            linea = LineString([(x0 - 1, y), (x1 + 1, y)]).intersection(region)
            partes = [linea] if isinstance(linea, LineString) else list(getattr(linea, "geoms", []))
            partes = [p for p in partes if isinstance(p, LineString) and p.length > 0.01]
            partes.sort(key=lambda p: p.bounds[0], reverse=not derecha)
            for p in partes:
                a, b = list(p.coords)[0], list(p.coords)[-1]
                if (a[0] > b[0]) == derecha:
                    a, b = b, a
                g.ir(a[0], a[1])
                g.encender_laser(potencia)
                g.mover(b[0], b[1], velocidad)
                g.apagar_laser()
            derecha = not derecha
            y += sep
        y = y0 + sep / 2
    return 1


# --- Plasma ----------------------------------------------------------------
#
# Reglas del oficio que aquí se aplican solas:
#   - El soplete come material: la trayectoria se corre medio ancho de corte
#     (kerf) hacia el desperdicio, para que la pieza y los agujeros salgan a
#     su medida.
#   - Se perfora en el desperdicio, nunca sobre la pieza: se entra en arco
#     (o recta) por el lado del desperdicio y se sale igual.
#   - Primero lo de adentro: agujeros antes que el contorno, para que la
#     pieza no se mueva ni se caiga a media operación.
#   - El mejor lado del corte del soplete es el derecho (según su remolino),
#     así que los contornos exteriores van en sentido horario y los agujeros
#     en antihorario. Si tu antorcha es al revés, se invierte con "lado_bueno".


def _area_firmada(pts) -> float:
    return sum(pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1] for i in range(len(pts) - 1)) / 2


def _orientar_anillo(pts, horario: bool):
    pts = list(pts)
    if pts[0] != pts[-1]:
        pts.append(pts[0])
    if (_area_firmada(pts) < 0) != horario:
        pts.reverse()
    return pts


def _anillo_desde_mitad(pts):
    """Reacomoda el anillo para que empiece a la mitad de su lado más largo
    (lejos de las esquinas, donde la perforación deja peor acabado)."""
    mejor = max(range(len(pts) - 1), key=lambda i: math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]))
    a, b = pts[mejor], pts[mejor + 1]
    s = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
    return [s] + list(pts[mejor + 1:-1]) + list(pts[:mejor + 1]) + [s]


def _arco_tangente(s, t, n, r: float, desde: float, hasta: float, pasos: int = 8):
    """Puntos del círculo de radio r que pasa por s (tangente a t) con el
    centro del lado n. El ángulo 0 es el punto s; negativo = antes de s."""
    cx, cy = s[0] + n[0] * r, s[1] + n[1] * r
    ux, uy = -n[0], -n[1]
    pts = []
    for k in range(pasos + 1):
        fi = desde + (hasta - desde) * k / pasos
        c, sn = math.cos(fi), math.sin(fi)
        pts.append((cx + r * (c * ux + sn * t[0]), cy + r * (c * uy + sn * t[1])))
    return pts


def _parametros_plasma(op: dict, espesor: float, seguridad: float) -> dict:
    """Lee y valida los datos de la operación. Lo que no venga queda con un
    valor de partida razonable para un inversor de 100 a 125 A; afínalo con
    una lámina de prueba."""
    def num(llave, defecto, lo, hi, unidad):
        v = op.get(llave)
        v = defecto if v in (None, "") else v
        try:
            v = float(v)
        except (TypeError, ValueError):
            v = float("nan")
        if not (math.isfinite(v) and lo <= v <= hi):
            raise ValueError(f"El valor de '{llave}' no es válido. Captúralo en {unidad}, entre {lo:g} y {hi:g}.")
        return v

    try:
        p = {
            "velocidad": num("velocidad", 2000, 100, 12000, "mm/min"),
            "kerf": num("kerf", 1.5, 0, 5, "mm"),
            "altura_perforacion": num("altura_perforacion", 3.5, 0.5, 20, "mm"),
            "altura_corte": num("altura_corte", 1.5, 0.3, 15, "mm"),
            "retardo": num("retardo", round(min(3.0, 0.3 + 0.1 * espesor), 1), 0, 10, "segundos"),
            "descenso": num("descenso", 1500, 100, 6000, "mm/min"),
            "largo_entrada": num("largo_entrada", max(3.0, round(espesor * 1.5, 1)), 1, 50, "mm"),
            "sobrecorte": num("sobrecorte", 2, 0, 20, "mm"),
            "velocidad_agujeros": num("velocidad_agujeros", 60, 20, 100, "por ciento"),
        }
    except ValueError as e:
        return error("entrada_invalida", str(e), "Corrígelo en la operación de plasma.")
    if p["altura_perforacion"] < p["altura_corte"]:
        return error("entrada_invalida", "La altura de perforación debe ser mayor o igual que la de corte.", "Lo normal es perforar más alto (3 a 4 mm) y bajar a cortar (1 a 2 mm).")
    if seguridad <= p["altura_perforacion"]:
        return error("entrada_invalida", f"La altura de seguridad ({seguridad:g} mm) debe ser mayor que la de perforación ({p['altura_perforacion']:g} mm).", "Sube la altura de seguridad de la máquina (por ejemplo a 20 mm).")
    entrada = str(op.get("entrada") or "arco")
    salida = str(op.get("salida") or "arco")
    lado = str(op.get("lado_bueno") or "derecha")
    p["entrada"] = entrada if entrada in ("arco", "recta", "ninguna") else "arco"
    p["salida"] = salida if salida in ("arco", "sobrecorte", "ninguna") else "arco"
    p["lado_bueno"] = lado if lado in ("derecha", "izquierda") else "derecha"
    return p


def op_plasma(g, polys, p: dict, espesor: float, avisos, nombre):
    kerf = p["kerf"]
    region = _region(polys)
    if region.is_empty:
        return 0
    piezas = list(region.geoms) if hasattr(region, "geoms") else [region]
    piezas = [x for x in piezas if isinstance(x, Polygon) and not x.is_empty]
    crecidas = []
    for pz in piezas:
        c = pz.buffer(kerf / 2, join_style=1, resolution=8) if kerf > 0 else pz
        crecidas.extend([q for q in (list(c.geoms) if hasattr(c, "geoms") else [c]) if isinstance(q, Polygon) and not q.is_empty])
    unidas = unary_union(crecidas)
    partes = [q for q in (list(unidas.geoms) if hasattr(unidas, "geoms") else [unidas]) if isinstance(q, Polygon) and not q.is_empty]
    if len(partes) < len(crecidas):
        avisos.append(f"{nombre}: hay piezas a menos de un ancho de corte ({kerf:g} mm) una de otra; el corte las une. Sepáralas un poco más.")
    crecidas = partes  # si dos se tocan, se corta el contorno de las dos juntas
    material = unidas.buffer(-0.01)  # lo que la trayectoria no puede cruzar al entrar

    # Todos los anillos (exteriores y agujeros) con su profundidad de anidado
    anillos = []
    for q in crecidas:
        anillos.append({"pts": list(q.exterior.coords), "agujero": False, "poly": Polygon(q.exterior)})
        for h in q.interiors:
            anillos.append({"pts": list(h.coords), "agujero": True, "poly": Polygon(h)})
    for a in anillos:
        a["pts"] = _orientar_anillo(a["pts"], horario=(not a["agujero"]) == (p["lado_bueno"] == "derecha"))
        a["pts"] = _anillo_desde_mitad(a["pts"])
        s = a["pts"][0]
        a["profundidad"] = sum(1 for o in anillos if o is not a and o["poly"].area > a["poly"].area and o["poly"].contains(Point(s)))

    r_base = p["largo_entrada"]
    hechos = 0
    pendientes = sorted(anillos, key=lambda a: -a["profundidad"])
    while pendientes:
        # lo más profundo primero; dentro del nivel, el que queda más cerca
        top = pendientes[0]["profundidad"]
        candidatos = [a for a in pendientes if a["profundidad"] == top]
        a = min(candidatos, key=lambda c: math.hypot(c["pts"][0][0] - g.x, c["pts"][0][1] - g.y))
        pendientes.remove(a)
        pts = a["pts"]
        s = pts[0]
        dx, dy = pts[1][0] - s[0], pts[1][1] - s[1]
        largo = math.hypot(dx, dy) or 1.0
        t = (dx / largo, dy / largo)
        n = (-t[1], t[0]) if p["lado_bueno"] == "derecha" else (t[1], -t[0])  # el lado del desperdicio

        def libre(pt, a=a):
            if material.contains(Point(pt)):
                return False
            return a["poly"].buffer(-0.01).contains(Point(pt)) if a["agujero"] else True

        entrada = []
        salida = []
        if p["entrada"] != "ninguna":
            for factor in (1.0, 0.75, 0.5, 0.35):
                r = r_base * factor
                if r < 1.0:
                    break
                if p["entrada"] == "arco":
                    cand = _arco_tangente(s, t, n, r, -math.pi / 2, 0.0)
                else:
                    k = r * math.sqrt(0.5)
                    cand = [(s[0] + n[0] * k - t[0] * k, s[1] + n[1] * k - t[1] * k), s]
                if all(libre(q) for q in cand[:-1]):
                    entrada = cand
                    if p["salida"] == "arco" and p["entrada"] == "arco":
                        sal = _arco_tangente(s, t, n, r, 0.0, math.pi / 2)[1:]
                        if all(libre(q) for q in sal):
                            salida = sal
                    break
        if not entrada:
            if p["entrada"] != "ninguna":
                avisos.append(f"{nombre}: no cupo la entrada en una figura (muy chica o muy pegada a otra); se perfora sobre la línea. Revísala.")
            entrada = [s]
        if not salida and p["salida"] != "ninguna" and p["sobrecorte"] > 0:
            # sobrecorte: seguir un poco sobre el mismo camino para cerrar bien
            restante = p["sobrecorte"]
            for i in range(1, len(pts)):
                seg = math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
                if seg >= restante:
                    f = restante / seg if seg else 0
                    salida.append((pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f))
                    break
                salida.append(pts[i])
                restante -= seg

        # Agujeros chicos: el soplete los deja cónicos; se cortan más despacio
        vel = p["velocidad"]
        if a["agujero"]:
            diam_eq = 2 * math.sqrt(a["poly"].area / math.pi) + kerf
            if diam_eq < espesor:
                avisos.append(f"{nombre}: un agujero de {diam_eq:.1f} mm es menor que el espesor ({espesor:g} mm); con plasma casi seguro no sale redondo.")
            if diam_eq < 2 * espesor:
                vel = vel * p["velocidad_agujeros"] / 100

        g.ir(entrada[0][0], entrada[0][1])
        g.perforar(p["altura_perforacion"], p["retardo"], p["altura_corte"], p["descenso"])
        for q in entrada[1:]:
            g.mover(q[0], q[1], vel)
        for q in pts[1:]:
            g.mover(q[0], q[1], vel)
        for q in salida:
            g.mover(q[0], q[1], vel)
        g.apagar_plasma()
        g.subir()
        hechos += 1
    return hechos


# --- Principal -------------------------------------------------------------


def generar(ruta_dxf: str, ruta_salida: str, config: dict) -> dict:
    try:
        material = str(config.get("material", "mdf"))
        material_propio = None
        if material == "propio":
            material_propio, motivo = validar_material_propio(config.get("material_propio"))
            if not material_propio:
                return error("entrada_invalida", motivo, "Revisa la tabla de tu material en la biblioteca.")
        espesor = float(config.get("espesor", 18))
        cero_z_cama = config.get("cero_z") == "cama"
        origen_xy = str(config.get("origen_xy") or "bi")
        maquina = config.get("maquina") or {}
        tipo_maquina = maquina.get("tipo") if maquina.get("tipo") in ("laser", "plasma") else "router"
        post = str(maquina.get("post", "mach3"))
        if post not in POSTS:
            post = "mach3"
        if tipo_maquina == "plasma" and post not in POSTS_PLASMA:
            post = "mach3"
        if tipo_maquina == "laser" and post not in ("laser_grbl", "grbl", "hpgl"):
            post = "laser_grbl"
        if tipo_maquina == "router" and POSTS[post].get("sin_z"):
            post = "mach3"
        seguridad = float(maquina.get("seguridad", 5))
        if not (math.isfinite(seguridad) and 1 <= seguridad <= 100):
            return error("entrada_invalida", "La altura de seguridad no es válida.", "Captúrala en mm, entre 1 y 100.")
        # Z de transición: altura para pasar de una figura a otra DENTRO del programa. La altura de
        # seguridad se queda para el arranque, los cambios de herramienta y el final. Sirve cuando la
        # seguridad es alta (prensas, tornillos): no se sube hasta arriba entre cada figura.
        transicion = seguridad
        if maquina.get("transicion") not in (None, "", 0) and tipo_maquina == "router":
            try:
                transicion = float(maquina["transicion"])
            except (TypeError, ValueError):
                transicion = float("nan")
            if not (math.isfinite(transicion) and 1 <= transicion <= seguridad):
                return error("entrada_invalida", "La altura de transición no es válida.",
                             f"Captúrala en mm, entre 1 y la altura de seguridad ({seguridad:g} mm).")
        # Qué hace la máquina al terminar: volver al origen (de fábrica), quedarse donde acabó o ir a un punto
        al_terminar = str(maquina.get("al_terminar") or "origen")
        if al_terminar not in ("origen", "quedarse", "estacion"):
            return error("entrada_invalida", "La opción de fin de programa no es válida.", "Elige: volver al origen, quedarse donde terminó o ir a un punto.")
        estacion = (0.0, 0.0)
        if al_terminar == "estacion":
            try:
                estacion = (float(maquina.get("estacion_x", 0)), float(maquina.get("estacion_y", 0)))
            except (TypeError, ValueError):
                estacion = (float("nan"), 0.0)
            if not all(math.isfinite(v) and -10000 <= v <= 10000 for v in estacion):
                return error("entrada_invalida", "El punto donde se estaciona la máquina al terminar no es válido.", "Captura X y Y en mm.")
        smax = float(maquina.get("smax", 1000))
        # cambiador automático de herramientas: cada fresa va con su número T y M6 (sin pausa)
        atc = bool(maquina.get("atc")) and tipo_maquina == "router"
        ops = config.get("operaciones") or []
        if not ops:
            return error("entrada_invalida", "No hay operaciones.", "Agrega al menos una operación (por ejemplo, Corte de pieza).")
        if len(ops) > 20:
            return error("fuera_de_rango", "Son demasiadas operaciones.", "Usa 20 o menos.")
        try:
            trazos, avisos, _ = leer_trazos(ruta_dxf)
        except (ezdxf.DXFStructureError, IOError) as e:
            return error("formato_no_soportado", f"El archivo no se pudo leer como DXF: {e}",
                         "Vuelve a exportarlo como DXF R2010 o posterior.")
        if not trazos:
            return error("sin_geometria", "El archivo no trae trazos que se puedan cortar.",
                         "Revisa que el dibujo tenga líneas o curvas (no sólo texto o imágenes).", advertencias=avisos)

        tipos = [str(o.get("tipo", "")) for o in ops]
        for corte in ("corte", "fuera", "laser_corte"):
            if corte in tipos and any(t not in ("corte", "fuera", "laser_corte") for t in tipos[tipos.index(corte) + 1:]):
                avisos.append("Conviene dejar el corte de la pieza al final: si la pieza se suelta antes, las demás operaciones se mueven.")
                break
        g = Gcode(post, transicion, tipo_maquina == "laser", smax)
        g.z = seguridad
        orden_cfg = str(config.get("orden_corte") or "optimo")
        if orden_cfg not in ("optimo", "archivo"):
            return error("entrada_invalida", "El orden de corte no es válido.", "Elige «más corto» o «como viene en el archivo».")
        g.orden = orden_cfg
        rampa_cfg = config.get("rampa_entrada", 0)
        try:
            rampa_cfg = float(rampa_cfg or 0)
        except (TypeError, ValueError):
            rampa_cfg = 0.0
        if not (math.isfinite(rampa_cfg) and (rampa_cfg == -1 or 0 <= rampa_cfg <= 200)):
            return error("entrada_invalida", "El largo de la rampa de entrada no es válido.", "Captúralo en mm, entre 0 y 200 (0 = bajar en vertical).")
        if post == "plasma_codigos_m":
            avisos.append("Este formato sigue la configuración de StarCAM: soplete M07 (enciende) y M08 (apaga), sin eje Z, inicio G92 X0 Y0 y fin M02. Haz la primera prueba sin lámina.")
        if POSTS[post].get("formato") == "hpgl":
            avisos.append("Este es un archivo HPGL (.plt) para plotters y cortadores de vinil: sale en pasos de 0.025 mm, sin potencia ni rpm. Si la pieza lleva varias pasadas, el vinil se recorta varias veces: usa una sola pasada. Pruébalo primero con un lápiz o sin material.")
        if POSTS[post].get("formato") == "sbp":
            avisos.append("Este es un archivo ShopBot (.sbp): el control de ShopBot debe estar en " + ("pulgadas" if POSTS[post].get("unidades") == "pulg" else "milímetros") + " (Configuración de unidades) y el encendido del husillo usa TR + C6/C7: confírmalo con tu equipo y corre primero un corte en el aire.")
        if POSTS[post].get("unidades") == "pulg":
            avisos.append("Este programa sale en pulgadas (G20): revisa que tu control esté en pulgadas antes de correrlo.")
        g.c(f"HETNA CAM Studio 2D - {material_propio['nombre'] if material_propio else material} {espesor:g} mm - post {post}")
        cero_z_cama = cero_z_cama and tipo_maquina == "router" and not g.sinz
        if config.get("cero_z") == "cama" and not cero_z_cama:
            avisos.append("El cero Z en la cama sólo aplica a router con eje Z: se usó el cero en la cara de arriba del material.")
        if cero_z_cama:
            g.c(f"Cero Z en la CAMA de la maquina: la cara de arriba del material queda en Z{_num_g(espesor)}")
        perfil = POSTS[post]
        for linea in perfil["inicio"]:
            g.emitir(linea)
        if not g.sinz:
            # Antes de cualquier traslado: la máquina puede venir de poner el
            # cero con la fresa tocando el material.
            g.emitir(f"G0 Z{seguridad:.3f}")
        herramienta_actual = None
        # Pausa para que el husillo tome velocidad después de M3 (segundos; 0 = sin pausa). Sólo en los
        # controladores donde «G4 P» va en segundos: en los tipo Fanuc la P son milisegundos y la pausa no serviría.
        topes: dict[str, float] = {}  # lo que hubo que recortar a la ficha de la máquina (para avisarlo una vez)
        espera_pendiente = False
        try:
            espera_husillo = float(maquina.get("espera_husillo", config.get("espera_husillo", 3)))  # es dato de la máquina
        except (TypeError, ValueError):
            espera_husillo = 3.0
        if not (math.isfinite(espera_husillo) and 0 <= espera_husillo <= 30):
            return error("entrada_invalida", "La espera del husillo no es válida.", "Captúrala en segundos, entre 0 y 30 (0 = sin espera).")
        if post not in POSTS_G4_SEGUNDOS or tipo_maquina != "router":
            espera_husillo = 0.0
        refri_actual = None  # "M7" o "M8" mientras esté prendido
        rpm_actual = None
        herramientas_t: list = []  # (herramienta, número T) con cambiador automático
        resumen = []
        for i, op in enumerate(ops, 1):
            nota_prisma = None  # profundidad que calculó el prisma, para mostrarla en el resultado
            tipo = str(op.get("tipo", ""))
            if tipo not in TIPOS_ROUTER | TIPOS_LASER | TIPOS_PLASMA:
                avisos.append(f"Operación {i}: tipo desconocido, se omitió.")
                continue
            familia = "laser" if tipo in TIPOS_LASER else "plasma" if tipo in TIPOS_PLASMA else "router"
            if familia != tipo_maquina:
                avisos.append(f"Operación {i} ({NOMBRES[tipo]}): no es para esta máquina, se omitió.")
                continue
            capa = op.get("capa")
            # La capa REGISTRO (barrenos para alinear las dos caras) sólo la trabaja la operación que la pide:
            # un «todas las capas» no debe cortarlos como si fueran parte de la pieza.
            sel = [t for t in trazos if (t.capa == capa if capa else t.capa != CAPA_REGISTRO)]
            polys = _poligonos(sel)
            antes = (g.corte, g.minutos)
            nombre = f"{i}. {NOMBRES[tipo]}"
            g.c(nombre + (f" - capa {capa}" if capa else ""))
            if tipo in TIPOS_ROUTER:
                diam = float(op.get("diametro", 6))
                # las fresas de planear y las V anchas pasan de los 30 mm de una fresa común
                diam_max = 80 if tipo in ("planeado", "chaflan", "prisma", "puntos_v", "foto_v") else 30
                if not (0.1 <= diam <= diam_max):
                    return error("entrada_invalida", f"Operación {i}: diámetro de fresa no válido.", f"Captúralo en mm, entre 0.1 y {diam_max}.")
                # Para la simulación del material quitado (leer-gcode.ts)
                g.c(f"HETNA D={diam:.3f}")
                # Rampa de entrada: en perfilados y cajeados (el grabado en V,
                # los barrenos y las roscas entran como siempre). Si se pide en
                # automático (-1), 3 veces el diámetro.
                g.rampa = (diam * 3 if rampa_cfg < 0 else rampa_cfg) if tipo in ("corte", "fuera", "dentro", "cajeado", "incrustacion_hembra", "incrustacion_macho") else 0.0
                receta = parametros_de_corte(material, diam if tipo != "grabado_v" else max(3, diam), material_propio)
                if not receta:
                    return error("entrada_invalida", f"No conozco el material '{material}'.", "Elige uno de la lista.")
                # Parámetros propios de la herramienta (base de herramientas del
                # cliente). Lo que no venga se queda con la receta del material.
                for campo, llave, lo, hi in (("pasada", "profundidad_pasada", 0.05, 50), ("avance", "avance", 10, 30000),
                                             ("penetracion", "penetracion", 5, 10000), ("rpm", "rpm", 500, 60000)):
                    if op.get(campo) not in (None, "", 0):
                        v = float(op[campo])
                        if not (math.isfinite(v) and lo <= v <= hi):
                            return error("entrada_invalida", f"Operación {i}: el valor de {campo} no es válido.", f"Captúralo entre {lo} y {hi}.")
                        receta[llave] = int(round(v)) if campo == "rpm" else v
                # Fresa más delgada que las de la tabla: se dice lo que se bajó (lo capturado a mano se respeta tal cual)
                if receta.get("reducida") and any(op.get(c) in (None, "", 0) for c in ("pasada", "avance", "penetracion")):
                    av = f"Fresa de {diam:g} mm: es más delgada que las de la tabla del material. Se usa {receta['avance']:g} mm/min y {receta['profundidad_pasada']:g} mm por pasada."
                    if av not in avisos:
                        avisos.append(av)
                # La ficha de la máquina manda: el programa nunca pide más rpm ni más avance de lo que da.
                # Si se bajan las rpm, el avance baja en la misma proporción (misma viruta por filo: no se fuerza la fresa).
                if tipo_maquina == "router":
                    rpm_tope, av_tope = _positivo(maquina.get("rpm_max")), _positivo(maquina.get("avance_max"))
                    if rpm_tope and receta["rpm"] > rpm_tope:
                        k = rpm_tope / receta["rpm"]
                        receta["rpm"] = int(rpm_tope)
                        receta["avance"] = max(10.0, round(receta["avance"] * k))
                        receta["penetracion"] = max(5.0, round(receta["penetracion"] * k))
                        topes["rpm"] = rpm_tope
                    if av_tope and (receta["avance"] > av_tope or receta["penetracion"] > av_tope):
                        receta["avance"] = min(receta["avance"], av_tope)
                        receta["penetracion"] = min(receta["penetracion"], av_tope)
                        topes["avance"] = av_tope
                sobre = float(op.get("sobrematerial") or 0)
                if not (math.isfinite(sobre) and 0 <= sobre <= 5):
                    return error("entrada_invalida", f"Operación {i}: el sobrematerial no es válido.", "Captúralo en mm, entre 0 y 5.")
                traslape = float(op.get("traslape", 0.4))
                if not (math.isfinite(traslape) and 0 <= traslape <= 0.95):
                    return error("entrada_invalida", f"Operación {i}: el traslape no es válido.", "Captúralo entre 0 y 95 %.")
                alivio = str(op.get("alivio") or "ninguno")
                if alivio not in ("ninguno", "hueso", "t"):
                    alivio = "ninguno"
                prof = float(op.get("profundidad") or espesor)
                # los barrenos de registro atraviesan el tablero y entran en la cama para alojar los pernos
                prof = max(0.05, min(prof, espesor + (30 if op.get("registro") and tipo == "barrenado" else 2)))
                try:
                    largo_filo = float(op.get("largo_corte") or 0)
                except (TypeError, ValueError):
                    largo_filo = 0
                if tipo not in ("grabado_v", "chaflan", "prisma", "puntos_v", "foto_v") and math.isfinite(largo_filo) and 0 < largo_filo < prof - 0.01:
                    avisos.append(f"{nombre}: la profundidad ({prof:g} mm) es mayor que el largo de corte de la fresa ({largo_filo:g} mm): el zanco rozaría el material. Usa una fresa de filo más largo.")
                # La herramienta es el diámetro y si es recta o en V (no las
                # rpm: una recta de 8 y una V de 12 giran igual en la tabla).
                en_v = tipo in ("grabado_v", "chaflan", "prisma", "puntos_v", "foto_v")
                herramienta = (round(diam, 3), "v", float(op.get("angulo", 90))) if en_v else (round(diam, 3), "recta")
                try:
                    num_t = int(op.get("numero") or 0)
                except (TypeError, ValueError):
                    num_t = 0
                if not (1 <= num_t <= 99):
                    num_t = 0
                if herramienta_actual != herramienta and atc:
                    # con cambiador: la máquina guarda la fresa y toma la que sigue
                    if herramienta_actual is not None:
                        g.subir_a(seguridad)
                        if refri_actual:
                            g.emitir("M9")
                            refri_actual = None
                        g.emitir("M5")
                    usadas = [h for h in herramientas_t if h[0] == herramienta]
                    t = num_t or (usadas[0][1] if usadas else len({h[1] for h in herramientas_t}) + 1)
                    herramientas_t.append((herramienta, t))
                    g.c(f"Herramienta T{t}: {op.get('herramienta') or (f'V {herramienta[2]:g} grados' if en_v else f'fresa {diam:g} mm')}")
                    g.emitir(f"T{t} M6")
                    try:
                        ajuste = int(op.get("ajuste") or 0)
                    except (TypeError, ValueError):
                        ajuste = 0
                    if 1 <= ajuste <= 99 and post != "siemens":
                        g.emitir(f"G43 H{ajuste}")  # largo de herramienta de su registro
                    g.emitir(f"M3 S{receta['rpm']}")
                    herramienta_actual = herramienta
                    rpm_actual = receta["rpm"]
                    espera_pendiente = True
                elif herramienta_actual != herramienta:
                    if herramienta_actual is not None:
                        if not perfil["pausa"]:
                            return error("entrada_invalida", "Tu controlador no puede pausar a mitad del programa para cambiar la herramienta.",
                                         "Haz un programa por herramienta: deja sólo las operaciones de una fresa, baja el archivo y repite con la siguiente.")
                        g.subir_a(seguridad)
                        if refri_actual:
                            g.emitir("M9")
                            refri_actual = None
                        g.emitir("M5")
                        de_fabrica = f"fresa en V de {herramienta[2]:g} grados" if en_v else f"fresa {diam:g} mm"
                        g.c(f"Cambia la herramienta: {op.get('herramienta') or de_fabrica}")
                        g.emitir(perfil["pausa"])
                    g.emitir(f"M3 S{receta['rpm']}")
                    herramienta_actual = herramienta
                    rpm_actual = receta["rpm"]
                    espera_pendiente = True
                elif rpm_actual != receta["rpm"]:
                    g.emitir(f"S{receta['rpm']}")
                    rpm_actual = receta["rpm"]
                # refrigerante de la herramienta de esta operación (M7 aire/niebla, M8 líquido)
                refri = {"m7": "M7", "m8": "M8"}.get(str(op.get("refrigerante") or "").lower())
                if refri != refri_actual:
                    if refri_actual:
                        g.emitir("M9")
                    if refri:
                        g.emitir(refri)
                    refri_actual = refri
                # el husillo acaba de encender: se le da tiempo de tomar velocidad antes de bajar a cortar
                if espera_pendiente:
                    if espera_husillo > 0:
                        g.emitir(f"G4 P{_num_g(espera_husillo)}")
                    espera_pendiente = False
                if tipo in ("corte", "fuera", "dentro"):
                    largo_pest = float(op.get("largo_pestana", 6.0))
                    if not (math.isfinite(largo_pest) and 1 <= largo_pest <= 50):
                        return error("entrada_invalida", f"Operación {i}: el largo de la pestaña no es válido.", "Captúralo en mm, entre 1 y 50.")
                    try:
                        piel = float(op.get("piel") or 0)
                        piel_area = float(op.get("piel_area_m2") or 0.12)
                    except (TypeError, ValueError):
                        piel, piel_area = float("nan"), 0.12
                    if not (math.isfinite(piel) and 0 <= piel <= 2 and piel < prof):
                        return error("entrada_invalida", f"Operación {i}: la piel de cebolla no es válida.", "Captúrala en mm, entre 0 y 2 (0.4 es lo usual) y menor que la profundidad.")
                    if not (math.isfinite(piel_area) and 0.001 <= piel_area <= 3):
                        return error("entrada_invalida", f"Operación {i}: el tamaño de pieza chica no es válido.", "Captúralo en m², entre 0.001 y 3 (0.12 es lo usual).")
                    figuras = op_contorno(g, polys, tipo, diam / 2, prof, receta,
                                          int(op.get("pestanas", 4 if tipo != "dentro" else 0)) if op.get("con_pestanas", True) else 0,
                                          min(prof * 0.5, float(op.get("alto_pestana", 1.5))), avisos, nombre, sobre, alivio, largo_pest,
                                          piel if tipo != "dentro" else 0.0, piel_area * 1e6)
                elif tipo == "linea":
                    figuras = op_linea(g, sel, prof, receta)
                elif tipo in ("cajeado", "incrustacion_hembra"):
                    figuras = op_cajeado(g, polys, diam / 2, prof, receta, traslape, avisos, sobre, alivio)
                elif tipo == "incrustacion_macho":
                    holgura = float(op.get("holgura", 0.1))
                    if not (math.isfinite(holgura) and 0 <= holgura <= 2):
                        return error("entrada_invalida", f"Operación {i}: la holgura no es válida.", "Captúrala en mm, entre 0 y 2.")
                    piezas = forma_incrustable(polys, diam / 2, holgura)
                    figuras = op_contorno(g, piezas, "fuera", diam / 2, prof, receta,
                                          int(op.get("pestanas", 4)) if op.get("con_pestanas", True) else 0,
                                          min(prof * 0.5, float(op.get("alto_pestana", 1.5))), avisos, nombre, sobre, "ninguno", float(op.get("largo_pestana", 6.0)))
                elif tipo == "acanalado":
                    rampa = float(op.get("rampa", 10))
                    if not (math.isfinite(rampa) and 0 <= rampa <= 500):
                        return error("entrada_invalida", f"Operación {i}: el largo de rampa no es válido.", "Captúralo en mm, entre 0 y 500.")
                    figuras = op_acanalado(g, sel, prof, receta, rampa)
                elif tipo == "textura":
                    sep = float(op.get("separacion_textura") or diam * 0.8)
                    onda = float(op.get("onda", 30))
                    ang = float(op.get("angulo_textura", 0))
                    if not (math.isfinite(sep) and 0.5 <= sep <= 100 and math.isfinite(onda) and 5 <= onda <= 500 and math.isfinite(ang)):
                        return error("entrada_invalida", f"Operación {i}: los datos de la textura no son válidos.", "Separación entre 0.5 y 100 mm, largo de onda entre 5 y 500 mm.")
                    figuras = op_textura(g, polys, prof, receta, sep, ang, onda, avisos)
                elif tipo == "roscado":
                    paso = float(op.get("paso") or 0)
                    if not (math.isfinite(paso) and 0.2 <= paso <= 10):
                        return error("entrada_invalida", f"Operación {i}: el paso de la rosca no es válido.", "Captúralo en mm, entre 0.2 y 10 (M6 = 1, M8 = 1.25, M10 = 1.5).")
                    figuras = op_roscado(g, polys, diam, prof, receta, paso, bool(op.get("rosca_izquierda")), avisos, bool(op.get("rosca_exterior")))
                elif tipo == "planeado":
                    ang = float(op.get("angulo_pasadas", 0))
                    if not math.isfinite(ang):
                        return error("entrada_invalida", f"Operación {i}: el ángulo de las pasadas no es válido.", "Captúralo en grados: 0 = a lo largo de X, 90 = a lo largo de Y.")
                    figuras = op_planeado(g, polys, diam / 2, prof, receta, traslape, ang, bool(op.get("pasar_borde", True)), avisos)
                elif tipo == "chaflan":
                    ancho_ch = float(op.get("ancho_chaflan") or 0)
                    punta = float(op.get("punta_afuera") or 0)
                    if not (math.isfinite(ancho_ch) and 0.1 <= ancho_ch <= 30):
                        return error("entrada_invalida", f"Operación {i}: el ancho del chaflán no es válido.", "Captúralo en mm, entre 0.1 y 30.")
                    if not (math.isfinite(punta) and 0 <= punta <= 10):
                        return error("entrada_invalida", f"Operación {i}: la distancia de la punta afuera no es válida.", "Captúrala en mm, entre 0 y 10.")
                    figuras, z_ch = op_chaflan(g, polys, diam, float(op.get("angulo", 90)), ancho_ch, punta, espesor, receta, avisos)
                    if figuras:
                        g.c(f"Chaflan de {ancho_ch:g} mm: la V baja {z_ch:.3f} mm")
                elif tipo == "grabado_v":
                    r_des = float(op.get("fresa_desbaste") or 0) / 2
                    if not (math.isfinite(r_des) and 0 <= r_des <= 15):
                        return error("entrada_invalida", f"Operación {i}: el diámetro de la fresa de desbaste no es válido.", "Captúralo en mm, entre 1 y 30, o deja apagado el vaciado del fondo.")
                    figuras = op_grabado_v(g, polys, float(op.get("angulo", 90)), prof, receta, avisos, r_des)
                elif tipo == "foto_v":
                    figuras, nota_foto = op_foto_v(g, sel, diam, float(op.get("angulo", 90)), prof, receta, avisos)
                    if figuras:
                        g.c(f"Foto en V: {figuras} surcos; el mas hondo baja {nota_foto:.3f} mm")
                elif tipo == "puntos_v":
                    figuras, nota_puntos = op_puntos_v(g, polys, diam, float(op.get("angulo", 90)), prof, receta, avisos)
                    if figuras:
                        g.c(f"Semitono: {figuras} puntos; el mas hondo baja {nota_puntos:.3f} mm")
                elif tipo == "prisma":
                    completo = bool(op.get("prisma_completo", True))
                    figuras, z_pr, ancho_pr = op_prisma(g, polys, diam, float(op.get("angulo", 90)), prof, completo, espesor, receta, avisos)
                    if figuras:
                        g.c(f"Prisma: la V baja {z_pr:.3f} mm; trazo mas ancho {ancho_pr:.2f} mm")
                        nota_prisma = {"profundidad": round(z_pr, 2), "trazo_mm": round(ancho_pr, 2)}
                elif tipo == "v_fondo":
                    figuras = op_fondo_v(g, polys, float(op.get("angulo", 90)), diam / 2, prof, receta, traslape, avisos)
                else:
                    figuras = op_barrenado(g, polys, diam, prof, receta, avisos)
                g.subir()
            elif tipo in TIPOS_PLASMA:
                par = _parametros_plasma(op, espesor, seguridad)
                if isinstance(par, dict) and par.get("ok") is False:
                    return par
                g.c(f"Plasma {espesor:g} mm: corte a {par['velocidad']:g} mm/min, kerf {par['kerf']:g} mm, perforación a {par['altura_perforacion']:g} mm por {par['retardo']:g} s, corte a {par['altura_corte']:g} mm")
                g.c("El cero de Z es la cara superior de la lamina. Sin control automatico de altura (THC): la lamina debe estar plana.")
                figuras = op_plasma(g, polys, par, espesor, avisos, nombre)
            else:
                figuras = op_laser(g, sel, polys, tipo.split("_")[1], float(op.get("potencia", 80)),
                                   float(op.get("velocidad", 1500)), int(op.get("pasadas", 1)), float(op.get("separacion", 0.15)), avisos)
            if figuras == 0:
                avisos.append(f"{nombre}: no encontró figuras para trabajar" + (" (revisa la capa)." if capa else " (necesita contornos cerrados)."))
            resumen.append({
                "tipo": tipo,
                "nombre": NOMBRES[tipo],
                "capa": capa or None,
                "figuras": figuras,
                "largo_mm": round(g.corte - antes[0], 1),
                "minutos": round(g.minutos - antes[1], 2),
                **({"prisma": nota_prisma} if nota_prisma else {}),
            })
        g.subir_a(seguridad)
        if refri_actual:
            g.emitir("M9")
        if not g.sinz or tipo_maquina == "laser":
            g.emitir("M5")
        if al_terminar == "origen":
            g.emitir("G0 X0 Y0")
        elif al_terminar == "estacion":
            g.c("Fin: la maquina se estaciona fuera de la pieza")
            g.emitir(f"G0 X{estacion[0]:.3f} Y{estacion[1]:.3f}")
        else:
            g.c("Fin: la maquina se queda donde termino, con la fresa arriba")
        g.emitir(perfil["fin"])
        # el archivo para la máquina; si el controlador no acepta comentarios,
        # aparte va la versión con comentarios para la simulación (trae el
        # diámetro de cada fresa)
        lineas_maquina = con_cero_z_en_cama(g.lineas, espesor) if cero_z_cama else g.lineas
        # Arcos G2/G3 (opcional, apagado de fábrica): las curvas salen como arcos y no como cientos de rectas
        con_arcos_g = bool(config.get("arcos")) and not perfil.get("formato")
        n_arcos = 0
        if config.get("arcos") and perfil.get("formato"):
            avisos.append("Los arcos G2/G3 no aplican a este formato de archivo: el programa salió con tramos rectos.")
        if con_arcos_g:
            antes = len(lineas_maquina)
            lineas_maquina, n_arcos = con_arcos(lineas_maquina)
            if n_arcos:
                avisos.append(f"Curvas con arcos G2/G3: {n_arcos} arcos, {antes - len(lineas_maquina)} líneas menos. El centro va con I J medidos desde el inicio del arco (incremental): en Mach3 revisa que «IJ Mode» esté en «Inc». Corre primero un corte en el aire.")
        with open(ruta_salida, "w", encoding="utf-8", newline="") as f:
            f.write(texto_para_maquina(lineas_maquina, post))
        # la vista previa y el simulador siempre trabajan con Z0 arriba del material
        if not perfil["comentarios"] or cero_z_cama or n_arcos:
            with open(ruta_salida + ".sim", "w", encoding="utf-8") as f:
                f.write("\n".join(g.lineas) + "\n")
        todos = [p for t in trazos for p in t.pts]
        xs = [p[0] for p in todos]
        ys = [p[1] for p in todos]
        if (min(xs) < -0.01 or min(ys) < -0.01) and origen_xy == "bi":
            avisos.append("El dibujo tiene partes con X o Y negativas: revisa el origen antes de cortar.")
        avisos.extend(avisos_de_maquina(maquina, tipo_maquina, g.lineas, xs, ys, espesor, seguridad))
        if "rpm" in topes:
            avisos.append(f"Las rpm se bajaron a {topes['rpm']:.0f}, el tope de tu husillo, y el avance en la misma proporción para no forzar la fresa.")
        if "avance" in topes:
            avisos.append(f"El avance se limitó a {topes['avance']:.0f} mm/min, el tope de tu máquina: el programa ya sale con ese avance.")
        return {
            "ok": True,
            "plan": {
                "operaciones": resumen,
                "largo_corte_mm": round(g.corte, 1),
                "recorrido_rapido_mm": round(g.rapido, 1),
                "tiempo_estimado_min": round(g.minutos * 1.15, 1),  # +15%: aceleraciones
                "lineas": len(g.lineas),
                "capas": sorted({t.capa for t in trazos}),
                "medidas": [round(max(xs) - min(xs), 1), round(max(ys) - min(ys), 1)],
                "post": post,
                "cambiador": atc,
                "advertencias": avisos,
            },
        }
    except OverflowError:
        return error("fuera_de_rango", "El programa sale demasiado grande.",
                     "Sube la separación del relleno o el paso, o usa una fresa más grande.")
    except Exception as e:  # noqa: BLE001
        return error("fallo_de_ejecucion", f"No se pudo generar el G-code: {e}",
                     "Vuelve a intentarlo. Si sigue fallando, mándanos el archivo y lo revisamos.", reintentable=True)


if __name__ == "__main__":
    if len(sys.argv) < 4:
        print("uso: cam2d.py entrada.dxf salida.nc config.json")
        raise SystemExit(2)
    with open(sys.argv[3], encoding="utf-8") as f:
        cfg = json.load(f)
    print(json.dumps(generar(sys.argv[1], sys.argv[2], cfg), ensure_ascii=False))
