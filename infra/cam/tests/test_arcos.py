"""Pruebas de los arcos G2/G3 (opción "arcos", apagada de fábrica).
Se ejecutan desde la carpeta infra/cam con:  python3 -m unittest discover tests
"""
import math
import os
import re
import sys
import unittest

sys.path.insert(0, os.path.dirname(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "bridges"))

import cam2d  # noqa: E402
from test_orden import _correr, _cuadro  # noqa: E402

_N = r"(-?\d+(?:\.\d+)?)"


def _recorrer(txt):
    """Lee el programa y devuelve, por cada arco: inicio, fin, centro y sentido."""
    x = y = 0.0
    arcos = []
    for l in txt.splitlines():
        if l.startswith(("(", ";", "%")):
            continue
        m = re.match(rf"^G0?([23]) X{_N} Y{_N} I{_N} J{_N} F\d+", l)
        v = dict(re.findall(r"(?<![A-Za-z])([XY])(-?\d+(?:\.\d+)?)", l))
        if m:
            fin = (float(m.group(2)), float(m.group(3)))
            arcos.append({"ini": (x, y), "fin": fin, "c": (x + float(m.group(4)), y + float(m.group(5))), "horario": m.group(1) == "2"})
        x, y = float(v.get("X", x)), float(v.get("Y", y))
    return arcos


def _avisos(r):
    return r.get("plan", {}).get("advertencias") or []


def _desvio(arcos, cx, cy, radio):
    """Lo más que se aparta el recorrido de los arcos del círculo verdadero."""
    peor = 0.0
    for a in arcos:
        r = math.hypot(a["ini"][0] - a["c"][0], a["ini"][1] - a["c"][1])
        t0 = math.atan2(a["ini"][1] - a["c"][1], a["ini"][0] - a["c"][0])
        t1 = math.atan2(a["fin"][1] - a["c"][1], a["fin"][0] - a["c"][0])
        if a["horario"]:
            while t1 >= t0:
                t1 -= 2 * math.pi
        else:
            while t1 <= t0:
                t1 += 2 * math.pi
        for q in range(41):
            t = t0 + (t1 - t0) * q / 40
            peor = max(peor, abs(math.hypot(a["c"][0] + r * math.cos(t) - cx, a["c"][1] + r * math.sin(t) - cy) - radio))
    return peor


def _circulo(m, r=20):
    m.add_circle((50, 50), r)


class Arcos(unittest.TestCase):
    def test_apagado_de_fabrica_el_programa_no_cambia(self):
        _, a = _correr(_circulo)
        _, b = _correr(_circulo, arcos=False)
        self.assertEqual(a, b)
        self.assertNotRegex(a, r"(?m)^G[23] ")

    def test_un_circulo_sale_en_arcos_con_el_radio_correcto(self):
        _, rectas = _correr(_circulo)
        r, txt = _correr(_circulo, arcos=True)
        self.assertTrue(r["ok"])
        arcos = _recorrer(txt)
        self.assertGreater(len(arcos), 1)
        self.assertLess(len(txt.splitlines()), len(rectas.splitlines()) / 3)
        # contorno por fuera con fresa de 3: radio 20 + 1.5, centro en (50, 50)
        self.assertLess(_desvio(arcos, 50, 50, 21.5), 0.03, "el recorrido de los arcos no se aparta del círculo")
        for a in arcos:
            ri = math.hypot(a["ini"][0] - a["c"][0], a["ini"][1] - a["c"][1])
            rf = math.hypot(a["fin"][0] - a["c"][0], a["fin"][1] - a["c"][1])
            self.assertLess(abs(ri - rf), 0.002, "el radio medido desde el inicio y desde el fin debe coincidir")
        self.assertTrue(any("arcos G2/G3" in x for x in _avisos(r)))

    def test_el_sentido_del_arco_sigue_al_de_los_tramos(self):
        _, txt = _correr(_circulo, arcos=True)
        for a in _recorrer(txt):
            cruz = (a["ini"][0] - a["c"][0]) * (a["fin"][1] - a["c"][1]) - (a["ini"][1] - a["c"][1]) * (a["fin"][0] - a["c"][0])
            self.assertEqual(a["horario"], cruz < 0)

    def test_un_cuadro_no_tiene_arcos(self):
        r, txt = _correr(lambda m: _cuadro(m, 0, 0, 40), arcos=True)
        self.assertEqual(_recorrer(txt), [])
        self.assertFalse(any("arcos G2/G3" in x for x in _avisos(r)))

    def test_un_hexagono_no_se_vuelve_circulo(self):
        pts = [(50 + 20 * math.cos(math.radians(60 * i)), 50 + 20 * math.sin(math.radians(60 * i))) for i in range(6)]
        _, txt = _correr(lambda m: m.add_lwpolyline(pts, close=True), op={"tipo": "sobre", "diametro": 3, "profundidad": 3}, arcos=True)
        self.assertEqual(_recorrer(txt), [])

    def test_las_bajadas_y_el_avance_quedan_igual(self):
        _, rectas = _correr(_circulo)
        _, txt = _correr(_circulo, arcos=True)
        z = lambda t: [l for l in t.splitlines() if re.search(r"(?<![A-Za-z])Z", l) and not l.startswith("(")]
        self.assertEqual(z(rectas), z(txt))
        f = lambda t: {m for l in t.splitlines() if re.match(r"G[123] X", l) for m in re.findall(r"F(\d+)", l)}
        self.assertEqual(f(rectas), f(txt))

    def test_tira_suelta_arco_exacto(self):
        # cuarto de círculo de radio 10 con centro en (10, 0), partido en 18 tramos, saliendo de (0, 0)
        lineas = ["G0 X0.000 Y0.000"] + [f"G1 X{10 - 10 * math.cos(math.radians(5 * i)):.3f} Y{10 * math.sin(math.radians(5 * i)):.3f} F900" for i in range(1, 19)] + ["G1 X30.000 Y10.000 F900"]
        sal, n = cam2d.con_arcos(lineas)
        self.assertEqual(n, 1)
        self.assertEqual(sal, ["G0 X0.000 Y0.000", "G2 X10.000 Y10.000 I10.000 J0.000 F900", "G1 X30.000 Y10.000 F900"])

    def test_formatos_sin_arcos_avisan(self):
        r, txt = _correr(_circulo, arcos=True, maquina={"tipo": "router", "post": "shopbot"})
        self.assertTrue(r["ok"])
        self.assertTrue(any("no aplican a este formato" in x for x in _avisos(r)))

    def test_pulgadas_y_ceros(self):
        _, txt = _correr(_circulo, arcos=True, maquina={"tipo": "router", "post": "mach3_pulg"})
        arcos = _recorrer(txt)
        self.assertTrue(arcos)
        self.assertLess(_desvio(arcos, 50 / 25.4, 50 / 25.4, 21.5 / 25.4), 0.002)  # en pulgadas

if __name__ == "__main__":
    unittest.main()
