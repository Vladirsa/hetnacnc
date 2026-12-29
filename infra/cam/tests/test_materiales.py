"""Pruebas de los materiales propios de la biblioteca (fase 2C).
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

TABLA = {"3": {"avance": 900, "penetracion": 300, "profundidad_pasada": 1.0, "rpm": 12000},
         "6": {"avance": 1234, "penetracion": 411, "profundidad_pasada": 2.5, "rpm": 14500},
         "10": {"avance": 2000, "penetracion": 500, "profundidad_pasada": 4.0, "rpm": 12000}}


def _correr(config_material, diametro=6, **op):
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    d.modelspace().add_lwpolyline([(0, 0), (60, 0), (60, 40), (0, 40)], close=True)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"espesor": 10, "maquina": {"tipo": "router", "post": "mach3"},
           "operaciones": [{"tipo": "corte", "diametro": diametro, "profundidad": 10, "pestanas": 0, "con_pestanas": False, **op}],
           **config_material}
    r = cam2d.generar(dxf, nc, cfg)
    txt = ""
    if os.path.exists(nc):
        with open(nc) as f:
            txt = f.read()
    return r, txt


def _propio(tabla=None, nombre="Cedro rojo"):
    return {"material": "propio", "material_propio": {"nombre": nombre, "notas": "", "por_diametro": tabla or TABLA}}


class MaterialPropio(unittest.TestCase):
    def test_usa_la_tabla_del_cliente(self):
        r, txt = _correr(_propio())
        self.assertTrue(r["ok"], r)
        self.assertIn("F1234", txt)       # avance de su tabla de 6 mm
        self.assertIn("S14500", txt)      # rpm de su tabla
        self.assertIn("Cedro rojo", txt)
        self.assertEqual(r["plan"]["operaciones"][0]["tipo"], "corte")

    def test_diametro_sin_fila_usa_el_menor_mas_cercano(self):
        r, txt = _correr(_propio(), diametro=8)
        self.assertTrue(r["ok"], r)
        self.assertIn("F1234", txt)       # 8 mm cae en la fila de 6

    def test_fresa_mas_delgada_que_la_tabla_va_mas_despacio_y_menos_hondo(self):
        """Una de 1 mm no puede ir con el avance ni la pasada de la de 3 mm: se rompe."""
        for config, avance, pasada in (({"material": "mdf"}, 600, 0.67), ({"material": "pino"}, 667, 1.0), (_propio(), 300, 0.33)):
            r, txt = _correr(config, diametro=1)
            self.assertTrue(r["ok"], r)
            self.assertIn(f"F{avance}", txt)
            cortes = sorted({float(z) for z in re.findall(r"^G1 .*?Z(-[\d.]+)", txt, re.M)}, reverse=True)
            saltos = [a - b for a, b in zip([0.0] + cortes, cortes)]
            self.assertLessEqual(max(saltos), pasada + 0.011, (config, cortes[:4]))
            self.assertEqual(len([a for a in r["plan"]["advertencias"] if a.startswith("Fresa de 1 mm:")]), 1, r["plan"]["advertencias"])
        r, _ = _correr({"material": "mdf"}, diametro=3)
        self.assertFalse([a for a in r["plan"]["advertencias"] if a.startswith("Fresa de")])

    def test_fresa_delgada_con_datos_propios_no_se_toca(self):
        r, txt = _correr({"material": "mdf"}, diametro=1, avance=900, penetracion=300, pasada=0.5)
        self.assertTrue(r["ok"], r)
        self.assertIn("F900", txt)
        self.assertFalse([a for a in r["plan"]["advertencias"] if a.startswith("Fresa de")])

    def test_lo_que_pone_la_herramienta_manda_sobre_el_material(self):
        r, txt = _correr(_propio(), avance=777)
        self.assertIn("F777", txt)
        self.assertNotIn("F1234", txt)

    def test_los_materiales_de_fabrica_siguen_igual(self):
        r, txt = _correr({"material": "mdf"})
        self.assertTrue(r["ok"], r)
        self.assertIn("F2400", txt)

    def test_rechaza_tablas_que_no_sirven(self):
        malas = [
            None,
            {},
            {"nombre": "x", "por_diametro": {}},
            {"nombre": "x", "por_diametro": {"6": {"avance": 100000, "penetracion": 300, "profundidad_pasada": 1, "rpm": 12000}}},
            {"nombre": "x", "por_diametro": {"6": {"avance": 1000, "penetracion": 300, "profundidad_pasada": 1}}},
            {"nombre": "x", "por_diametro": {"hola": {"avance": 1000, "penetracion": 300, "profundidad_pasada": 1, "rpm": 12000}}},
            {"nombre": "x", "por_diametro": {"6": {"avance": "mucho", "penetracion": 300, "profundidad_pasada": 1, "rpm": 12000}}},
            {"nombre": "x", "por_diametro": {"6": {"avance": float("nan"), "penetracion": 300, "profundidad_pasada": 1, "rpm": 12000}}},
            {"nombre": "x", "por_diametro": {str(i + 1): TABLA["3"] for i in range(21)}},
        ]
        for m in malas:
            r, _ = _correr({"material": "propio", "material_propio": m})
            self.assertFalse(r["ok"], m)
            self.assertEqual(r["categoria"] if "categoria" in r else r.get("error", {}).get("categoria", "entrada_invalida"), "entrada_invalida")

    def test_propio_sin_tabla_no_cae_en_otro_material(self):
        r, _ = _correr({"material": "propio"})
        self.assertFalse(r["ok"])

    def test_nombre_con_parentesis_no_rompe_el_comentario(self):
        r, txt = _correr(_propio(nombre="Roble (viejo)"))
        self.assertTrue(r["ok"], r)
        primera = txt.splitlines()[0]
        self.assertEqual(primera.count("("), 1)
        self.assertEqual(primera.count(")"), 1)


if __name__ == "__main__":
    unittest.main()
