"""Pruebas del corte por plasma.
Se ejecutan desde la carpeta infra/cam con:  python3 -m unittest discover tests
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


def _circulo(msp, cx, cy, r):
    msp.add_circle((cx, cy), r)


def _generar(dibujo, op=None, maquina=None, espesor=3):
    """Corta el dibujo en plasma y devuelve (resultado, líneas del programa)."""
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4  # milímetros
    dibujo(d.modelspace())
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    cfg = {"material": "acero", "espesor": espesor,
           "maquina": {"tipo": "plasma", "post": "mach3", "seguridad": 20, **(maquina or {})},
           "operaciones": [{"tipo": "plasma_corte", **(op or {})}]}
    r = cam2d.generar(dxf, nc, cfg)
    g = []
    if os.path.exists(nc):
        with open(nc) as f:
            g = f.read().splitlines()
    return r, g


def _cortes(lineas):
    """Cada corte: punto de perforación (último G0 XY antes de M3) y los puntos que recorre hasta M5."""
    cortes, ultimo, actual = [], None, None
    for l in lineas:
        m = re.match(r"G[01] X(-?[\d.]+) Y(-?[\d.]+)", l)
        if l == "M3":
            actual = {"perfora": ultimo, "pts": []}
        elif l == "M5":
            if actual:
                cortes.append(actual)
            actual = None
        elif m:
            p = (float(m.group(1)), float(m.group(2)))
            if actual is not None:
                actual["pts"].append(p)
            else:
                ultimo = p
    return cortes


def _area(pts):
    return sum(pts[i][0] * pts[i + 1][1] - pts[i + 1][0] * pts[i][1] for i in range(len(pts) - 1)) / 2


def placa_con_agujero(msp):
    msp.add_lwpolyline([(0, 0), (100, 0), (100, 100), (0, 100)], close=True)
    _circulo(msp, 50, 50, 10)


class PruebasPlasma(unittest.TestCase):
    def test_primero_el_agujero_y_al_final_el_contorno(self):
        r, g = _generar(placa_con_agujero)
        self.assertTrue(r["ok"], r)
        cortes = _cortes(g)
        self.assertEqual(len(cortes), 2)
        xs0 = [p[0] for p in cortes[0]["pts"]]
        xs1 = [p[0] for p in cortes[1]["pts"]]
        self.assertLess(max(xs0) - min(xs0), 25)   # el primero es el agujero (20 mm)
        self.assertGreater(max(xs1) - min(xs1), 90)  # el último es el contorno

    def test_el_ancho_de_corte_se_compensa(self):
        _, g = _generar(placa_con_agujero, {"kerf": 2.0, "entrada": "ninguna", "salida": "ninguna"})
        agujero, contorno = _cortes(g)
        # el agujero se corta por dentro: radio 10 - 1 = 9
        xs = [p[0] for p in agujero["pts"]]
        self.assertAlmostEqual((max(xs) - min(xs)) / 2, 9.0, delta=0.05)
        # el contorno se corta por fuera: de -1 a 101
        xs = [p[0] for p in contorno["pts"]]
        self.assertAlmostEqual(min(xs), -1.0, delta=0.05)
        self.assertAlmostEqual(max(xs), 101.0, delta=0.05)

    def test_sentidos_de_corte(self):
        _, g = _generar(placa_con_agujero, {"entrada": "ninguna", "salida": "ninguna"})
        agujero, contorno = _cortes(g)
        self.assertLess(_area(contorno["pts"]), 0)  # exterior en sentido horario
        self.assertGreater(_area(agujero["pts"]), 0)  # agujero en antihorario

    def test_lado_bueno_izquierda_invierte(self):
        _, g = _generar(placa_con_agujero, {"entrada": "ninguna", "salida": "ninguna", "lado_bueno": "izquierda"})
        agujero, contorno = _cortes(g)
        self.assertGreater(_area(contorno["pts"]), 0)
        self.assertLess(_area(agujero["pts"]), 0)

    def test_se_perfora_en_el_desperdicio(self):
        _, g = _generar(placa_con_agujero)
        agujero, contorno = _cortes(g)
        px, py = contorno["perfora"]
        self.assertFalse(0 <= px <= 100 and 0 <= py <= 100, f"perforó sobre la pieza: {px},{py}")
        qx, qy = agujero["perfora"]
        self.assertLess(math.hypot(qx - 50, qy - 50), 10, "el agujero se perforó fuera de su hueco")

    def test_el_arco_de_entrada_llega_tangente(self):
        _, g = _generar(placa_con_agujero)
        contorno = _cortes(g)[1]
        a, b, c = contorno["perfora"], contorno["pts"][0], contorno["pts"][1]
        # el primer tramo del arco es corto y la entrada acaba sobre la trayectoria del corte
        self.assertLess(math.hypot(b[0] - a[0], b[1] - a[1]), 3)
        self.assertGreater(len(contorno["pts"]), 10)

    def test_alturas_retardo_y_encendido(self):
        r, g = _generar(placa_con_agujero, {"altura_perforacion": 4, "altura_corte": 1.2, "retardo": 0.8})
        txt = "\n".join(g)
        self.assertIn("G0 Z4.000", txt)
        self.assertIn("G1 Z1.200", txt)
        self.assertEqual(txt.count("G4 P0.80"), 2)
        self.assertEqual(txt.count("\nM3\n"), 2)
        # entre un corte y el siguiente el soplete sube a la altura de seguridad
        self.assertIn("G0 Z20.000", txt)

    def test_retardo_automatico_segun_espesor(self):
        _, delgado = _generar(placa_con_agujero, espesor=1)
        _, grueso = _generar(placa_con_agujero, espesor=12)
        d = re.search(r"G4 P([\d.]+)", "\n".join(delgado)).group(1)
        e = re.search(r"G4 P([\d.]+)", "\n".join(grueso)).group(1)
        self.assertLess(float(d), float(e))

    def test_agujero_chico_va_mas_despacio(self):
        def dibujo(msp):
            msp.add_lwpolyline([(0, 0), (100, 0), (100, 100), (0, 100)], close=True)
            _circulo(msp, 50, 50, 3)  # 6 mm en una lámina de 6 mm de espesor
        r, g = _generar(dibujo, {"velocidad": 2000}, espesor=6)
        feeds = [float(f) for f in re.findall(r"G1 X[\d.-]+ Y[\d.-]+ F(\d+)", "\n".join(g))]
        self.assertIn(1200.0, feeds)  # 60 % de 2000
        self.assertIn(2000.0, feeds)

    def test_primero_la_pieza_de_adentro_del_hueco(self):
        def dibujo(msp):
            msp.add_lwpolyline([(0, 0), (200, 0), (200, 200), (0, 200)], close=True)
            _circulo(msp, 100, 100, 60)       # hueco grande
            msp.add_lwpolyline([(90, 90), (110, 90), (110, 110), (90, 110)], close=True)  # pieza dentro del hueco
        _, g = _generar(dibujo, {"entrada": "ninguna", "salida": "ninguna"})
        cortes = _cortes(g)
        self.assertEqual(len(cortes), 3)
        anchos = [max(p[0] for p in c["pts"]) - min(p[0] for p in c["pts"]) for c in cortes]
        self.assertLess(anchos[0], 25)    # la piecita
        self.assertGreater(anchos[1], 100)  # el hueco
        self.assertGreater(anchos[2], 190)  # el contorno de la placa

    def test_perforar_mas_bajo_que_cortar_es_error(self):
        r, _ = _generar(placa_con_agujero, {"altura_perforacion": 1, "altura_corte": 2})
        self.assertFalse(r["ok"])

    def test_seguridad_debe_superar_la_perforacion(self):
        r, _ = _generar(placa_con_agujero, {"altura_perforacion": 6}, maquina={"seguridad": 5})
        self.assertFalse(r["ok"])

    def test_piezas_muy_juntas_avisa(self):
        def dibujo(msp):
            msp.add_lwpolyline([(0, 0), (50, 0), (50, 50), (0, 50)], close=True)
            msp.add_lwpolyline([(50.5, 0), (100, 0), (100, 50), (50.5, 50)], close=True)
        r, _ = _generar(dibujo, {"kerf": 1.5})
        self.assertTrue(any("ancho de corte" in a for a in r["plan"]["advertencias"]))

    def test_no_mezcla_operaciones_de_otras_maquinas(self):
        d = ezdxf.new("R2010")
        d.header["$INSUNITS"] = 4
        placa_con_agujero(d.modelspace())
        tmp = tempfile.mkdtemp()
        dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
        d.saveas(dxf)
        r = cam2d.generar(dxf, nc, {"material": "acero", "espesor": 3, "maquina": {"tipo": "plasma", "seguridad": 20},
                                    "operaciones": [{"tipo": "corte", "diametro": 6}, {"tipo": "plasma_corte"}]})
        self.assertTrue(r["ok"])
        self.assertTrue(any("no es para esta máquina" in a for a in r["plan"]["advertencias"]))
        # y al revés: plasma en un router se omite
        r2 = cam2d.generar(dxf, nc, {"material": "mdf", "espesor": 18, "maquina": {"tipo": "router"},
                                     "operaciones": [{"tipo": "plasma_corte"}]})
        self.assertTrue(any("no es para esta máquina" in a for a in r2["plan"]["advertencias"]))

    def test_post_de_router_cae_en_mach3(self):
        r, _ = _generar(placa_con_agujero, maquina={"post": "richauto"})
        self.assertEqual(r["plan"]["post"], "mach3")


if __name__ == "__main__":
    unittest.main()
