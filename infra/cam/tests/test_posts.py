"""Pruebas de la biblioteca de controladores (fase 3A).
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


def _correr(post, tipo="router", ops=None, extra=None):
    """Corta un rectángulo de 100 x 50 mm con un barreno de 20 mm."""
    d = ezdxf.new("R2010")
    d.header["$INSUNITS"] = 4
    m = d.modelspace()
    m.add_lwpolyline([(0, 0), (100, 0), (100, 50), (0, 50)], close=True)
    m.add_circle((50, 25), 10)
    tmp = tempfile.mkdtemp()
    dxf, nc = os.path.join(tmp, "a.dxf"), os.path.join(tmp, "s.nc")
    d.saveas(dxf)
    plasma = tipo == "plasma"
    cfg = {"material": "acero" if plasma else "mdf", "espesor": 3 if plasma else 18,
           "maquina": {"tipo": tipo, "post": post, "seguridad": 20 if plasma else 5, **(extra or {})},
           "operaciones": ops or ([{"tipo": "plasma_corte"}] if plasma else [{"tipo": "corte", "diametro": 6, "profundidad": 18}])}
    r = cam2d.generar(dxf, nc, cfg)
    with open(nc, newline="") as f:
        crudo = f.read()
    return r, crudo


class Controladores(unittest.TestCase):
    def test_todos_los_posts_generan_programa(self):
        for post in cam2d.POSTS:
            if cam2d.POSTS[post].get("sin_z"):
                continue
            r, txt = _correr(post)
            self.assertTrue(r["ok"], (post, r))
            self.assertTrue(txt.rstrip().endswith(("M30", "M2", "%", "END", "SP0;")), post)

    def test_fanuc_y_haas_llevan_porcentaje_y_numero_de_programa(self):
        r, txt = _correr("fanuc")
        l = txt.splitlines()
        self.assertEqual((l[0], l[1], l[-1]), ("%", "O0001", "%"))
        r, txt = _correr("haas")
        self.assertEqual(txt.splitlines()[1], "O00001")

    def test_centroid_no_lleva_porcentaje(self):
        r, txt = _correr("centroid")
        self.assertNotIn("%", txt)
        self.assertTrue(txt.startswith("(HETNA"))

    def test_siemens_comenta_con_punto_y_coma(self):
        r, txt = _correr("siemens")
        self.assertTrue(txt.startswith("; HETNA"))
        self.assertNotIn("(", txt)
        self.assertIn("G71", txt)

    def test_pulgadas_convierte_medidas_y_avance(self):
        _, mm = _correr("fanuc")
        _, pul = _correr("fanuc_pulg")
        self.assertIn("G20", pul)
        self.assertNotIn("G21", pul)
        xmm = max(float(v) for v in re.findall(r"X(-?\d+\.\d+)", mm))
        xpul = max(float(v) for v in re.findall(r"X(-?\d+\.\d+)", pul))
        self.assertAlmostEqual(xpul, xmm / 25.4, delta=0.01)
        fmm = max(float(v) for v in re.findall(r"F(\d+)", mm))
        fpul = max(float(v) for v in re.findall(r"F(\d+\.\d+)", pul))
        self.assertAlmostEqual(fpul, fmm / 25.4, delta=0.05)

    def test_pulgadas_no_toca_rpm_ni_comentarios(self):
        _, mm = _correr("fanuc")
        _, pul = _correr("fanuc_pulg")
        self.assertEqual(re.findall(r"S\d+", mm), re.findall(r"S\d+", pul))
        self.assertEqual([l for l in mm.splitlines() if l.startswith("(") and "post" not in l],
                         [l for l in pul.splitlines() if l.startswith("(") and "post" not in l])

    def test_plasma_con_codigos_m_no_trae_z_ni_m3(self):
        r, txt = _correr("plasma_codigos_m", tipo="plasma")
        self.assertTrue(r["ok"], r)
        self.assertNotRegex(txt, r"Z-?\d")
        self.assertNotIn("M3", txt.replace("M30", ""))
        self.assertNotIn("M5", txt)
        l = [x for x in txt.splitlines() if x]
        self.assertEqual(l[0], "G90")
        self.assertEqual(l[1], "G92 X0 Y0")
        self.assertEqual(l[-1], "M02")
        # el barreno y el contorno: cada uno se enciende y se apaga
        self.assertEqual(l.count("M07"), 2)
        self.assertEqual(l.count("M08"), 2)
        self.assertIn("\r\n", txt)

    def test_plasma_con_codigos_m_prende_antes_de_cortar(self):
        r, txt = _correr("plasma_codigos_m", tipo="plasma")
        l = [x for x in txt.splitlines() if x]
        i = l.index("M07")
        self.assertTrue(l[i - 1].startswith("G00 X"))
        self.assertTrue(any(x.startswith("G01 ") for x in l[i:l.index("M08")]))

    def test_plasma_starcam_escribe_g00_g01_y_no_toca_g90_ni_g92(self):
        r, txt = _correr("plasma_codigos_m", tipo="plasma")
        l = [x for x in txt.splitlines() if x]
        self.assertFalse([x for x in l if re.match(r"G[0-3] ", x)])
        self.assertIn("G90", l)
        self.assertIn("G92 X0 Y0", l)
        self.assertTrue(any(x.startswith("G00 ") for x in l))

    def test_los_demas_posts_siguen_con_g0_g1(self):
        _, txt = _correr("mach3", tipo="plasma")
        self.assertRegex(txt, r"(?m)^G0 X")
        self.assertNotRegex(txt, r"(?m)^G00 ")

    def test_plasma_en_pulgadas_con_mach3(self):
        r, txt = _correr("mach3_pulg", tipo="plasma")
        self.assertTrue(r["ok"], r)
        self.assertIn("G20", txt)
        self.assertIn("M3", txt)

    def test_el_router_no_acepta_el_post_de_plasma_por_codigos(self):
        r, txt = _correr("plasma_codigos_m")
        self.assertTrue(r["ok"], r)
        self.assertEqual(r["plan"]["post"], "mach3")
        self.assertRegex(txt, r"Z-?\d")

    def test_la_simulacion_sigue_en_milimetros(self):
        _, _ = _correr("fanuc_pulg")  # no debe fallar el archivo de simulación


if __name__ == "__main__":
    unittest.main()


class FichaDeLaMaquina(unittest.TestCase):
    def _avisos(self, **maquina):
        r, _ = _correr("mach3", extra=maquina)
        self.assertTrue(r["ok"], r)
        return r["plan"]["advertencias"]

    def test_sin_ficha_no_avisa_nada_de_la_maquina(self):
        a = self._avisos()
        self.assertFalse([x for x in a if "mesa" in x or "husillo" in x or "ejes" in x])

    def test_avisa_si_la_pieza_no_cabe_en_la_mesa(self):
        a = self._avisos(mesa_x=80, mesa_y=200)
        self.assertTrue(any("a lo largo de X" in x for x in a))
        self.assertFalse(any("a lo largo de Y" in x for x in a))
        a = self._avisos(mesa_x=300, mesa_y=30)
        self.assertTrue(any("a lo largo de Y" in x for x in a))

    def test_no_avisa_si_cabe(self):
        a = self._avisos(mesa_x=300, mesa_y=300, mesa_z=100)
        self.assertFalse([x for x in a if "no cabe" in x or "recorrido en Z" in x])

    def test_avisa_si_el_recorrido_en_z_no_alcanza(self):
        a = self._avisos(mesa_z=20)  # mdf de 18 + 5 de seguridad
        self.assertTrue(any("recorrido en Z" in x for x in a))

    def test_avisa_si_las_rpm_o_el_avance_pasan_de_la_ficha(self):
        a = self._avisos(rpm_max=3000, avance_max=100)
        self.assertTrue(any("rpm" in x and "husillo" in x for x in a))
        self.assertTrue(any("mm/min" in x for x in a))

    def test_el_programa_no_pide_mas_avance_ni_rpm_que_la_ficha(self):
        import re
        r, txt = _correr("mach3", extra={"rpm_max": 12000, "avance_max": 900})
        self.assertTrue(r["ok"], r)
        self.assertLessEqual(max(float(x) for x in re.findall(r"F(\d+(?:\.\d+)?)", txt)), 900)
        self.assertLessEqual(max(int(x) for x in re.findall(r"S(\d+)", txt)), 12000)
        self.assertTrue(any("se limitó a 900" in x for x in r["plan"]["advertencias"]))

    def test_al_bajar_las_rpm_el_avance_baja_en_la_misma_proporcion(self):
        import re
        _, libre = _correr("mach3")
        _, topado = _correr("mach3", extra={"rpm_max": 8000})
        f = lambda t: max(float(x) for x in re.findall(r"F(\d+(?:\.\d+)?)", t))
        s0 = max(int(x) for x in re.findall(r"S(\d+)", libre))
        self.assertAlmostEqual(f(topado) / f(libre), 8000 / s0, places=2)

    def test_sin_topes_en_la_ficha_el_programa_no_cambia(self):
        _, a = _correr("mach3")
        _, b = _correr("mach3", extra={"rpm_max": 60000, "avance_max": 30000})
        self.assertEqual(a, b)

    def test_maquina_de_mas_de_tres_ejes_avisa_que_el_2d_programa_xyz(self):
        a = self._avisos(ejes=5)
        self.assertTrue(any("5 ejes" in x and "CAM 3D" in x for x in a))

    def test_valores_raros_se_ignoran(self):
        a = self._avisos(mesa_x="hola", mesa_y=-5, rpm_max=float("nan"), ejes="x")
        self.assertFalse([x for x in a if "mesa" in x or "husillo" in x])


class FichaDeLaHerramienta(unittest.TestCase):
    def _prog(self, ops, atc=False, post="mach3"):
        r, txt = _correr(post, ops=ops, extra={"atc": atc})
        self.assertTrue(r["ok"], r)
        return [l for l in txt.splitlines() if l]

    def test_el_husillo_espera_antes_de_bajar(self):
        l = self._prog([{"tipo": "corte", "diametro": 6, "profundidad": 18}])
        i = next(k for k, x in enumerate(l) if x.startswith("M3 S"))
        self.assertEqual(l[i + 1], "G4 P3")
        # la pausa va antes del primer movimiento de corte
        self.assertLess(i + 1, next(k for k, x in enumerate(l) if x.startswith("G1")))
        self.assertEqual(sum(1 for x in l if x.startswith("G4")), 1)

    def test_la_espera_va_despues_del_refrigerante_y_se_puede_quitar(self):
        l = self._prog([{"tipo": "corte", "diametro": 6, "profundidad": 18, "refrigerante": "m8"}])
        self.assertEqual(l[l.index("M8") + 1], "G4 P3")
        r, txt = _correr("mach3", ops=[{"tipo": "corte", "diametro": 6, "profundidad": 18}], extra={"espera_husillo": 0})
        self.assertTrue(r["ok"], r)
        self.assertNotIn("G4", txt)

    def test_en_controladores_tipo_fanuc_no_se_pone_la_pausa(self):
        # ahí «G4 P3» serían 3 milisegundos: mejor no dar una falsa seguridad
        l = self._prog([{"tipo": "corte", "diametro": 6, "profundidad": 18}], post="fanuc")
        self.assertFalse([x for x in l if x.startswith("G4")])

    def test_sin_refrigerante_no_sale_m7_ni_m8(self):
        l = self._prog([{"tipo": "corte", "diametro": 6, "profundidad": 18}])
        self.assertFalse([x for x in l if x in ("M7", "M8", "M9")])

    def test_refrigerante_se_prende_con_el_husillo_y_se_apaga_antes_del_m5(self):
        l = self._prog([{"tipo": "corte", "diametro": 6, "profundidad": 18, "refrigerante": "m8"}])
        i = l.index("M8")
        self.assertTrue(l[i - 1].startswith("M3 S"))
        self.assertLess(l.index("M9"), len(l) - 1 - l[::-1].index("M5"))
        self.assertEqual(l.count("M8"), 1)

    def test_cambio_de_herramienta_apaga_y_vuelve_a_prender(self):
        ops = [{"tipo": "corte", "diametro": 6, "profundidad": 6, "refrigerante": "m7", "dentro": False},
               {"tipo": "linea", "diametro": 3, "profundidad": 1, "refrigerante": "m8"}]
        l = self._prog(ops, atc=True)
        self.assertEqual(l.count("M9"), 2)
        self.assertLess(l.index("M7"), l.index("M8"))

    def test_registro_h_solo_con_cambiador(self):
        ops = [{"tipo": "corte", "diametro": 6, "profundidad": 18, "numero": 3, "ajuste": 3}]
        l = self._prog(ops, atc=True)
        i = l.index("T3 M6")
        self.assertEqual(l[i + 1], "G43 H3")
        l = self._prog(ops, atc=False)
        self.assertFalse([x for x in l if x.startswith("G43")])

    def test_registro_h_no_aplica_en_siemens(self):
        ops = [{"tipo": "corte", "diametro": 6, "profundidad": 18, "numero": 3, "ajuste": 3}]
        l = self._prog(ops, atc=True, post="siemens")
        self.assertFalse([x for x in l if x.startswith("G43")])

    def test_valores_raros_se_ignoran(self):
        l = self._prog([{"tipo": "corte", "diametro": 6, "profundidad": 18, "refrigerante": "xx", "ajuste": "hola"}], atc=True)
        self.assertFalse([x for x in l if x in ("M7", "M8", "M9") or x.startswith("G43")])
