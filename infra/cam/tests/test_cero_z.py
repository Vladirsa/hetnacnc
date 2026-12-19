"""Pruebas del cero Z en la cama de la máquina (router).
Se ejecutan desde la carpeta infra/cam con:  python3 -m unittest discover tests
"""
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))

import cam2d  # noqa: E402
from test_orden import _correr, _cuadro  # noqa: E402


def _zs(txt):
    return [float(m) for l in txt.splitlines() if not l.startswith("(") for m in re.findall(r"Z(-?\d+(?:\.\d+)?)", l)]


class CeroZ(unittest.TestCase):
    def test_con_cero_z_en_cama_cada_z_sube_el_espesor(self):
        _, arriba = _correr(lambda m: _cuadro(m, 0, 0, 40))
        r, cama = _correr(lambda m: _cuadro(m, 0, 0, 40), cero_z="cama")
        self.assertTrue(r["ok"])
        za, zc = _zs(arriba), _zs(cama)
        self.assertEqual(len(za), len(zc))
        for a, c in zip(za, zc):
            self.assertAlmostEqual(c, a + 3, places=3)  # espesor de la prueba: 3 mm
        # el fondo de un corte pasante queda en la cama (Z0)
        self.assertAlmostEqual(min(zc), 0.0, places=3)

    def test_sin_cero_z_el_programa_no_cambia(self):
        _, a = _correr(lambda m: _cuadro(m, 0, 0, 40))
        _, b = _correr(lambda m: _cuadro(m, 0, 0, 40), cero_z="superficie")
        self.assertEqual(a, b)

    def test_los_comentarios_no_se_tocan_y_se_avisa_en_el_encabezado(self):
        _, cama = _correr(lambda m: _cuadro(m, 0, 0, 40), cero_z="cama")
        self.assertIn("Cero Z en la CAMA", cama)

    def test_laser_ignora_el_cero_z_en_cama_y_avisa(self):
        r, txt = _correr(lambda m: _cuadro(m, 0, 0, 40), tipo="laser", cero_z="cama")
        self.assertTrue(r["ok"])
        self.assertTrue(any("cero Z en la cama" in a for a in r["plan"]["advertencias"]))
        self.assertNotIn("Cero Z en la CAMA", txt)

    def test_la_vista_previa_sigue_con_z0_arriba(self):
        d = "/tmp"
        import tempfile, ezdxf
        doc = ezdxf.new("R2010"); doc.header["$INSUNITS"] = 4; _cuadro(doc.modelspace(), 0, 0, 40)
        tmp = tempfile.mkdtemp(); dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
        doc.saveas(dxf)
        cfg = {"espesor": 3, "material": "mdf", "cero_z": "cama", "maquina": {"tipo": "router", "post": "grbl"}, "operaciones": [{"tipo": "fuera", "diametro": 3, "profundidad": 3}]}
        cam2d.generar(dxf, nc, cfg)
        self.assertTrue(os.path.exists(nc + ".sim"))
        self.assertLess(min(_zs(open(nc + ".sim").read())), 0)  # cortes con Z negativo: Z0 arriba

    def test_origen_distinto_a_la_esquina_no_avisa_de_negativos(self):
        f = lambda m: m.add_lwpolyline([(-20, -20), (20, -20), (20, 20), (-20, 20)], close=True)
        r1, _ = _correr(f)
        r2, _ = _correr(f, origen_xy="cc")
        self.assertTrue(any("negativas" in a for a in r1["plan"]["advertencias"]))
        self.assertFalse(any("negativas" in a for a in r2["plan"]["advertencias"]))


if __name__ == "__main__":
    unittest.main()
