"""Pruebas de las pestañas (puentes) del corte de contorno.
Se ejecutan desde la carpeta infra/cam con:  python3 -m unittest discover tests
"""
import os
import re
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))

import ezdxf  # noqa: E402
import cam2d  # noqa: E402


def _generar(extra):
    """Corta un cuadrado de 100 mm en MDF de 18 mm y devuelve (resultado, g-code)."""
    d = ezdxf.new("R2010")
    d.modelspace().add_lwpolyline([(0, 0), (100, 0), (100, 100), (0, 100)], close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 18, "maquina": {"tipo": "router", "post": "mach3"},
           "operaciones": [{"tipo": "corte", "diametro": 6, "profundidad": 18, **extra}]}
    r = cam2d.generar(dxf, nc, cfg)
    g = open(nc).read() if os.path.exists(nc) else ""
    return r, g


def _alturas(g):
    return sorted({float(z) for z in re.findall(r"Z(-?[\d.]+)", g)})


class PruebasPestanas(unittest.TestCase):
    def test_largo_configurable(self):
        anillo = [(0, 0), (100, 0), (100, 100), (0, 100), (0, 0)]
        corto = cam2d._pestanas(anillo, 4, 6.0, 6.0)
        largo = cam2d._pestanas(anillo, 4, 15.0, 6.0)
        self.assertEqual(len(corto), 4)
        self.assertAlmostEqual(corto[0][1] - corto[0][0], 12.0)  # 6 de material + 6 de fresa
        self.assertAlmostEqual(largo[0][1] - largo[0][0], 21.0)

    def test_alto_de_pestana_en_el_gcode(self):
        _, base = _generar({"pestanas": 4, "con_pestanas": True})
        _, alto = _generar({"pestanas": 4, "con_pestanas": True, "alto_pestana": 3})
        self.assertIn(-16.5, _alturas(base))   # 18 - 1.5
        self.assertIn(-15.0, _alturas(alto))   # 18 - 3
        self.assertNotIn(-16.5, _alturas(alto))

    def test_mas_pestanas_mas_movimientos(self):
        _, cuatro = _generar({"pestanas": 4, "con_pestanas": True})
        _, seis = _generar({"pestanas": 6, "con_pestanas": True})
        self.assertGreater(len(seis.splitlines()), len(cuatro.splitlines()))

    def test_sin_pestanas_no_sube(self):
        _, g = _generar({"pestanas": 0, "con_pestanas": False})
        self.assertNotIn(-16.5, _alturas(g))

    def test_largo_invalido_da_error_claro(self):
        r, _ = _generar({"pestanas": 4, "con_pestanas": True, "largo_pestana": 0})
        self.assertFalse(r["ok"])
        self.assertEqual(r["categoria"], "entrada_invalida")


if __name__ == "__main__":
    unittest.main()
