"""Foto en V: cada cinta de ancho variable se talla por su centro, más hondo donde es más ancha.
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


def cinta(y, anchos, x0=10.0, paso=5.0, giro=0.0):
    """Cinta horizontal centrada en y: `anchos` = ancho en cada estación. giro en grados alrededor del origen."""
    arriba = [(x0 + i * paso, y + w / 2) for i, w in enumerate(anchos)]
    abajo = [(x0 + i * paso, y - w / 2) for i, w in enumerate(anchos)][::-1]
    a = math.radians(giro)
    return [(x * math.cos(a) - yy * math.sin(a), x * math.sin(a) + yy * math.cos(a)) for x, yy in arriba + abajo]


def _generar(cintas, op=None, extra=None):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    m = d.modelspace()
    for c in cintas:
        m.add_lwpolyline(c, close=True)
    if extra:
        m.add_lwpolyline(extra, close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 12, "maquina": {"tipo": "router", "post": "mach3"},
           "operaciones": [{"tipo": "foto_v", "diametro": 12, "angulo": 90, "profundidad": 6, **(op or {})}]}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _cortes(g):
    x = y = 0.0
    z = 5.0
    sal = []
    for l in g.splitlines():
        l = re.sub(r"\(.*?\)", "", l)
        nx, ny, nz = (re.search(rf"{e}(-?[\d.]+)", l) for e in "XYZ")
        x = float(nx.group(1)) if nx else x
        y = float(ny.group(1)) if ny else y
        z = float(nz.group(1)) if nz else z
        if l.startswith("G1"):
            sal.append((x, y, z))
    return sal


class FotoEnV(unittest.TestCase):
    ANCHOS = [0.1, 1.0, 2.0, 3.0, 1.5, 0.1]

    def test_sigue_el_centro_y_baja_la_mitad_del_ancho_con_v_de_90(self):
        r, g = _generar([cinta(20, self.ANCHOS)])
        self.assertTrue(r["ok"], r)
        c = [p for p in _cortes(g) if abs(p[1] - 20) < 1e-3]
        por_x = {round(p[0], 2): p[2] for p in c}
        for i, w in enumerate(self.ANCHOS):
            self.assertAlmostEqual(por_x[10 + i * 5], -w / 2, places=3)
        self.assertTrue(all(abs(p[1] - 20) < 1e-3 for p in _cortes(g)))  # nunca se sale del centro
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 1)

    def test_v_de_60_baja_mas_para_el_mismo_ancho(self):
        _, g = _generar([cinta(20, self.ANCHOS)], {"angulo": 60})
        self.assertAlmostEqual(min(p[2] for p in _cortes(g)), -1.5 / math.tan(math.radians(30)), places=2)

    def test_girada_90_grados_da_lo_mismo(self):
        _, g = _generar([cinta(20, self.ANCHOS, giro=90)])
        c = _cortes(g)
        self.assertTrue(all(abs(p[0] + 20) < 1e-3 for p in c))  # el centro quedó en X = -20
        self.assertAlmostEqual(min(p[2] for p in c), -1.5, places=3)
        self.assertAlmostEqual(max(p[1] for p in c) - min(p[1] for p in c), 25, places=2)

    def test_girada_a_un_angulo_cualquiera_tambien(self):
        r, g = _generar([cinta(20, self.ANCHOS, giro=33)])
        self.assertTrue(r["ok"], r)
        self.assertAlmostEqual(min(p[2] for p in _cortes(g)), -1.5, places=2)

    def test_tope_de_profundidad_avisa(self):
        r, g = _generar([cinta(20, [0.1, 8, 8, 0.1], paso=10)], {"profundidad": 2})
        self.assertAlmostEqual(min(p[2] for p in _cortes(g)), -2.0, places=3)
        self.assertTrue(any("más angostos" in a for a in r["plan"]["advertencias"]))

    def test_lo_que_no_es_cinta_se_omite(self):
        r, g = _generar([cinta(20, self.ANCHOS)], extra=[(100, 0), (140, 0), (140, 40), (120, 55), (100, 40)])
        self.assertTrue(r["ok"], r)
        self.assertTrue(any("no son líneas de foto" in a for a in r["plan"]["advertencias"]))
        self.assertTrue(all(p[0] < 60 for p in _cortes(g)))

    def test_zigzag_un_renglon_va_y_el_siguiente_regresa(self):
        filas = [cinta(10 + 3 * k, [0.2, 1, 1, 1, 0.2], x0=10, paso=20) for k in range(6)]
        r, g = _generar(filas)
        c = _cortes(g)
        viaje = 0.0
        pasadas = {}
        for p in c:
            pasadas.setdefault(round(p[1], 2), []).append(p[0])
        ys = sorted(pasadas)
        self.assertEqual(len(ys), 6)
        sentidos = [pasadas[y][-1] > pasadas[y][0] for y in ys]
        self.assertEqual(sentidos, [True, False, True, False, True, False])
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 6)

    def test_dos_cintas_en_el_mismo_renglon(self):
        a = cinta(20, [0.2, 1, 0.2], x0=10, paso=10)
        b = cinta(20, [0.2, 2, 0.2], x0=60, paso=10)
        r, g = _generar([b, a])
        xs = [p[0] for p in _cortes(g) if p[2] < -0.05]
        self.assertEqual(xs, sorted(xs))  # de izquierda a derecha, sin saltar de regreso
        self.assertEqual(r["plan"]["operaciones"][0]["figuras"], 2)


if __name__ == "__main__":
    unittest.main()


class EstacionesEnElBorde(unittest.TestCase):
    def test_estaciones_que_caen_justo_en_media_centesima_no_se_separan(self):
        # caso real: coordenadas con 3 decimales cuyo centro deja las estaciones en ±x.xx5
        pts = [(150.0, 297.525), (151.0, 298.798), (420.0, 297.63), (420.5, 297.525),
               (420.5, 297.475), (420.0, 297.37), (151.0, 296.203), (150.0, 297.475)]
        eje = cam2d._eje_de_cinta(pts)
        self.assertIsNotNone(eje)
        self.assertEqual(len(eje), 4)
        self.assertAlmostEqual(max(w for _, _, w in eje), 2.595, places=2)
