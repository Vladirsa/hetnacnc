"""Grabado en V con fondo plano: una fresa recta vacía el centro y la V hace las paredes.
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

LETRA = [(0, 0), (80, 0), (80, 50), (0, 50)]  # una figura ancha: con 3 mm de fondo queda centro plano
V = {"tipo": "grabado_v", "diametro": 12, "angulo": 90, "profundidad": 3}


def _generar(figuras, ops):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    for pts in figuras:
        d.modelspace().add_lwpolyline(pts, close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 18, "maquina": {"tipo": "router", "post": "mach3"}, "operaciones": ops}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _cortes(g):
    """Tramos G1 por operación: {n: [(x0, y0, x1, y1, z)]} con z bajo la superficie y sin cambiar de altura."""
    x = y = 0.0
    z = 99.0
    modo, op, sal = 0, 0, {}
    for l in g.splitlines():
        m = re.match(r"\((\d+)\. ", l)
        if m:
            op = int(m.group(1))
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
            sal.setdefault(op, []).append((x0, y0, x, y, z))
    return sal


class FondoPlano(unittest.TestCase):
    def test_la_recta_no_toca_la_franja_de_las_paredes(self):
        r, g = _generar([LETRA], [{"tipo": "v_fondo", "diametro": 6, "angulo": 90, "profundidad": 3}])
        self.assertTrue(r["ok"], r)
        # V de 90° a 3 mm: la pared ocupa 3 mm; el centro de una recta de 6 no puede acercarse a menos de 3 + 3 = 6 mm de la orilla
        permitido = Polygon(LETRA).buffer(-6 + 0.02)
        tramos = _cortes(g)[1]
        self.assertTrue(tramos)
        for x0, y0, x1, y1, z in tramos:
            self.assertTrue(permitido.covers(LineString([(x0, y0), (x1, y1)])), (x0, y0, x1, y1))
        self.assertAlmostEqual(min(t[4] for t in tramos), -3, places=3)

    def test_con_desbaste_la_v_recorre_mucho_menos(self):
        grande = [(0, 0), (240, 0), (240, 150), (0, 150)]  # un letrero: casi todo es fondo plano
        r1, g1 = _generar([grande], [V])
        r2, g2 = _generar([grande], [{"tipo": "v_fondo", "diametro": 6, "angulo": 90, "profundidad": 3}, {**V, "fresa_desbaste": 6}])
        self.assertTrue(r2["ok"], r2)
        sola = r1["plan"]["operaciones"][0]["largo_mm"]
        con = r2["plan"]["operaciones"][1]["largo_mm"]
        self.assertLess(con, sola * 0.6)

    def test_la_v_sigue_haciendo_todas_las_paredes(self):
        r, g = _generar([LETRA], [{"tipo": "v_fondo", "diametro": 6, "angulo": 90, "profundidad": 3}, {**V, "fresa_desbaste": 6}])
        v = _cortes(g)[2]
        zs = sorted({round(t[4], 2) for t in v})
        self.assertAlmostEqual(zs[0], -3, places=2)       # llega al fondo
        self.assertGreater(zs[-1], -0.3)                  # y empieza casi a ras, en la orilla
        self.assertGreaterEqual(len(zs), 6)                   # pared hecha en varios niveles
        # hay una vuelta completa por el pie de la pared (a 3 mm de la orilla)
        pie = Polygon(LETRA).buffer(-3).exterior
        al_fondo = [t for t in v if abs(t[4] + 3) < 1e-3]
        cerca = sum(math.hypot(t[2] - t[0], t[3] - t[1]) for t in al_fondo if pie.distance(LineString([t[:2], t[2:4]])) < 0.4)
        self.assertGreater(cerca, pie.length * 0.9)

    def test_la_v_repasa_los_rincones_donde_la_recta_no_cupo(self):
        r, g = _generar([LETRA], [{"tipo": "v_fondo", "diametro": 6, "angulo": 90, "profundidad": 3}, {**V, "fresa_desbaste": 6}])
        v = [t for t in _cortes(g)[2] if abs(t[4] + 3) < 1e-3]
        fondo = Polygon(LETRA).buffer(-3, join_style=1)
        # lejos de las esquinas y del pie de la pared la V ya no pasa
        centro = Polygon(LETRA).buffer(-8)
        self.assertFalse(any(centro.intersects(LineString([t[:2], t[2:4]])) for t in v))
        # pero sí trabaja en las esquinas del fondo (la recta deja ahí un rincón redondo)
        esquina = fondo.intersection(Polygon([(3, 3), (5.5, 3), (5.5, 5.5), (3, 5.5)]))
        self.assertTrue(any(esquina.buffer(0.5).intersects(LineString([t[:2], t[2:4]])) for t in v))

    def test_figura_angosta_no_tiene_fondo_y_lo_dice(self):
        angosta = [(0, 0), (60, 0), (60, 4), (0, 4)]
        r, g = _generar([angosta], [{"tipo": "v_fondo", "diametro": 3, "angulo": 90, "profundidad": 3}, {**V, "fresa_desbaste": 3}])
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 0)
        self.assertTrue(any("angostas" in a for a in r["plan"]["advertencias"]))
        self.assertEqual(r["plan"]["operaciones"][1]["figuras"], 1)  # la V la graba completa

    def test_sin_desbaste_el_grabado_sale_igual_que_antes(self):
        r1, g1 = _generar([LETRA], [V])
        r2, g2 = _generar([LETRA], [{**V, "fresa_desbaste": 0}])
        self.assertEqual(g1, g2)


if __name__ == "__main__":
    unittest.main()
