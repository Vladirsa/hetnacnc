"""Barrenos de registro (doble cara): viven en la capa REGISTRO, sólo los trabaja su operación
y pueden entrar en la cama. Desde infra/cam:  python3 -m unittest discover tests
"""
import os
import re
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))

import ezdxf  # noqa: E402
import cam2d  # noqa: E402


def _generar(ops):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    d.layers.add("REGISTRO")
    m = d.modelspace()
    m.add_lwpolyline([(0, 0), (200, 0), (200, 120), (0, 120)], close=True)
    m.add_circle((100, -15), 3, dxfattribs={"layer": "REGISTRO"})
    m.add_circle((100, 145), 3, dxfattribs={"layer": "REGISTRO"})
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 18, "maquina": {"tipo": "router", "post": "mach3"}, "operaciones": ops}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _puntos_bajo(g, z):
    x = y = 0.0
    sal = set()
    for l in g.splitlines():
        l = re.sub(r"\(.*?\)", "", l)
        nx, ny, nz = (re.search(rf"{e}(-?[\d.]+)", l) for e in "XYZ")
        x = float(nx.group(1)) if nx else x
        y = float(ny.group(1)) if ny else y
        if nz and float(nz.group(1)) <= z:
            sal.add((round(x, 2), round(y, 2)))
    return sal


class Registro(unittest.TestCase):
    def test_todas_las_capas_no_toca_los_barrenos_de_registro(self):
        r, g = _generar([{"tipo": "corte", "diametro": 6, "profundidad": 18}])
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 1)  # sólo el rectángulo
        ys = [float(m) for m in re.findall(r"Y(-?[\d.]+)", g)]
        self.assertGreater(min(ys), -8)   # nada baja hasta Y=-15
        self.assertLess(max(ys), 128)     # ni sube hasta Y=145

    def test_su_operacion_los_barrena_y_entra_en_la_cama(self):
        r, g = _generar([{"tipo": "barrenado", "capa": "REGISTRO", "diametro": 6, "profundidad": 28, "registro": True}])
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 2)
        self.assertEqual(_puntos_bajo(g, -27.99), {(100.0, -15.0), (100.0, 145.0)})

    def test_sin_la_marca_de_registro_no_pasa_del_espesor(self):
        r, g = _generar([{"tipo": "barrenado", "capa": "REGISTRO", "diametro": 6, "profundidad": 28}])
        self.assertEqual(_puntos_bajo(g, -20.01), set())


if __name__ == "__main__":
    unittest.main()
