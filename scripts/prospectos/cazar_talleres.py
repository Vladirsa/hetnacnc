#!/usr/bin/env python3
"""
Agente «Cazador de talleres»: busca en la web pública (último mes) talleres CNC
de México con SEÑALES de que quieren más clientes, los califica y se los manda
a n8n (webhook hetna-cazador-talleres).

Método (adaptado de first-customer-finder, MIT): cinco tipos de señal
  - demanda:  contratan vendedor / representante para vender corte láser, CNC…
  - dolor:    preguntan cómo conseguir clientes, se quejan de que no hay trabajo
  - parche:   anuncian sus servicios en marketplaces, foros, clasificados
  - cambio:   dejan Mercado Libre / otra plataforma por comisiones
  - momento:  abren taller, compran máquina nueva, cambian de local, crecen
y una calificación 0-100 =
  dolor/5×25 + encaje/5×25 + momento/5×20 + contacto/5×15 + evidencia/5×15
Menos de 50 no pasa. La IA escribe un primer mensaje (máx. 90 palabras, sin
ligas, en voz de Vladímir) que NUNCA se manda solo: llega a Telegram para que
tú decidas. Talleres con correo de empresa publicado pasan a la hoja de
prospectos (tipo «Taller», segmento «senal») y la campaña de correo los toma
como a cualquier taller, con liga de baja.

    python cazar_talleres.py --enviar http://127.0.0.1:5678/webhook/hetna-cazador-talleres
    python cazar_talleres.py --probar --tanda 3     # sólo imprime, no manda nada

Variables (.env, las mismas del Cazador de solicitudes): LLM_API_KEY,
LLM_MODEL opcional, BRAVE_API_KEY opcional, CAZADOR_TALLERES_TANDA (consultas
por corrida, 10 por defecto).
"""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
import urllib.request
from datetime import date
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from buscar_prospectos import DATOS, buscar_web, dominio_de  # noqa: E402
from cazar_solicitudes import CORREO_GRATIS, correo_valido, es_de_mexico, preguntar_ia, texto_de  # noqa: E402

VISTAS = DATOS / "talleres_vistos.txt"
ESTADO = DATOS / "cazador_talleres_estado.json"
MINIMO = 50
# Directorios, redes cerradas y sitios propios: no dicen nada del taller o no se pueden leer
SALTAR = ("hetnacnc.com", "facebook.com", "instagram.com", "tiktok.com", "youtube.com", "pinterest.", "wikipedia.org",
          "amazon.", "alibaba.", "made-in-china", "aliexpress.")

# (tipo de señal, consulta). Se rota por ciudades, como el Cazador de solicitudes.
CONSULTAS = [
    ("demanda", 'vacante "vendedor" servicios de corte láser'),
    ("demanda", 'vacante "representante comercial" maquinado cnc'),
    ("demanda", 'empleo "ejecutivo de ventas" corte plasma láser taller'),
    ("demanda", 'vacante vendedor "router cnc" taller'),
    ("dolor", '"cómo conseguir clientes" corte láser negocio'),
    ("dolor", '"no tengo clientes" router cnc'),
    ("dolor", '"conseguir clientes" taller de maquinados'),
    ("parche", '"ofrezco servicio de corte láser"'),
    ("parche", '"servicio de corte cnc" "cotiza sin compromiso"'),
    ("parche", '"maquilamos" corte láser "a la medida"'),
    ("cambio", 'comisiones mercado libre "corte láser" vendedores'),
    ("momento", '"nuevo taller" corte láser inauguración'),
    ("momento", '"abrimos" taller cnc "corte láser"'),
    ("momento", '"nueva máquina" láser fibra taller adquirimos'),
    ("momento", '"ampliamos" taller maquinados cnc'),
]
CIUDADES = ["", "CDMX", "Guadalajara", "Monterrey", "Puebla", "Querétaro", "León", "Toluca", "Tlaxcala", "Tijuana", "Mérida", "Aguascalientes", "Saltillo", "San Luis Potosí"]

