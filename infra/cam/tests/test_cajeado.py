"""Pruebas del cajeado: pasar de un anillo al siguiente sin subir la fresa.
Se ejecutan desde la carpeta infra/cam con:  python3 -m unittest discover tests
"""
import os
import re
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))

import ezdxf  # noqa: E402
from shapely.geometry import LineString, Point, Polygon  # noqa: E402
import cam2d  # noqa: E402


def _generar(figuras, prof=4, extra=None, rampa=0):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    for pts in figuras:
        d.modelspace().add_lwpolyline(pts, close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 18, "maquina": {"tipo": "router", "post": "mach3"}, "rampa_entrada": rampa,
           "operaciones": [{"tipo": "cajeado", "diametro": 6, "profundidad": prof, **(extra or {})}]}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _recorrido(g):
    """Movimientos del programa: (modo, x, y, z antes, z después)."""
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


CUADRO = [(0, 0), (60, 0), (60, 40), (0, 40)]


class CajeadoSinSubir(unittest.TestCase):
    def test_un_cuadro_se_vacia_de_un_tiron(self):
        r, g = _generar([CUADRO])
        self.assertTrue(r["ok"], r)
        bajadas = [m for m in _recorrido(g) if m[0] == 1 and m[3] > 0 and m[6] < 0]
        self.assertEqual(len(bajadas), 1)  # una sola entrada para toda la profundidad

    def test_la_fresa_nunca_toca_la_pared_ni_al_enlazar(self):
        r, g = _generar([CUADRO])
        permitida = Polygon(CUADRO).buffer(-3 + 0.01)
        for modo, x0, y0, z0, x, y, z in _recorrido(g):
            if modo == 1 and z < 0 and z0 < 0:
                self.assertTrue(LineString([(x0, y0), (x, y)]).within(permitida), (x0, y0, x, y))

    def test_no_queda_material_sin_quitar(self):
        r, g = _generar([CUADRO])
        cortes = [LineString([(m[1], m[2]), (m[4], m[5])]) for m in _recorrido(g) if m[0] == 1 and m[6] < 0 and m[3] < 0 and (m[1], m[2]) != (m[4], m[5])]
        from shapely.ops import unary_union
        quitado = unary_union(cortes).buffer(3.0)
        falta = Polygon(CUADRO).buffer(-3).buffer(3).difference(quitado)
        self.assertLess(falta.area, 0.05)

    def test_ningun_rapido_con_la_fresa_dentro(self):
        for rampa in (0, -1):
            r, g = _generar([CUADRO], rampa=rampa)
            self.assertTrue(r["ok"], r)
            for modo, x0, y0, z0, x, y, z in _recorrido(g):
                if modo == 0:
                    self.assertFalse((x0, y0) != (x, y) and z0 < 0, "rápido en XY con la fresa abajo")
                    self.assertGreaterEqual(z, 0)

    def test_dos_cajas_separadas_si_suben_entre_una_y_otra(self):
        r, g = _generar([CUADRO, [(100, 0), (160, 0), (160, 40), (100, 40)]])
        bajadas = [m for m in _recorrido(g) if m[0] == 1 and m[3] > 0 and m[6] < 0]
        self.assertEqual(len(bajadas), 2)

    def test_una_caja_en_l_no_cruza_por_fuera(self):
        ele = [(0, 0), (80, 0), (80, 20), (20, 20), (20, 80), (0, 80)]
        r, g = _generar([ele])
        self.assertTrue(r["ok"], r)
        # 0.1 mm de holgura: el motor redondea la esquina de adentro con tramos rectos
        permitida = Polygon(ele).buffer(-3 + 0.1)
        for modo, x0, y0, z0, x, y, z in _recorrido(g):
            if modo == 1 and z < 0 and z0 < 0:
                self.assertTrue(LineString([(x0, y0), (x, y)]).within(permitida), (x0, y0, x, y))

    def test_varias_pasadas_de_profundidad_siguen_completas(self):
        r, g = _generar([CUADRO], prof=12)
        zs = sorted({m[6] for m in _recorrido(g) if m[0] == 1 and m[6] < 0})
        self.assertEqual(zs[0], -12.0)
        self.assertGreaterEqual(len(zs), 3)


if __name__ == "__main__":
    unittest.main()
