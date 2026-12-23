"""Piel de cebolla: a las piezas chicas se les deja una lámina y se sueltan en la pasada final.
Desde infra/cam:  python3 -m unittest discover tests
"""
import os
import re
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))

import ezdxf  # noqa: E402
import cam2d  # noqa: E402


def _generar(op=None, rects=None):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    m = d.modelspace()
    # chica: 100 × 80 = 0.008 m²   ·   grande: 600 × 400 = 0.24 m²
    for x, y, w, h in rects or [(10, 10, 100, 80), (150, 10, 600, 400)]:
        m.add_lwpolyline([(x, y), (x + w, y), (x + w, y + h), (x, y + h)], close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 18, "maquina": {"tipo": "router", "post": "mach3"},
           "operaciones": [{"tipo": "corte", "diametro": 6, "profundidad": 18, "pestanas": 4, "con_pestanas": True, **(op or {})}]}
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _cortes(g):
    """Lista de (x, y, z) de cada movimiento de corte, en orden."""
    x = y = 0.0
    z = 5.0
    sal = []
    for l in g.splitlines():
        l = re.sub(r"\(.*?\)", "", l)
        nx, ny, nz = (re.search(rf"{e}(-?[\d.]+)", l) for e in "XYZ")
        x = float(nx.group(1)) if nx else x
        y = float(ny.group(1)) if ny else y
        z = float(nz.group(1)) if nz else z
        if l.startswith("G1") and (nx or ny):
            sal.append((x, y, z))
    return sal


CHICA = lambda p: p[0] < 125  # noqa: E731  (la pieza chica vive en X 10–110, más la fresa)


class PielDeCebolla(unittest.TestCase):
    def test_apagada_no_cambia_nada(self):
        r0, g0 = _generar()
        r1, g1 = _generar({"piel": 0})
        self.assertEqual(g0, g1)
        self.assertFalse(any("piel de cebolla" in a for a in r0["plan"]["advertencias"]))

    def test_la_pieza_chica_se_queda_a_04_del_fondo_hasta_el_final(self):
        r, g = _generar({"piel": 0.4})
        self.assertTrue(r["ok"], r)
        c = _cortes(g)
        chica = [i for i, p in enumerate(c) if CHICA(p)]
        grande = [i for i, p in enumerate(c) if not CHICA(p)]
        fondo_chica = [i for i in chica if c[i][2] <= -17.99]
        self.assertTrue(fondo_chica, "la pieza chica nunca se cortó completa")
        # antes de terminar la pieza grande, la chica no baja de -17.6 (queda la piel de 0.4)
        antes = [c[i][2] for i in chica if i < max(grande)]
        self.assertTrue(antes)
        self.assertAlmostEqual(min(antes), -17.6, places=3)
        # la pasada que la suelta va después de todo lo demás
        self.assertGreater(min(fondo_chica), max(grande))
        self.assertTrue(any("piel de cebolla de 0.4 mm" in a for a in r["plan"]["advertencias"]))

    def test_la_pieza_chica_va_sin_pestanas_y_la_grande_las_conserva(self):
        _, g = _generar({"piel": 0.4})
        c = _cortes(g)
        # pestañas = la fresa sube a media vuelta dentro de las últimas pasadas (z entre el fondo y la pestaña)
        ultima_chica = [p[2] for p in c if CHICA(p) and p[2] <= -17.99]
        self.assertTrue(all(abs(z + 18) < 1e-6 for z in ultima_chica))
        z_grande = {round(p[2], 3) for p in c if not CHICA(p)}
        self.assertIn(-16.5, z_grande)  # altura de la pestaña de fábrica (1.5 mm) en la pieza grande
        self.assertIn(-18.0, z_grande)

    def test_el_umbral_de_area_decide(self):
        _, g = _generar({"piel": 0.4, "piel_area_m2": 0.3})  # ahora las dos son «chicas»
        c = _cortes(g)
        z_grande = {round(p[2], 3) for p in c if not CHICA(p)}
        self.assertNotIn(-16.5, z_grande)  # sin pestañas
        self.assertIn(-17.6, z_grande)
        _, g2 = _generar({"piel": 0.4, "piel_area_m2": 0.005})  # ninguna es chica
        self.assertEqual(g2, _generar()[1])

    def test_perfilado_por_dentro_no_lleva_piel(self):
        d = {"tipo": "dentro", "pestanas": 0, "con_pestanas": False}
        self.assertEqual(_generar({**d, "piel": 0.4})[1], _generar(d)[1])

    def test_valores_fuera_de_rango_se_rechazan(self):
        self.assertFalse(_generar({"piel": 5})[0]["ok"])
        self.assertFalse(_generar({"piel": -1})[0]["ok"])
        self.assertFalse(_generar({"piel": 0.4, "piel_area_m2": 99})[0]["ok"])

    def test_con_acabado_tambien_respeta_la_piel(self):
        r, g = _generar({"piel": 0.4, "sobrematerial": 0.5})
        self.assertTrue(r["ok"], r)
        c = _cortes(g)
        grande = [i for i, p in enumerate(c) if not CHICA(p)]
        antes = [c[i][2] for i, p in enumerate(c) if CHICA(p) and i < max(grande)]
        self.assertAlmostEqual(min(antes), -17.6, places=3)
        self.assertTrue(any(CHICA(p) and p[2] <= -17.99 for p in c[max(grande):]))


if __name__ == "__main__":
    unittest.main()