PROMPT = """Eres analista de HETNA CNC, red mexicana donde los clientes publican piezas a cotizar y los talleres CNC (corte láser, router, plasma, torno, fresadora, impresión 3D) reciben las solicitudes. Registro gratis; 1% de comisión los primeros 3 meses y luego 5%, sólo si cierran trabajo; app Cotizador para el taller; lugares de taller fundador.

Te paso un resultado de búsqueda (tipo de señal buscada: {senal}) y el texto de la página. Decide si detrás hay UN TALLER O NEGOCIO CNC CONCRETO EN MÉXICO que muestre señales de querer más clientes.

NO cuenta: una nota o tutorial general, una lista de muchos talleres, un vendedor de máquinas, una empresa de otro país, una persona que busca quién le haga una pieza (eso es cliente, no taller), ni alguien que busca empleo.
Sí cuenta: el taller que publica una vacante de vendedor, el que anuncia su servicio, el que pregunta cómo conseguir clientes, el que abre, crece o compra máquina.

Califica de 0 a 5 (sé estricto, 5 es raro):
- dolor: qué tan claro es que necesitan clientes o ventas
- encaje: qué tan bien les sirve HETNA (hacen servicio CNC a terceros en México)
- momento: qué tan reciente y activa es la señal
- contacto: qué tan fácil es escribirles por un canal público de la EMPRESA (web, formulario, correo de empresa publicado)
- evidencia: qué tan directa es la prueba en el texto (citado literal = alto; deducido = bajo)

Reglas: NO inventes datos. "email" sólo si aparece literal en el texto y es de la empresa. Si no sabes un dato, pon "".

Responde SOLO JSON:
{"es_taller": true/false, "motivo": "1 frase", "taller": "nombre del negocio", "senal": "demanda|dolor|parche|cambio|momento",
 "servicios": "corte láser, router, plasma, maquinado… lo que hagan", "ciudad": "", "estado": "", "pais": "México u otro; '' si no se sabe",
 "web": "sitio propio del taller si aparece", "email": "", "fecha": "AAAA-MM-DD o ''",
 "prueba": "frase literal corta del texto que muestra la señal", "por_que_ahora": "1 frase",
 "puntos": {"dolor": 0, "encaje": 0, "momento": 0, "contacto": 0, "evidencia": 0},
 "mensaje": "primer mensaje en español de México, en primera persona como Vladímir de HETNA CNC, máx. 90 palabras, sin ligas, que mencione la señal concreta, explique en 1 frase qué es HETNA, cierre con una pregunta y sugiera buscar 'HETNA CNC' en Google. Sin exagerar, sin emojis.",
 "cuidado": "qué revisar antes de escribirles, 1 frase"}

RESULTADO:
Título: {titulo}
URL: {url}
Fragmento: {fragmento}

TEXTO DE LA PÁGINA (recortado):
{texto}
"""


def calificacion(p: dict) -> int:
    def v(k: str) -> float:
        try:
            return max(0.0, min(5.0, float(p.get(k) or 0)))
        except (TypeError, ValueError):
            return 0.0
    return round(v("dolor") / 5 * 25 + v("encaje") / 5 * 25 + v("momento") / 5 * 20 + v("contacto") / 5 * 15 + v("evidencia") / 5 * 15)


def leer_vistas() -> set[str]:
    return set(VISTAS.read_text(encoding="utf-8").split()) if VISTAS.exists() else set()


def guardar_vista(url: str) -> None:
    DATOS.mkdir(exist_ok=True)
    with VISTAS.open("a", encoding="utf-8") as f:
        f.write(url + "\n")


