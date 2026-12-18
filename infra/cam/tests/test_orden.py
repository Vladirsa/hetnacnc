"""Pruebas del orden de corte (router y láser): menos recorrido en vacío y lo de adentro primero.
Se ejecutan desde la carpeta infra/cam con:  python3 -m unittest discover tests
"""
import math
import os
import re
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))

import ezdxf  # noqa: E402
import cam2d  # noqa: E402


def _cuadro(msp, x, y, lado=10):
    msp.add_lwpolyline([(x, y), (x + lado, y), (x + lado, y + lado), (x, y + lado)], close=True)


def _correr(dibujar, tipo="router", op=None, **extra):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    dibujar(d.modelspace())
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    if op is None:
        op = {"tipo": "laser_corte", "potencia": 80, "velocidad": 600, "pasadas": 1} if tipo == "laser" else {"tipo": "fuera", "diametro": 3, "profundidad": 3}
    cfg = {"espesor": 3, "material": "mdf", "maquina": {"tipo": tipo, "post": "grbl" if tipo == "router" else "laser_grbl"}, "operaciones": [op], **extra}
    r = cam2d.generar(dxf, nc, cfg)
    txt = ""
    if os.path.exists(nc):
        with open(nc) as f:
            txt = f.read()
    return r, txt


def _trayecto_en_vacio(txt):
    """Suma de los traslados rápidos (G0) en XY."""
    x = y = 0.0
    total = 0.0
    for linea in txt.splitlines():
        if not re.match(r"G0\b", linea):
            m = re.search(r"X(-?[\d.]+)", linea)
            n = re.search(r"Y(-?[\d.]+)", linea)
            x = float(m.group(1)) if m else x
            y = float(n.group(1)) if n else y
            continue
        m = re.search(r"X(-?[\d.]+)", linea)
        n = re.search(r"Y(-?[\d.]+)", linea)
        nx = float(m.group(1)) if m else x
        ny = float(n.group(1)) if n else y
        total += math.hypot(nx - x, ny - y)
        x, y = nx, ny
    return total


def _revuelto(msp):
    # cuadros en un orden que obliga a ir y venir
    for x, y in [(0, 0), (200, 0), (20, 0), (180, 0), (40, 0), (160, 0), (60, 0), (140, 0)]:
        _cuadro(msp, x, y)


class OrdenDeCorte(unittest.TestCase):
    def test_router_recorre_menos_en_vacio(self):
        a, txt_a = _correr(_revuelto, orden_corte="archivo")
        o, txt_o = _correr(_revuelto)
        self.assertTrue(a["ok"], a)
        self.assertTrue(o["ok"], o)
        self.assertLess(_trayecto_en_vacio(txt_o), _trayecto_en_vacio(txt_a) * 0.6)

    def test_mismas_figuras_en_ambos_ordenes(self):
        a, _ = _correr(_revuelto, orden_corte="archivo")
        o, _ = _correr(_revuelto)
        self.assertEqual(a["plan"]["operaciones"][0]["figuras"], o["plan"]["operaciones"][0]["figuras"])

    def test_laser_corta_primero_el_agujero(self):
        def pieza(msp):
            _cuadro(msp, 0, 0, 100)  # contorno primero en el archivo
            _cuadro(msp, 40, 40, 20)  # agujero después
        r, txt = _correr(pieza, tipo="laser")
        self.assertTrue(r["ok"], r)
        primero = re.search(r"G0 X([\d.]+) Y([\d.]+)", txt)
        self.assertIsNotNone(primero)
        self.assertGreaterEqual(float(primero.group(1)), 39.0)  # empezó en el agujero, no en el borde

    def test_laser_en_orden_de_archivo_respeta_el_dibujo(self):
        def pieza(msp):
            _cuadro(msp, 0, 0, 100)
            _cuadro(msp, 40, 40, 20)
        r, txt = _correr(pieza, tipo="laser", orden_corte="archivo")
        primero = re.search(r"G0 X([\d.]+) Y([\d.]+)", txt)
        self.assertLessEqual(float(primero.group(1)), 1.0)

    def test_orden_invalido(self):
        r, _ = _correr(_revuelto, orden_corte="al_azar")
        self.assertFalse(r["ok"])


if __name__ == "__main__":
    unittest.main()
