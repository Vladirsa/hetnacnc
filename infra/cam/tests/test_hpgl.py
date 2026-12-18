"""Salida HPGL (plotters y cortadores de vinil)."""
import re
import sys
import os
import unittest

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))
import cam2d
from test_posts import _correr


def _num(txt):
    return [int(v) for v in re.findall(r"-?\d+", " ".join(l for l in txt.splitlines() if l.startswith(("PU", "PD"))))]


class Hpgl(unittest.TestCase):
    def test_estructura(self):
        r, txt = _correr("hpgl")
        self.assertTrue(r["ok"], r)
        l = txt.splitlines()
        self.assertEqual(l[:2], ["IN;", "SP1;"])
        self.assertEqual(l[-1], "SP0;")
        self.assertTrue(all(x.endswith(";") for x in l))
        self.assertIn("\r\n", txt)
        self.assertFalse(re.search(r"[GMFS]\d", txt.replace("SP", "").replace("VS", "")))

    def test_medidas_en_pasos_de_0_025_mm(self):
        _, txt = _correr("hpgl")
        v = _num(txt)
        # el rectángulo de 100 x 50 mm con fresa de 6: contorno por fuera (±3 mm)
        self.assertEqual(max(v), 103 * 40)
        self.assertEqual(min(v), -3 * 40)

    def test_una_segunda_pasada_no_se_dibuja_dos_veces(self):
        _, txt = _correr("hpgl")
        pd = [x for x in txt.splitlines() if x.startswith("PD")]
        self.assertEqual(len(pd), len(set(pd)))

    def test_velocidad_en_cm_por_segundo(self):
        _, txt = _correr("hpgl")
        vs = [x for x in txt.splitlines() if x.startswith("VS")]
        self.assertTrue(vs)
        self.assertEqual(vs[-1], "VS4;")  # 2400 mm/min = 4 cm/s

    def test_laser_dibuja_solo_con_el_laser_encendido(self):
        r, txt = _correr("hpgl", tipo="laser", ops=[{"tipo": "laser_corte"}])
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["plan"]["post"], "hpgl")
        self.assertIn("PD4000,0,4000,2000,0,2000,0,0;", txt)
        self.assertFalse(re.search(r"M[345]|S\d", txt.replace("SP", "").replace("VS", "")))

    def test_el_plasma_no_usa_hpgl(self):
        r, _ = _correr("hpgl", tipo="plasma")
        self.assertEqual(r["plan"]["post"], "mach3")

    def test_traductor_puntos(self):
        sal = cam2d._a_hpgl(["G0 X0 Y0", "M4 S500", "G1 X10 Y0 F600", "G1 X10 Y10 F600", "M5", "G0 X0 Y0"])
        self.assertIn("PD400,0,400,400", sal)
        self.assertEqual(sal[-2:], ["PU", "SP0"])
        # al subir la pluma no queda ningún PD con la pluma "abajo" después del rápido
        self.assertEqual(sal[sal.index("PD400,0,400,400") + 1], "PU0,0")


if __name__ == "__main__":
    unittest.main()
