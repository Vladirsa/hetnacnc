"""Prisma: letras en relieve con lomo afilado, talladas con la punta de la V sobre la orilla.
Desde infra/cam:  python3 -m unittest discover tests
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
import cam2d  # noqa: E402

BARRA = [(0, 0), (80, 0), (80, 10), (0, 10)]  # un trazo de 10 mm de ancho


def _generar(figuras, op, espesor=18):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    for pts in figuras:
        d.modelspace().add_lwpolyline(pts, close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": espesor, "maquina": {"tipo": "router", "post": "mach3"}, "operaciones": [{"tipo": "prisma", "diametro": 20, "angulo": 90, "pasada": 30, **op}]}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _cortes(g):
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
        if modo == 1 and z < 0 and abs(z - z0) < 1e-6 and (x != x0 or y != y0):
            sal.append((x0, y0, x, y, z))
    return sal


class Prisma(unittest.TestCase):
    def test_medio_ancho_del_trazo(self):
        self.assertAlmostEqual(cam2d.medio_ancho_maximo(Polygon(BARRA)), 5, delta=0.02)
        ele = Polygon([(0, 0), (40, 0), (40, 6), (12, 6), (12, 50), (0, 50)])  # brazo de 6 y poste de 12
        self.assertAlmostEqual(cam2d.medio_ancho_maximo(ele), 6, delta=0.3)

    def test_prisma_completo_cierra_el_lomo_a_ras(self):
        # trazo de 10 mm y V de 90°: cada bisel avanza lo mismo que baja -> 5 mm de fondo
        r, g = _generar([BARRA], {})
        self.assertTrue(r["ok"], r)
        z = min(t[4] for t in _cortes(g))
        self.assertAlmostEqual(z, -5, delta=0.02)
        self.assertAlmostEqual(r["plan"]["operaciones"][0]["prisma"]["profundidad"], 5, delta=0.02)
        self.assertAlmostEqual(r["plan"]["operaciones"][0]["prisma"]["trazo_mm"], 10, delta=0.05)
        # V de 60°: tan(30°) -> más hondo
        r, g = _generar([BARRA], {"angulo": 60})
        self.assertAlmostEqual(min(t[4] for t in _cortes(g)), -5 / math.tan(math.radians(30)), delta=0.05)

    def test_la_punta_va_sobre_la_orilla_de_la_figura(self):
        r, g = _generar([BARRA], {})
        orilla = Polygon(BARRA).exterior
        for x0, y0, x1, y1, z in _cortes(g):
            self.assertLess(orilla.distance(LineString([(x0, y0), (x1, y1)])), 0.01)
        self.assertAlmostEqual(sum(math.hypot(t[2] - t[0], t[3] - t[1]) for t in _cortes(g)), orilla.length, delta=0.5)

    def test_baja_en_varias_pasadas(self):
        r, g = _generar([BARRA], {"pasada": 2})
        self.assertEqual(sorted({round(t[4], 2) for t in _cortes(g)}), [-5.0, -3.33, -1.67])

    def test_con_profundidad_fija_avisa_si_la_cima_queda_plana(self):
        r, g = _generar([BARRA], {"prisma_completo": False, "profundidad": 2})
        self.assertAlmostEqual(min(t[4] for t in _cortes(g)), -2, places=3)
        self.assertTrue(any("cima plana" in a for a in r["plan"]["advertencias"]))

    def test_avisa_si_la_v_es_angosta_o_el_material_delgado(self):
        r, g = _generar([BARRA], {"diametro": 6})
        self.assertTrue(any("no cabe" in a for a in r["plan"]["advertencias"]))
        ancha = [(0, 0), (80, 0), (80, 40), (0, 40)]
        r, g = _generar([ancha], {"diametro": 60}, espesor=12)
        self.assertGreaterEqual(min(t[4] for t in _cortes(g)), -11.51)
        self.assertTrue(any("espesor" in a for a in r["plan"]["advertencias"]))

    def test_recorre_tambien_los_huecos(self):
        aro = [(0, 0), (60, 0), (60, 60), (0, 60)]
        hueco = [(20, 20), (40, 20), (40, 40), (20, 40)]
        r, g = _generar([aro, hueco], {})
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 2)  # orilla de afuera y la del hueco
        # el aro mide 20 mm de ancho (10 de fondo), pero en las esquinas el trazo es más ancho: 11.7
        self.assertAlmostEqual(min(t[4] for t in _cortes(g)), -40 / (2 + math.sqrt(2)), delta=0.05)


if __name__ == "__main__":
    unittest.main()