def tanda_de_hoy(n: int) -> list[tuple[str, str]]:
    combos = [(s, f"{c} {ciudad}".strip()) for ciudad in CIUDADES for s, c in CONSULTAS]
    try:
        i = json.loads(ESTADO.read_text())["i"]
    except Exception:
        i = 0
    hoy = [combos[(i + k) % len(combos)] for k in range(n)]
    DATOS.mkdir(exist_ok=True)
    ESTADO.write_text(json.dumps({"i": (i + n) % len(combos)}))
    return hoy


def cazar(n: int, probar: bool) -> list[dict]:
    vistas = leer_vistas()
    hallazgos: list[dict] = []
    talleres_hoy: set[str] = set()
    for senal, consulta in tanda_de_hoy(n):
        print(f"• [{senal}] {consulta}")
        for r in buscar_web(consulta, 10, tiempo="m"):
            url = (r.get("href") or r.get("url") or "").split("#")[0]
            if not url.startswith("http") or url in vistas or any(x in url for x in SALTAR):
                continue
            vistas.add(url)
            if not probar:
                guardar_vista(url)
            texto = texto_de(url)
            d = preguntar_ia(PROMPT.replace("{senal}", senal).replace("{titulo}", r.get("title", "")[:200]).replace("{url}", url)
                             .replace("{fragmento}", r.get("body", "")[:600]).replace("{texto}", texto[:5000]))
            time.sleep(2)  # Groq gratis: pocas peticiones por minuto
            if not d or not d.get("es_taller"):
                continue
            if not es_de_mexico(d, url):
                print(f"  ✗ fuera de México: {str(d.get('taller', ''))[:60]}")
                continue
            puntos = d.get("puntos") or {}
            d["calificacion"] = calificacion(puntos)
            if d["calificacion"] < MINIMO:
                print(f"  ✗ {d['calificacion']} {str(d.get('taller', ''))[:60]}")
                continue
            clave = (d.get("taller") or "").strip().lower() or dominio_de(d.get("web") or url)
            if clave in talleres_hoy:
                continue
            talleres_hoy.add(clave)
            d["email"] = correo_valido(d.get("email", ""), texto + " " + r.get("body", ""), url)
            dom = d["email"].split("@")[1] if d["email"] else ""
            d["correo_de_empresa"] = bool(dom and not any(dom.startswith(g) for g in CORREO_GRATIS))
            d["mensaje"] = " ".join(str(d.get("mensaje") or "").split()[:90])
            d.update({"url": url, "titulo": r.get("title", "")[:200], "consulta": consulta, "encontrado": date.today().isoformat()})
            print(f"  ✓ {d['calificacion']} {d.get('taller', '')} · {d.get('senal', '')} · {d.get('ciudad', '')}")
            hallazgos.append(d)
    hallazgos.sort(key=lambda x: -x["calificacion"])
    return hallazgos


def enviar(url: str, lista: list[dict]) -> None:
    req = urllib.request.Request(url, data=json.dumps({"talleres": lista}).encode(),
                                 headers={"Content-Type": "application/json", "User-Agent": "cazador-talleres-hetna"})
    with urllib.request.urlopen(req, timeout=60) as r:
        print(f"n8n respondió {r.status}")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--enviar", metavar="URL", help="webhook hetna-cazador-talleres de n8n")
    ap.add_argument("--tanda", type=int, default=int(os.environ.get("CAZADOR_TALLERES_TANDA", "10")))
    ap.add_argument("--probar", action="store_true", help="no marca vistas ni manda a n8n")
    a = ap.parse_args()
    lista = cazar(a.tanda, a.probar)
    print(f"Talleres con señal: {len(lista)}")
    DATOS.mkdir(exist_ok=True)
    with (DATOS / "talleres_senales.jsonl").open("a", encoding="utf-8") as f:
        for d in lista:
            f.write(json.dumps(d, ensure_ascii=False) + "\n")
    if a.enviar and not a.probar:
        enviar(a.enviar, lista)  # también si va vacía: n8n avisa que hoy no hubo


if __name__ == "__main__":
    main()
