"""Pruebas del planeado (rectificar una cara) y del chaflán (bisel con fresa en V).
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
from shapely.geometry import LineString, Polygon  # noqa: E402
from shapely.ops import unary_union  # noqa: E402
import cam2d  # noqa: E402


def _generar(figuras, op, espesor=18):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    for pts in figuras:
        d.modelspace().add_lwpolyline(pts, close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": espesor, "maquina": {"tipo": "router", "post": "mach3"}, "operaciones": [op]}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _recorrido(g):
    x = y = 0.0
    z = 99.0
    modo, sal = 0, []
    for l in g.splitlines():
        l = re.sub(r"\(.*?\)", "", l)
        m = re.match(r"\s*G0?([01])\b", l)
        if m:
            modo = int(m.group(1))
        nx, ny, nz = (re.search(rf"{e}(-?[\d.]+)", l) for e in "XYZ")
        if not (nx or ny or nz):
            continue
        x0, y0, z0 = x, y, z
        x = float(nx.group(1)) if nx else x
        y = float(ny.group(1)) if ny else y
        z = float(nz.group(1)) if nz else z
        sal.append((modo, x0, y0, z0, x, y, z))
    return sal


def _cortes(g, z=None):
    """Tramos en los que la fresa corta (G1 bajo la superficie, sin cambiar de altura)."""
    return [m for m in _recorrido(g) if m[0] == 1 and m[6] < 0 and abs(m[3] - m[6]) < 1e-6 and (z is None or abs(m[6] - z) < 1e-6)]


CUADRO = [(0, 0), (300, 0), (300, 200), (0, 200)]


class Planeado(unittest.TestCase):
    OP = {"tipo": "planeado", "diametro": 25, "profundidad": 1, "pasada": 1}

    def test_barre_toda_el_area_sin_dejar_franjas(self):
        r, g = _generar([CUADRO], self.OP)
        self.assertTrue(r["ok"], r)
        barrido = unary_union([LineString([(m[1], m[2]), (m[4], m[5])]).buffer(12.5) for m in _cortes(g)])
        self.assertLess(Polygon(CUADRO).difference(barrido).area, 0.5)

    def test_las_pasadas_no_se_separan_mas_que_el_traslape(self):
        r, g = _generar([CUADRO], {**self.OP, "traslape": 0.5})
        ys = sorted({round(m[2], 3) for m in _cortes(g) if abs(m[2] - m[5]) < 1e-6 and abs(m[1] - m[4]) > 50})
        self.assertGreater(len(ys), 5)
        self.assertLessEqual(max(b - a for a, b in zip(ys, ys[1:])), 12.5 + 1e-3)
        self.assertAlmostEqual(ys[0], 0, places=2)   # la primera y la última caen sobre la orilla
        self.assertAlmostEqual(ys[-1], 200, places=2)

    def test_una_sola_entrada_por_nivel(self):
        r, g = _generar([CUADRO], {**self.OP, "profundidad": 2})
        bajadas = [m for m in _recorrido(g) if m[0] == 1 and m[3] > 0 and m[6] < 0]
        self.assertEqual(len(bajadas), 2)  # dos niveles de 1 mm, ida y vuelta sin subir
        self.assertAlmostEqual(min(m[6] for m in _recorrido(g)), -2, places=3)

    def test_sin_pasarse_del_borde_la_fresa_se_queda_adentro(self):
        r, g = _generar([CUADRO], {**self.OP, "pasar_borde": False})
        dentro = Polygon(CUADRO).buffer(-12.5 + 0.01)
        for m in _cortes(g):
            self.assertTrue(dentro.covers(LineString([(m[1], m[2]), (m[4], m[5])])), m)

    def test_a_90_grados_las_pasadas_van_a_lo_largo_de_y(self):
        r, g = _generar([CUADRO], {**self.OP, "angulo_pasadas": 90})
        largas = [m for m in _cortes(g) if math.hypot(m[4] - m[1], m[5] - m[2]) > 50]
        self.assertTrue(largas)
        self.assertTrue(all(abs(m[1] - m[4]) < 1e-3 for m in largas))

    def test_acepta_una_fresa_de_planear_de_50_mm(self):
        r, g = _generar([CUADRO], {**self.OP, "diametro": 50})
        self.assertTrue(r["ok"], r)
        r, g = _generar([CUADRO], {"tipo": "cajeado", "diametro": 50, "profundidad": 1})
        self.assertFalse(r["ok"])  # las demás operaciones siguen con el tope de 30 mm

    def test_respeta_una_isla(self):
        isla = [(120, 80), (180, 80), (180, 120), (120, 120)]
        r, g = _generar([CUADRO, isla], {**self.OP, "pasar_borde": False})
        prohibido = Polygon(isla).buffer(12.5 - 0.05)
        for m in _cortes(g):
            self.assertFalse(prohibido.crosses(LineString([(m[1], m[2]), (m[4], m[5])])) or prohibido.contains(LineString([(m[1], m[2]), (m[4], m[5])])), m)


class Chaflan(unittest.TestCase):
    PIEZA = [(0, 0), (100, 0), (100, 60), (0, 60)]

    def test_la_profundidad_sale_del_ancho_y_del_angulo(self):
        r, g = _generar([self.PIEZA], {"tipo": "chaflan", "diametro": 12, "angulo": 90, "ancho_chaflan": 2, "pasada": 5})
        self.assertTrue(r["ok"], r)
        self.assertAlmostEqual(min(m[6] for m in _recorrido(g)), -2.0, places=3)  # V de 90°: 2 mm de bisel = 2 mm de fondo
        r, g = _generar([self.PIEZA], {"tipo": "chaflan", "diametro": 12, "angulo": 60, "ancho_chaflan": 2, "pasada": 5})
        self.assertAlmostEqual(min(m[6] for m in _recorrido(g)), -2 / math.tan(math.radians(30)), places=2)

    def test_la_punta_sigue_la_linea(self):
        r, g = _generar([self.PIEZA], {"tipo": "chaflan", "diametro": 12, "angulo": 90, "ancho_chaflan": 2, "pasada": 5})
        orilla = Polygon(self.PIEZA).exterior
        for m in _cortes(g):
            self.assertLess(orilla.distance(LineString([(m[1], m[2]), (m[4], m[5])])), 0.01)

    def test_con_la_punta_afuera_baja_mas_y_el_bisel_mide_lo_mismo(self):
        r, g = _generar([self.PIEZA], {"tipo": "chaflan", "diametro": 12, "angulo": 90, "ancho_chaflan": 2, "punta_afuera": 1, "pasada": 5})
        z = min(m[6] for m in _recorrido(g))
        self.assertAlmostEqual(z, -3.0, places=3)
        pieza = Polygon(self.PIEZA)
        for m in _cortes(g, z):
            medio = LineString([(m[1], m[2]), (m[4], m[5])]).interpolate(0.5, normalized=True)
            self.assertFalse(pieza.contains(medio))
            self.assertAlmostEqual(pieza.exterior.distance(medio), 1.0, delta=0.06)  # 1 mm afuera; a esa distancia la V mide 3 - 1 = 2 mm de bisel

    def test_avisa_si_el_bisel_no_cabe_en_la_v(self):
        r, g = _generar([self.PIEZA], {"tipo": "chaflan", "diametro": 6, "angulo": 90, "ancho_chaflan": 5, "pasada": 9})
        self.assertTrue(any("no caben" in a for a in r["plan"]["advertencias"]))

    def test_no_baja_mas_que_el_espesor(self):
        r, g = _generar([self.PIEZA], {"tipo": "chaflan", "diametro": 30, "angulo": 60, "ancho_chaflan": 8, "pasada": 20}, espesor=6)
        self.assertGreaterEqual(min(m[6] for m in _recorrido(g)), -6.001)
        self.assertTrue(any("espesor" in a for a in r["plan"]["advertencias"]))

    def test_en_un_hueco_la_punta_afuera_va_hacia_el_hueco(self):
        hueco = [(30, 20), (70, 20), (70, 40), (30, 40)]
        r, g = _generar([self.PIEZA, hueco], {"tipo": "chaflan", "diametro": 12, "angulo": 90, "ancho_chaflan": 1, "punta_afuera": 1, "pasada": 5})
        material = Polygon(self.PIEZA, [hueco])
        for m in _cortes(g, -2.0):
            medio = LineString([(m[1], m[2]), (m[4], m[5])]).interpolate(0.5, normalized=True)
            self.assertFalse(material.contains(medio), m)


if __name__ == "__main__":
    unittest.main()
