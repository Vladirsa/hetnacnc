"""Semitono: cada círculo se vuelve un piquete de la fresa en V, tan hondo como pida su diámetro.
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
import cam2d  # noqa: E402


def _generar(circulos, op=None, extra=None):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    m = d.modelspace()
    for x, y, r in circulos:
        m.add_circle((x, y), r)
    if extra:
        m.add_lwpolyline(extra, close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 12, "maquina": {"tipo": "router", "post": "mach3"},
           "operaciones": [{"tipo": "puntos_v", "diametro": 12, "angulo": 90, "profundidad": 6, **(op or {})}]}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _piquetes(g):
    """(x, y, z) de cada bajada a cortar."""
    x = y = 0.0
    sal = []
    for l in g.splitlines():
        l = re.sub(r"\(.*?\)", "", l)
        nx, ny, nz = (re.search(rf"{e}(-?[\d.]+)", l) for e in "XYZ")
        x = float(nx.group(1)) if nx else x
        y = float(ny.group(1)) if ny else y
        if l.startswith("G1") and nz:
            sal.append((x, y, float(nz.group(1))))
    return sal


class Semitono(unittest.TestCase):
    def test_la_profundidad_da_el_diametro_del_punto(self):
        r, g = _generar([(10, 10, 0.5), (20, 10, 1.5), (30, 10, 3)])
        self.assertTrue(r["ok"], r)
        p = sorted(_piquetes(g))
        self.assertEqual(len(p), 3)
        # V de 90°: el punto mide el doble de lo que baja → baja lo mismo que el radio
        # (el DXF trae el círculo como polígono: tolerancia de 2 %)
        for (x, _, z), radio in zip(p, (0.5, 1.5, 3)):
            self.assertAlmostEqual(-z, radio, delta=radio * 0.02 + 0.005)
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 3)

    def test_v_de_60_baja_mas_para_el_mismo_punto(self):
        _, g = _generar([(10, 10, 2)], {"angulo": 60})
        z = _piquetes(g)[0][2]
        self.assertAlmostEqual(-z, 2 / math.tan(math.radians(30)), delta=0.08)

    def test_nunca_pasa_de_la_profundidad_maxima_y_avisa(self):
        r, g = _generar([(10, 10, 5)], {"profundidad": 2})
        self.assertAlmostEqual(_piquetes(g)[0][2], -2.0, places=3)
        self.assertTrue(any("más chicos" in a for a in r["plan"]["advertencias"]))

    def test_una_v_angosta_no_hace_puntos_mas_anchos_que_ella(self):
        r, g = _generar([(10, 10, 4)], {"diametro": 6, "profundidad": 10})
        self.assertAlmostEqual(_piquetes(g)[0][2], -3.0, places=3)  # V de 6 mm a 90°: 3 mm de hondo como máximo
        self.assertTrue(any("más chicos" in a for a in r["plan"]["advertencias"]))

    def test_lo_que_no_es_circulo_se_omite_con_aviso(self):
        r, g = _generar([(10, 10, 1)], extra=[(30, 0), (60, 0), (60, 30), (30, 30)])
        self.assertEqual(len(_piquetes(g)), 1)
        self.assertTrue(any("no son círculos" in a for a in r["plan"]["advertencias"]))

    def test_entre_puntos_viaja_arriba_y_no_arrastra_la_fresa(self):
        _, g = _generar([(x * 4, y * 4, 1) for x in range(10) for y in range(10)])
        z = 5.0
        for l in g.splitlines():
            l = re.sub(r"\(.*?\)", "", l)
            nz = re.search(r"Z(-?[\d.]+)", l)
            if nz:
                z = float(nz.group(1))
            if "X" in l or "Y" in l:
                self.assertTrue(l.startswith("G0") and z >= 5, l)  # sólo traslados, siempre a la altura de seguridad

    def test_zigzag_por_renglones_recorre_poco(self):
        pts = [(x * 4, y * 4, 1) for x in range(20) for y in range(20)]
        r, g = _generar(pts)
        p = _piquetes(g)
        self.assertEqual(len(p), 400)
        viaje = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(p, p[1:]))
        self.assertLess(viaje, 400 * 4 * 1.1)  # casi un paso por punto: no cruza la pieza de lado a lado
        self.assertLess(r["plan"]["tiempo_estimado_min"], 6)


if __name__ == "__main__":
    unittest.main()
