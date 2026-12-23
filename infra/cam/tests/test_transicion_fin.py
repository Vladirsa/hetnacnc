"""Z de transición (altura entre figuras) y qué hace la máquina al terminar el programa.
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


def _generar(maquina, ops=None, cero_z=None):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    m = d.modelspace()
    for x in (10, 110, 210):  # tres piezas separadas: hay dos traslados entre figuras
        m.add_lwpolyline([(x, 10), (x + 60, 10), (x + 60, 70), (x, 70)], close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "mdf", "espesor": 12, "maquina": {"tipo": "router", "post": "mach3", **maquina},
           "operaciones": ops or [{"tipo": "corte", "diametro": 6}]}
    if cero_z:
        cfg["cero_z"] = cero_z
    r = cam2d.generar(dxf, nc, cfg)
    return r, open(nc).read() if os.path.exists(nc) else ""


def _codigo(g):
    return [re.sub(r"\(.*?\)", "", l).strip() for l in g.splitlines() if re.sub(r"\(.*?\)", "", l).strip()]


def _rapidos_xy_con_z(g):
    """(z vigente) de cada traslado rápido en XY."""
    z, sal = None, []
    for l in _codigo(g):
        nz = re.search(r"Z(-?[\d.]+)", l)
        if nz:
            z = float(nz.group(1))
        if l.startswith("G0") and "X" in l:
            sal.append(z)
    return sal


class Transicion(unittest.TestCase):
    def test_sin_dato_todo_va_a_la_altura_de_seguridad(self):
        r, g = _generar({"seguridad": 20})
        self.assertTrue(r["ok"], r)
        self.assertEqual(set(_rapidos_xy_con_z(g)), {20.0})

    def test_entre_figuras_usa_la_transicion_y_arranca_y_termina_en_seguridad(self):
        r, g = _generar({"seguridad": 20, "transicion": 4})
        self.assertTrue(r["ok"], r)
        zs = _rapidos_xy_con_z(g)
        self.assertEqual(zs[0], 20.0)        # primer traslado: viene de la altura de seguridad
        self.assertEqual(zs[-1], 20.0)       # regreso al origen: ya subió a seguridad
        self.assertTrue(all(z == 4.0 for z in zs[1:-1]) and len(zs) >= 4, zs)
        self.assertNotIn(True, [z is not None and z < 4 for z in zs])  # nunca se traslada por debajo de la transición

    def test_ahorra_tiempo_y_no_cambia_el_corte(self):
        r1, _ = _generar({"seguridad": 30})
        r2, _ = _generar({"seguridad": 30, "transicion": 3})
        self.assertLess(r2["plan"]["tiempo_estimado_min"], r1["plan"]["tiempo_estimado_min"])
        self.assertEqual(r2["plan"]["largo_corte_mm"], r1["plan"]["largo_corte_mm"])

    def test_cambio_de_herramienta_sube_a_seguridad(self):
        ops = [{"tipo": "cajeado", "diametro": 3, "profundidad": 3}, {"tipo": "corte", "diametro": 6}]
        r, g = _generar({"seguridad": 25, "transicion": 3}, ops)
        self.assertTrue(r["ok"], r)
        lineas = _codigo(g)
        i = lineas.index("M0")
        previas = [l for l in lineas[:i] if "Z" in l]
        self.assertEqual(previas[-1], "G0 Z25.000")

    def test_transicion_mayor_que_seguridad_se_rechaza(self):
        r, _ = _generar({"seguridad": 5, "transicion": 8})
        self.assertFalse(r["ok"])
        self.assertIn("transición", r["mensaje"])

    def test_con_cero_en_la_cama_las_dos_alturas_suben_el_espesor(self):
        r, g = _generar({"seguridad": 20, "transicion": 4}, cero_z="cama")
        self.assertTrue(r["ok"], r)
        zs = _rapidos_xy_con_z(g)
        self.assertEqual(zs[0], 32.0)
        self.assertIn(16.0, zs)


class FinDePrograma(unittest.TestCase):
    def _final(self, maquina):
        r, g = _generar(maquina)
        self.assertTrue(r["ok"], r)
        lineas = _codigo(g)
        self.assertEqual(lineas[-1], "M30")
        return lineas

    def test_de_fabrica_vuelve_al_origen(self):
        self.assertEqual(self._final({})[-2], "G0 X0 Y0")

    def test_quedarse_no_se_mueve_en_xy_y_deja_la_fresa_arriba(self):
        l = self._final({"al_terminar": "quedarse", "seguridad": 15})
        self.assertEqual(l[-3:], ["G0 Z15.000", "M5", "M30"])

    def test_estacion_va_al_punto_despues_de_subir(self):
        l = self._final({"al_terminar": "estacion", "estacion_x": 0, "estacion_y": 1200, "seguridad": 15})
        self.assertEqual(l[-4:], ["G0 Z15.000", "M5", "G0 X0.000 Y1200.000", "M30"])

    def test_opcion_desconocida_se_rechaza(self):
        r, _ = _generar({"al_terminar": "volar"})
        self.assertFalse(r["ok"])


if __name__ == "__main__":
    unittest.main()
