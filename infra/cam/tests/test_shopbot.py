"""Salida ShopBot (OpenSBP, .sbp)."""
import re
import sys
import os
import unittest

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))
import cam2d
from test_posts import _correr


class ShopBot(unittest.TestCase):
    def test_no_queda_ningun_codigo_g_ni_m_de_gcode(self):
        r, txt = _correr("shopbot")
        self.assertTrue(r["ok"], r)
        for l in txt.splitlines():
            if l.startswith("'"):
                continue
            self.assertFalse(re.match(r"^[GM]\d+(\s|$)", l), l)
            self.assertNotIn("F", l.replace("PAUSE", "").replace("END", ""))

    def test_estructura_basica(self):
        _, txt = _correr("shopbot")
        l = txt.splitlines()
        self.assertIn("SA", l)
        self.assertIn("TR,16000", l)
        self.assertIn("C6", l)
        self.assertIn("C7", l)
        self.assertEqual(l[-1], "END")
        self.assertTrue(any(x.startswith("J2,") for x in l))
        self.assertTrue(any(x.startswith("MZ,") for x in l))
        self.assertTrue(any(x.startswith("M2,") for x in l))
        self.assertTrue(l[0].startswith("'"))
        self.assertIn("\r\n", txt)

    def test_velocidades_por_segundo(self):
        _, txt = _correr("shopbot")
        ms = [x for x in txt.splitlines() if x.startswith("MS,")]
        self.assertTrue(ms)
        xy, z = (float(v) for v in ms[-1].split(",")[1:3])
        self.assertAlmostEqual(xy, 2400 / 60, places=2)
        self.assertAlmostEqual(z, 800 / 60, places=2)

    def test_las_medidas_coinciden_con_mach3(self):
        _, g = _correr("mach3")
        _, s = _correr("shopbot")
        xg = max(float(v) for v in re.findall(r"X(-?\d+\.\d+)", g))
        xs = max(float(m.group(1)) for m in re.finditer(r"^M2,(-?\d+\.\d+),", s, re.M))
        self.assertAlmostEqual(xg, xs, places=2)

    def test_pulgadas(self):
        _, mm = _correr("shopbot")
        _, pul = _correr("shopbot_pulg")
        self.assertIn("PULGADAS", pul)
        xmm = max(float(m.group(1)) for m in re.finditer(r"^M2,(-?\d+\.\d+),", mm, re.M))
        xpul = max(float(m.group(1)) for m in re.finditer(r"^M2,(-?\d+\.\d+),", pul, re.M))
        self.assertAlmostEqual(xpul, xmm / 25.4, delta=0.01)
        msm = float(re.findall(r"^MS,([\d.]+),", mm, re.M)[-1])
        msp = float(re.findall(r"^MS,([\d.]+),", pul, re.M)[-1])
        self.assertAlmostEqual(msp, msm / 25.4, delta=0.01)

    def test_el_plasma_y_el_laser_no_usan_shopbot(self):
        r, txt = _correr("shopbot", tipo="plasma")
        self.assertEqual(r["plan"]["post"], "mach3")
        r, txt = _correr("shopbot", tipo="laser", ops=[{"tipo": "corte"}])
        self.assertIn(r["plan"]["post"], ("laser_grbl",))

    def test_traductor_separa_xyz_si_no_conoce_la_posicion(self):
        sal = cam2d._a_sbp(["G1 X1.000 Z-1.000 F600"], False)
        self.assertEqual(sal, ["MS,10.000,10.000", "MX,1.0000", "MZ,-1.0000"])
        sal = cam2d._a_sbp(["G1 X1.000 Y2.000 Z-1.000 F600"], False)
        self.assertEqual(sal, ["MS,10.000,10.000", "M3,1.0000,2.0000,-1.0000"])
        sal = cam2d._a_sbp(["G0 X0 Y0", "G0 Z5", "G1 X1 Y1 Z-1 F600"], False)
        self.assertIn("M3,1.0000,1.0000,-1.0000", sal)

    def test_pausa_y_refrigerante(self):
        sal = cam2d._a_sbp(["G4 P1.50", "M0", "M8", "M9"], False)
        self.assertEqual(sal[0], "PAUSE,1.50")
        self.assertEqual(sal[1], "PAUSE")
        self.assertTrue(sal[2].startswith("'") and sal[3].startswith("'"))


if __name__ == "__main__":
    unittest.main()
