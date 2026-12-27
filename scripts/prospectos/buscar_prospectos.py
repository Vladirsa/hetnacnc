#!/usr/bin/env python3
"""
Busca prospectos del nicho CNC con ScrapeGraphAI y los agrega (sin duplicar)
a datos/nuevos.jsonl, con las mismas columnas que la hoja de prospectos.

    pip install -r requirements.txt && playwright install chromium
    export LLM_MODEL="openai/gpt-4o-mini"   # o "anthropic/claude-haiku-...", "groq/llama-3.3-70b-versatile", "ollama/llama3.1"
    export LLM_API_KEY="..."                # no hace falta con ollama
    python buscar_prospectos.py --max-por-consulta 15

Reglas: sólo datos de contacto de negocio publicados en el sitio de la
empresa. El modelo tiene prohibido inventar correos y además cada correo se
valida contra el texto de la página: si no aparece literal, se descarta.
"""
from __future__ import annotations

import argparse
import fcntl
import json
import os
import re
import sys
import html as html_mod
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import date
from pathlib import Path
from urllib.parse import urlparse

AQUI = Path(__file__).resolve().parent
DATOS = AQUI / "datos"
SALIDA = DATOS / "nuevos.jsonl"
CAMPOS = [
    "empresa", "tipo", "segmento", "tamano", "pais", "estado", "ciudad", "web", "dominio",
    "email", "telefono", "whatsapp", "facebook", "instagram", "linkedin", "youtube", "tiktok",
    "productos_servicios", "idioma", "fuente_url",
]
UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"
EMAIL_RE = re.compile(r"^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$", re.I)
NO_EMPRESA = ("probados.", "plastico.com", "metalmecanica.com", "industriamart", "dirind.com", "seccionamarilla",
              "cylex", "infoisinfo", "guiamexico", "paginasamarillas", "directorio", "maquinadosenmexico", "agalmasourcing",
              "alibaba.", "made-in-china", "indiamart", "kompass", "europages", "thomasnet", "blogspot.", "wordpress.com",
              "facebook.com", "instagram.com", "linkedin.com", "youtube.com", "mercadolibre.", "amazon.",
              "wikipedia.org", "tiktok.com", "x.com", "twitter.com", "google.", "yelp.", "indeed.", "paginasamarillas",
              # Portales B2B de exportación (no son fabricantes): exporthub, tradekey, ec21…
              "exporthub", "tradekey", "ec21.", "globalsources", "dhgate", "aliexpress", "tradeindia", "go4worldbusiness",
              "hktdc", "ecvv", "diytrade", "tradewheel", "1688.com", "hisupplier", "machineryline", "directindustry",
              # Directorios y tiendas que no son talleres (tanda del 25 nov 2026)
              "marketb2b", "tallerium", "constru-mexico", "impresoras3d.com", "goldsupplier.com")


# Preferencia de modelos de Groq (se usa el primero que la cuenta tenga activo).
PREFERIDOS_GROQ = ["llama-3.3-70b-versatile", "openai/gpt-oss-20b", "openai/gpt-oss-120b",
                   "meta-llama/llama-4-scout-17b-16e-instruct", "qwen/qwen3-32b", "llama-3.1-8b-instant"]


_ACTIVOS_GROQ: dict = {}


def modelos_groq_activos(clave: str) -> list[str] | None:
    """Modelos que la cuenta de Groq tiene activos (None si no se pudo preguntar)."""
    if "lista" not in _ACTIVOS_GROQ:
        try:
            req = urllib.request.Request("https://api.groq.com/openai/v1/models",
                                         headers={"Authorization": f"Bearer {clave}", "User-Agent": "prospectos-hetna"})
            with urllib.request.urlopen(req, timeout=20) as r:
                _ACTIVOS_GROQ["lista"] = [m["id"] for m in json.load(r).get("data", []) if m.get("active", True)]
        except Exception as e:  # noqa: BLE001
            print(f"No se pudo consultar la lista de modelos de Groq ({type(e).__name__})")
            _ACTIVOS_GROQ["lista"] = None
    return _ACTIVOS_GROQ["lista"]


def modelo_groq(clave: str, pedido: str) -> str:
    """Groq retira modelos seguido: pregunta cuáles hay y elige uno que exista."""
    hay = modelos_groq_activos(clave)
    if hay is None:
        print(f"Se usa {pedido or PREFERIDOS_GROQ[0]}")
        return pedido or PREFERIDOS_GROQ[0]
    if pedido in hay:
        return pedido
    for m in PREFERIDOS_GROQ:
        if m in hay:
            if pedido:
                print(f"El modelo {pedido} ya no está en Groq; se usa {m}")
            return m
    texto = [m for m in hay if not any(x in m for x in ("whisper", "guard", "tts", "playai", "distil", "compound"))]
    if not texto:
        sys.exit(f"Groq no ofrece modelos de texto para esta llave: {hay}")
    print(f"Se usa {texto[0]} (modelos disponibles: {', '.join(hay)})")
    return texto[0]


def config_llm() -> dict:
    """Configura el modelo. Groq se pasa como instancia de LangChain (ChatGroq):
    algunas versiones de ScrapeGraphAI mandan "groq/..." por el cliente de
    OpenAI y la llave de Groq (gsk_...) termina rechazada por api.openai.com."""
    clave = os.environ.get("LLM_API_KEY", "").strip()
    modelo = os.environ.get("LLM_MODEL", "").strip()
    if not modelo:
        modelo = "groq/llama-3.1-8b-instant" if clave.startswith("gsk_") else "openai/gpt-4o-mini"
    proveedor, _, nombre = modelo.partition("/")

    if proveedor == "ollama":
        llm = {"model": modelo, "temperature": 0, "format": "json",
               "base_url": os.environ.get("OLLAMA_URL", "http://localhost:11434")}
    else:
        if not clave or clave.startswith("PEGA_AQUI"):
            sys.exit("Falta LLM_API_KEY en .env (o usa LLM_MODEL=ollama/...)")
        if proveedor == "groq" or clave.startswith("gsk_"):
            from langchain_groq import ChatGroq
            nombre = modelo_groq(clave, nombre if proveedor == "groq" else "")
            modelo = "groq/" + nombre
            llm = {"model_instance": ChatGroq(model=nombre, api_key=clave, temperature=0, max_retries=10),
                   # Trozos chicos: el plan gratis de Groq deja ~8,000 tokens por minuto.
                   "model_tokens": int(os.environ.get("MODEL_TOKENS", "4000"))}
        else:
            llm = {"model": modelo, "api_key": clave, "temperature": 0}
    print(f"Modelo: {modelo}")
    return {"llm": llm, "headless": True, "verbose": False}


def dominio_de(url: str) -> str:
    try:
        host = urlparse(url if "://" in url else f"https://{url}").netloc.lower()
    except ValueError:
        return ""
    return host[4:] if host.startswith("www.") else host


def ya_vistos() -> set[str]:
    """Dominios y correos que ya están en cualquier archivo de datos/ (no se repiten)."""
    vistos: set[str] = set()
    for f in DATOS.glob("*.jsonl"):
        for linea in f.read_text(encoding="utf-8").splitlines():
            try:
                d = json.loads(linea)
            except json.JSONDecodeError:
                continue
            for k in ("dominio", "email"):
                if d.get(k):
                    vistos.add(d[k].strip().lower())
    return vistos


def texto_pagina(url: str) -> str:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.read(2_000_000).decode("utf-8", "ignore").lower()
    except Exception:
        return ""


BRAVE_URL = "https://api.search.brave.com/res/v1/web/search"
TAVILY_URL = "https://api.tavily.com/search"
PAISES_TAVILY = {"mx": "mexico", "us": "united states", "co": "colombia", "cl": "chile", "ar": "argentina", "pe": "peru", "es": "spain", "br": "brazil"}
MOTORES_DDGS = ["auto", "bing", "brave", "mojeek", "yahoo"]
# Avisos de la corrida (p. ej. la llave de Brave sin pago): los cazadores los mandan a
# n8n para que lleguen a Telegram en lugar de un "hoy no encontré nada" engañoso.
AVISOS: list[str] = []
_BRAVE = {"apagado": False}
_TAVILY = {"apagado": False, "fallas_seguidas": 0}


class _NoSeguir(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *a, **k):  # que la llave de Tavily no viaje a otro sitio
        return None


_SIN_REDIRECCION = urllib.request.build_opener(_NoSeguir)
TAVILY_ERRORES = {
    401: "la llave de Tavily no es válida",
    432: "se acabaron los créditos del mes de Tavily (o el límite de tu plan); vuelven el día 1",
    433: "se llegó al límite de pago por uso de Tavily",
}
_GRATIS = {"caidas_seguidas": 0}
BRAVE_ERRORES = {
    401: "la llave de Brave no es válida",
    402: "se acabaron los créditos prepagados de Brave Search API; recarga saldo en tu cuenta de Brave",
    403: "la llave de Brave no tiene permiso para buscar",
}


def avisar(texto: str) -> None:
    if texto not in AVISOS:
        AVISOS.append(texto)
        print(f"  !! {texto}")


def _entero(nombre: str, defecto: int) -> int:
    try:
        return int(os.environ.get(nombre, "").split("#")[0].strip() or defecto)
    except ValueError:
        return defecto


def tavily_reservar() -> bool:
    """Aparta 1 crédito del mes antes de buscar. El plan gratis trae 1,000 créditos al
    mes: los cazadores (TAVILY_PRIORIDAD=alta) pueden llegar a TAVILY_TOPE_MES (950); el
    raspador nocturno y los precios sólo a TAVILY_TOPE_BAJA (450), para que siempre quede
    cupo para los cazadores. Usa un candado porque varios crons pueden coincidir."""
    alta = os.environ.get("TAVILY_PRIORIDAD") == "alta"
    tope = _entero("TAVILY_TOPE_MES", 950) if alta else _entero("TAVILY_TOPE_BAJA", 450)
    mes = time.strftime("%Y-%m")
    ruta = DATOS / "tavily_uso.json"
    try:
        DATOS.mkdir(exist_ok=True)
        with open(DATOS / "tavily_uso.lock", "w") as candado:
            fcntl.flock(candado, fcntl.LOCK_EX)
            uso = json.loads(ruta.read_text()) if ruta.exists() else {}
            usadas = int(uso.get("n", 0)) if uso.get("mes") == mes else 0
            if usadas >= tope:
                _TAVILY["apagado"] = True
                quien = "los cazadores" if alta else "la búsqueda nocturna y los precios (el resto queda para los cazadores)"
                avisar(f"Tavily: {quien} ya usaron {usadas} búsquedas este mes (tope {tope}); vuelve el día 1.")
                return False
            tmp = ruta.with_suffix(".tmp")
            tmp.write_text(json.dumps({"mes": mes, "n": usadas + 1}))
            os.replace(tmp, ruta)
            return True
    except Exception as e:  # noqa: BLE001
        # Sin contador no se sabe cuánto queda: mejor no gastar a ciegas.
        _TAVILY["apagado"] = True
        avisar(f"Tavily: no se pudo leer o guardar el contador {ruta} ({type(e).__name__}); revísalo o bórralo.")
        return False


def buscar_tavily(consulta: str, maximo: int, region: str, tiempo: str) -> list[dict] | None:
    """None = no se pudo usar Tavily (sin llave, sin créditos, caído): sigue el siguiente buscador.
    Una lista (aunque venga vacía) = Tavily respondió bien."""
    clave = os.environ.get("TAVILY_API_KEY", "").strip()
    if not clave or _TAVILY["apagado"]:
        return None
    cuerpo = {"query": consulta, "max_results": min(20, max(1, maximo)), "search_depth": "basic", "topic": "general"}
    pais = PAISES_TAVILY.get(region.split("-")[0].lower())
    if pais:
        cuerpo["country"] = pais
    if tiempo in ("d", "w", "m", "y"):
        cuerpo["time_range"] = {"d": "day", "w": "week", "m": "month", "y": "year"}[tiempo]
    req = urllib.request.Request(TAVILY_URL, data=json.dumps(cuerpo).encode(), headers={
        "Authorization": f"Bearer {clave}", "Content-Type": "application/json", "User-Agent": "hetna-prospectos"})
    for intento in range(2):
        if not tavily_reservar():
            return None
        try:
            with _SIN_REDIRECCION.open(req, timeout=30) as r:
                datos = json.loads(r.read().decode("utf-8", "ignore"))
        except urllib.error.HTTPError as e:
            if e.code in TAVILY_ERRORES:
                _TAVILY["apagado"] = True
                avisar(f"Buscador Tavily respondió {e.code}: {TAVILY_ERRORES[e.code]}.")
                return None
            if 400 <= e.code < 500 and e.code != 429:  # la consulta no le gustó: no sirve repetirla
                print(f"  … Tavily rechazó la consulta ({e.code}); se intenta con el siguiente buscador")
                return None
            print(f"  … Tavily respondió {e.code}")
        except Exception as e:  # noqa: BLE001
            print(f"  … Tavily falló ({type(e).__name__})")
        else:
            if not isinstance(datos, dict):
                print("  … Tavily mandó una respuesta rara; se intenta con el siguiente buscador")
                return None
            _TAVILY["fallas_seguidas"] = 0
            return [{"href": str(x["url"]), "title": str(x.get("title") or ""), "body": str(x.get("content") or "")}
                    for x in datos.get("results") or [] if isinstance(x, dict) and isinstance(x.get("url"), str) and x["url"]]
        if intento == 0:
            time.sleep(5)
    _TAVILY["fallas_seguidas"] = _TAVILY.get("fallas_seguidas", 0) + 1
    if _TAVILY["fallas_seguidas"] >= 3:  # caído: no perder minutos en cada consulta
        _TAVILY["apagado"] = True
        avisar("Buscador Tavily no respondió en 3 búsquedas seguidas; se dejó de usar en esta corrida.")
    else:
        print("  … Tavily no respondió; se intenta con el siguiente buscador")
    return None


def buscar_web(consulta: str, maximo: int, region: str = "mx-es", tiempo: str = "") -> list[dict]:
    """Resultados de búsqueda como [{href, title, body}].
    0) Tavily si hay TAVILY_API_KEY (plan gratis: 1,000 créditos al mes, búsqueda
       básica = 1 crédito). Es el buscador principal desde dic. 2026: a Brave se le
       acabó el saldo prepagado y la API de Google ya no acepta clientes nuevos.
    1) Brave Search API si hay BRAVE_API_KEY y le queda saldo (ya no da búsquedas
       gratis: responde 402); no bloquea como DuckDuckGo desde el VPS.
    2) Si no, ddgs probando varios motores (DuckDuckGo bloqueaba casi todo: DDGSException)."""
    res = buscar_tavily(consulta, maximo, region, tiempo)
    if res is not None:
        return res
    clave = os.environ.get("BRAVE_API_KEY", "").strip()
    if clave and not _BRAVE["apagado"]:
        pais = (region.split("-")[0] or "mx").upper()
        idioma = region.split("-")[1] if "-" in region else "es"
        params = {"q": consulta, "count": min(20, max(1, maximo)), "country": pais, "search_lang": idioma}
        if tiempo:  # d, w, m: Brave usa pd, pw, pm
            params["freshness"] = "p" + tiempo
        q = urllib.parse.urlencode(params)
        req = urllib.request.Request(f"{BRAVE_URL}?{q}", headers={"Accept": "application/json", "X-Subscription-Token": clave})
        for intento in range(3):
            try:
                with urllib.request.urlopen(req, timeout=20) as r:
                    datos = json.loads(r.read().decode("utf-8", "ignore"))
                time.sleep(1.1)  # límite del plan gratis: 1 por segundo
                return [{"href": x.get("url", ""), "title": x.get("title", ""), "body": x.get("description", "")}
                        for x in (datos.get("web") or {}).get("results", [])]
            except urllib.error.HTTPError as e:
                if e.code in BRAVE_ERRORES:  # no se arregla reintentando: se deja de usar en esta corrida
                    _BRAVE["apagado"] = True
                    avisar(f"Buscador Brave respondió {e.code}: {BRAVE_ERRORES[e.code]}.")
                    break
                print(f"  … Brave respondió {e.code}; reintento en {5 * (intento + 1)} s")
                time.sleep(5 * (intento + 1))
            except Exception as e:  # noqa: BLE001
                print(f"  … Brave falló ({type(e).__name__}); reintento en {5 * (intento + 1)} s")
                time.sleep(5 * (intento + 1))
        if not _BRAVE["apagado"]:
            print("  … Brave no respondió; se intenta con los buscadores gratis")
    try:
        from ddgs import DDGS
    except ImportError:
        from duckduckgo_search import DDGS
    fallaron_todos = True
    for motor in MOTORES_DDGS:
        try:
            with DDGS() as d:
                try:
                    res = list(d.text(consulta, region=region, max_results=maximo, backend=motor, timelimit=tiempo or None))
                except TypeError:  # versiones viejas sin "backend"
                    res = list(d.text(consulta, max_results=maximo))
            fallaron_todos = False  # el motor respondió, aunque sea sin resultados
            _GRATIS["caidas_seguidas"] = 0
            if res:
                return res
        except Exception as e:  # noqa: BLE001
            print(f"  … {motor} falló ({type(e).__name__})")
            time.sleep(4)
    if fallaron_todos:
        _GRATIS["caidas_seguidas"] += 1
    if _GRATIS["caidas_seguidas"] >= 5:
        avisar("Los buscadores gratis tampoco responden desde el servidor: las búsquedas salen vacías.")
    return []



# País por el contacto: los perfiles de Instagram/Facebook (y algunos sitios) que
# trae una búsqueda de "Hermosillo" pueden ser de Chile (+56) o de República
# Dominicana (809). Si el teléfono o el dominio del correo dicen otro país, manda eso.
LADAS = [("+593", "Ecuador"), ("+598", "Uruguay"), ("+595", "Paraguay"), ("+591", "Bolivia"), ("+502", "Guatemala"),
         ("+503", "El Salvador"), ("+504", "Honduras"), ("+505", "Nicaragua"), ("+506", "Costa Rica"), ("+507", "Panamá"),
         ("+52", "México"), ("+56", "Chile"), ("+57", "Colombia"), ("+51", "Perú"), ("+54", "Argentina"), ("+55", "Brasil"),
         ("+58", "Venezuela"), ("+53", "Cuba"), ("+34", "España"), ("+351", "Portugal"), ("+86", "China"), ("+886", "Taiwán"),
         ("+90", "Turquía"), ("+39", "Italia"), ("+49", "Alemania"), ("+91", "India"), ("+82", "Corea")]
DOMINIOS_PAIS = [(".com.mx", "México"), (".mx", "México"), (".cl", "Chile"), (".com.co", "Colombia"), (".com.pe", "Perú"),
                 (".pe", "Perú"), (".com.ar", "Argentina"), (".ar", "Argentina"), (".com.ec", "Ecuador"), (".ec", "Ecuador"),
                 (".com.gt", "Guatemala"), (".gt", "Guatemala"), (".cr", "Costa Rica"), (".com.sv", "El Salvador"),
                 (".hn", "Honduras"), (".com.pa", "Panamá"), (".com.do", "República Dominicana"), (".do", "República Dominicana"),
                 (".com.br", "Brasil"), (".br", "Brasil"), (".com.uy", "Uruguay"), (".uy", "Uruguay"), (".com.py", "Paraguay"),
                 (".py", "Paraguay"), (".bo", "Bolivia"), (".com.ve", "Venezuela"), (".ve", "Venezuela"), (".es", "España")]


# Portales, directorios y tiendas en línea que el buscador confunde con talleres:
# se reconocen por cómo se describen a sí mismos.
NO_TALLER_RE = re.compile(
    r"\b(marketplace|b2b|directorio de|encuentra (a )?los mejores|proveedores para la industria|"
    r"ecommerce|e-commerce|tienda en l[ií]nea de|miles de referencias|publica tus productos)\b", re.I)


# Giros que no son de CNC y que a veces salen en búsquedas como «grabado láser
# regalos» (26 nov 2026: INSA, uniformes y calzado; Promonova, artículos
# promocionales). Sólo descartan si la descripción no menciona nada de CNC.
OTRO_GIRO_RE = re.compile(
    r"\b(uniformes?|calzado|textil(es)?|ropa|art[ií]culos? promocionales|productos promocionales|"
    r"promocionales para empresas|seguros|inmobiliari[ao]|restaurante|abarrotes|farmacia)\b", re.I)


def no_es_empresa_cnc(c: dict) -> bool:
    """True si el sitio se describe como portal, directorio o tienda en línea, o es de otro giro."""
    texto = f"{c.get('empresa', '')} {c.get('productos_servicios', '')}"
    if NO_TALLER_RE.search(texto):
        return True
    bajo = texto.lower()
    return bool(OTRO_GIRO_RE.search(texto)) and not any(p in bajo for p in CNC_PALABRAS)


def pais_por_contacto(telefono: str = "", whatsapp: str = "", email: str = "", dominio: str = "", solo_mx: bool = False) -> str:
    """País que dicen el teléfono (lada internacional) o el dominio; "" si no se sabe."""
    for tel in (telefono, whatsapp):
        t = re.sub(r"[^0-9+]", "", str(tel or ""))
        if t.startswith("00"):
            t = "+" + t[2:]
        # Sin "+" pero con más de 10 dígitos: ya trae lada (56969659986)
        # (no si empieza con 1: un celular chino sin lada también tiene 11 dígitos y empieza con 1)
        if not t.startswith("+") and not t.startswith("1") and 11 <= len(t) <= 13:
            t = "+" + t
        if t.startswith("+1"):
            area = t[2:5]
            if area in ("809", "829", "849"):
                return "República Dominicana"
            if area in ("787", "939"):
                return "Puerto Rico"
            return "Estados Unidos"
        if t.startswith("+"):
            for lada, pais in LADAS:
                if t.startswith(lada):
                    return pais
        # 10 dígitos sin lada que empiezan con 809/829/849: República Dominicana
        if len(t) == 10 and t[:3] in ("809", "829", "849"):
            return "República Dominicana"
        # 10 dígitos que empiezan con 11: Buenos Aires (ningún número de México ni de
        # EE. UU. empieza con 1). 26 nov 2026: Regalaser salió como México.
        if len(t) == 10 and t.startswith("11"):
            return "Argentina"
    for d in (str(email or "").split("@")[-1].lower(), str(dominio or "").lower()):
        if not d or d.startswith(("ig-", "fb-")):
            continue
        # un proveedor extranjero puede tener sitio .es o .com.br: sólo .mx cambia su país
        for fin, pais in DOMINIOS_PAIS:
            if d.endswith(fin) and (not solo_mx or pais == "México"):
                return pais
    return ""


def buscar_sitios(consulta: str, maximo: int, cfg: dict) -> list[str]:
    """Busca sitios (Tavily, Brave o ddgs, ver buscar_web) SIN gastar tokens de la IA (antes
    se usaba SearchGraph, que se comía el límite diario de Groq sólo para listar URLs)."""
    resultados = buscar_web(consulta, maximo * 3)
    limpias, vistos = [], set()
    for r in resultados:
        u = r.get("href") or r.get("url") or ""
        if not u.startswith("http"):
            continue
        d = dominio_de(u)
        if d and d not in vistos and not any(x in d for x in NO_EMPRESA):
            vistos.add(d)
            limpias.append(f"https://{d}")
    return limpias[:maximo]


EMAIL_EN_TEXTO = re.compile(r"[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}", re.I)
TEL_RE = re.compile(r"(?:\+?\d[\d\s().-]{7,}\d)")
REDES = {"facebook": "facebook.com/", "instagram": "instagram.com/", "linkedin": "linkedin.com/",
         "youtube": "youtube.com/", "tiktok": "tiktok.com/@"}
CNC_PALABRAS = ("cnc", "maquinad", "mecanizad", "usinagem", "router", "láser", "laser", "plasma", "torno",
                "fresad", "fresas", "insertos", "machining", "machine shop", "troquel", "moldes", "mastercam", "g-code")
BASURA_MAIL = ("@empresa.com", "@dominio.com", "tudominio", "ejemplo", "@correo.com", "@email.com", "@mail.com", "yourdomain",
               "example.", "sentry", "wixpress", "domain.com", "email.com", ".png", ".jpg", ".webp", "@2x", "u003e")


# Títulos de página que no son el nombre de la empresa
NOMBRE_GENERICO_RE = re.compile(
    r"^(inicio|home|homepage|p[aá]gina (de )?inicio|p[aá]gina principal|bienvenid[oa]s?|welcome|index|"
    r"contacto|cont[aá]ctanos|nosotros|untitled|sin t[ií]tulo|default)\.?$", re.I)


def nombre_de_dominio(dom: str) -> str:
    """«riverastools.com» -> «Riverastools»."""
    base = str(dom or "").split(".")[0].replace("-", " ").strip()
    return base[:1].upper() + base[1:] if base else ""


def html_de(url: str) -> str:
    try:
        req = urllib.request.Request(url, headers={"User-Agent": UA})
        with urllib.request.urlopen(req, timeout=15) as r:
            if r.status >= 400:
                return ""
            return r.read(1_500_000).decode("utf-8", "ignore")
    except Exception:  # noqa: BLE001
        return ""


def extraer_rapido(url: str) -> dict:
    """Saca correo, teléfono, WhatsApp y redes del HTML con expresiones regulares.
    Gratis y rápido; la IA sólo se usa si aquí no aparece un correo."""
    paginas = [(url + ruta, html_de(url + ruta)) for ruta in ("", "/contacto", "/contact", "/contato")]
    paginas = [(u, h) for u, h in paginas if h]
    if not paginas:
        return {}
    todo = " ".join(h for _, h in paginas)
    bajo = todo.lower()
    fuertes = sum(1 for p in CNC_PALABRAS if p in bajo)
    out: dict = {"es_cnc": " cnc" in bajo or "cnc " in bajo or fuertes >= 3}
    dom = dominio_de(url)
    correos = [m.lower() for m in EMAIL_EN_TEXTO.findall(todo) if not any(b in m.lower() for b in BASURA_MAIL)]
    # Prefiere correos del propio dominio y genéricos (ventas@, contacto@, info@…)
    correos.sort(key=lambda c: (not c.endswith("@" + dom) and not c.endswith("." + dom),
                                not c.split("@")[0] in ("ventas", "contacto", "info", "sales", "contato", "vendas", "comercial")))
    if correos:
        out["email"] = correos[0]
        out["fuente_url"] = next((u for u, h in paginas if correos[0] in h.lower()), paginas[0][0])
    wa = re.search(r"wa\.me/(\d{8,15})|api\.whatsapp\.com/send\?phone=(\d{8,15})", todo)
    if wa:
        out["whatsapp"] = "+" + (wa.group(1) or wa.group(2))
    tel = re.search(r'href="tel:([^"]+)"', todo)
    if tel:
        out["telefono"] = tel.group(1).strip()
    for red, marca in REDES.items():
        # Sin $ { } ` : en sitios hechos con JavaScript se colaba código ("facebook.com/${id}`,")
        m = re.search(r'https?://(?:www\.|[a-z]{2}\.)?' + re.escape(marca) + r'[^"\'\s<>?#`${},]+', todo, re.I)
        if (m and not any(x in m.group(0) for x in ("sharer", "share?", "/plugins", "intent/"))
                and not m.group(0).endswith(marca) and not re.search(r"/tr/?$", m.group(0))):  # /tr = píxel de Facebook
            out[red] = m.group(0)
    t = re.search(r"<title[^>]*>(.*?)</title>", todo, re.I | re.S)
    if t:
        partes = [html_mod.unescape(x.strip()) for x in re.split(r"\s[|\-–—]\s", re.sub(r"\s+", " ", t.group(1)).strip()) if x.strip()]
        # «Inicio | Rivera's Tools»: el nombre es la otra parte del título, o el og:site_name,
        # o el dominio (26 nov 2026: riverastools.com quedó como «Inicio»)
        buenas = [x for x in partes if not NOMBRE_GENERICO_RE.match(x)]
        sitio = re.search(r'<meta[^>]+property="og:site_name"[^>]+content="([^"]{2,80})"', todo, re.I)
        nombre = buenas[0] if buenas else (html_mod.unescape(sitio.group(1).strip()) if sitio else nombre_de_dominio(dom))
        out["empresa"] = nombre[:80]
    d = re.search(r'<meta[^>]+name="description"[^>]+content="([^"]{10,300})"', todo, re.I)
    if d:
        out["productos_servicios"] = html_mod.unescape(d.group(1).strip()[:160])
    out.setdefault("fuente_url", paginas[0][0])
    return out


PROMPT_CONTACTO = """Extrae los datos de contacto de NEGOCIO publicados en este sitio.
Devuelve JSON con: empresa, tamano ("Pequeña"|"Mediana"|"Grande", estimado), estado, ciudad,
email (correo de la empresa tal cual aparece en la página; si no aparece literal deja ""),
telefono, whatsapp, facebook, instagram, linkedin, youtube, tiktok (URLs completas),
productos_servicios (frase corta), es_cnc (true si la empresa trabaja con CNC, maquinado,
router, láser, plasma, herramientas o cursos de CNC).
NUNCA inventes ni deduzcas correos. No incluyas datos personales privados."""


def extraer_contacto(url: str, cfg: dict) -> dict:
    from scrapegraphai.graphs import SmartScraperGraph

    for ruta in ("", "/contacto"):
        time.sleep(PAUSA_S)
        try:
            r = SmartScraperGraph(prompt=PROMPT_CONTACTO, source=url + ruta, config=cfg).run() or {}
        except Exception:
            continue
        r = r.get("content", r) if isinstance(r, dict) else {}
        if r.get("email") or r.get("telefono") or r.get("whatsapp"):
            r["fuente_url"] = url + ruta
            return r
    return {}


HECHAS = DATOS / "consultas_hechas.txt"
PAUSA_S = float(os.environ.get("PAUSA_S", "20"))  # segundos antes de cada uso de la IA
MAX_IA = int(os.environ.get("MAX_IA", "25"))       # usos de la IA por corrida (plan gratis de Groq)


# ── Perfiles de negocio en Instagram y Facebook ──────────────────────────────
# Muchos talleres chicos no tienen sitio web, sólo Instagram o Facebook. Aquí NO se
# entra a esas redes (piden sesión y sus reglas lo prohíben): sólo se lee lo que el
# buscador muestra públicamente de cada perfil (nombre y descripción). Se guarda
# únicamente si en esa descripción el negocio publica su correo o teléfono, y
# nunca se manda mensaje por la red: el contacto sigue siendo por correo o llamada.
REDES_BUSQUEDA = {"instagram": "instagram.com", "facebook": "facebook.com"}
NO_PERFIL = ("/p/", "/reel", "/explore", "/stories", "/groups/", "/events/", "/watch", "/photo", "/posts/",
             "/videos/", "/marketplace", "/share", "/hashtag", "/login", "/people/", "/public/", "/tv/")


def ciudad_de(consulta: str) -> str:
    plan = json.loads((AQUI / "plan_busqueda.json").read_text(encoding="utf-8"))
    for info in plan["ciudades"].values():
        for c in info["lista"]:
            if consulta.endswith(c):
                return c
    return ""


def buscar_perfiles(consulta: str, red: str, maximo: int) -> list[dict]:
    resultados = buscar_web(f"site:{REDES_BUSQUEDA[red]} {consulta}", maximo * 3)
    if not resultados:
        print(f"  … búsqueda en {red} sin resultados")
        return []
    out = []
    for r in resultados:
        url = (r.get("href") or r.get("url") or "").split("?")[0].rstrip("/")
        m = re.match(r"https?://(?:[a-z]{2,3}\.|www\.|m\.)?(instagram|facebook)\.com/([A-Za-z0-9._-]{3,60})$", url)
        if not m or any(x in url for x in NO_PERFIL):
            continue
        red_url, usuario = m.group(1), m.group(2).lower()
        if usuario in ("pages", "profile.php", "groups", "home"):
            continue
        titulo = html_mod.unescape(r.get("title") or "")
        texto = html_mod.unescape(f"{titulo} {r.get('body') or ''}")
        if not any(w in texto.lower() for w in CNC_PALABRAS):
            continue
        email = next((e.lower() for e in EMAIL_EN_TEXTO.findall(texto)
                      if EMAIL_RE.match(e) and not any(b in e.lower() for b in BASURA_MAIL)), "")
        tel = next((t.strip() for t in TEL_RE.findall(texto) if 10 <= len(re.sub(r"\D", "", t)) <= 13), "")
        if not email and not tel:
            continue
        nombre = re.split(r"\s+[(•|·-]\s*|\s+\(@", titulo)[0].strip() or usuario
        out.append({
            "empresa": nombre[:90], "email": email, "telefono": tel, "whatsapp": "",
            red_url: f"https://www.{red_url}.com/{usuario}",
            "productos_servicios": re.sub(r"\s+", " ", r.get("body") or "")[:200],
            "fuente_url": url, "web": url,
            "dominio": f"{'ig' if red_url == 'instagram' else 'fb'}-{usuario}",
            "es_cnc": True,
            "_texto": texto.lower(),
        })
        if len(out) >= maximo:
            break
    return out


def leer_consultas(archivo: Path) -> list[tuple[str, str, str, str]]:
    out = []
    for linea in archivo.read_text(encoding="utf-8").splitlines():
        if linea.strip() and not linea.startswith("#"):
            out.append(tuple(p.strip() for p in linea.split("|", 3)))
    return out


def plan_auto(n: int) -> list[tuple[str, str, str, str]]:
    """Siguientes N búsquedas del plan que aún no se hacen en esta vuelta."""
    plan = json.loads((AQUI / "plan_busqueda.json").read_text(encoding="utf-8"))
    todas = []
    for pais, info in plan["ciudades"].items():
        # "segmentos" elige otra lista de búsquedas (p. ej. en_export para proveedores
        # extranjeros) sin cambiar el idioma del correo; el país se guarda sin "(export)".
        lista = plan["segmentos"][info.get("segmentos", info["idioma"])]
        nombre = pais.replace(" (export)", "")
        for ciudad in info["lista"]:
            for tipo, plantilla in lista:
                todas.append((nombre, tipo, info["idioma"], plantilla.format(ciudad=ciudad)))
    hechas = set(HECHAS.read_text(encoding="utf-8").splitlines()) if HECHAS.exists() else set()
    pendientes = [c for c in todas if c[3] not in hechas]
    if not pendientes:  # vuelta completa: empieza otra (los sitios ya vistos se saltan)
        print(f"Vuelta completa de {len(todas)} búsquedas; empieza una nueva.")
        HECHAS.unlink(missing_ok=True)
        pendientes = todas
    # La cuarta parte de la tanda va a proveedores extranjeros para que no esperen
    # semanas detrás de todas las ciudades de México y Latinoamérica.
    extranjeros = [c for c in pendientes if c[1] == "Proveedor extranjero"]
    resto = [c for c in pendientes if c[1] != "Proveedor extranjero"]
    cupo = min(len(extranjeros), max(1, n // 4)) if extranjeros else 0
    hoy = extranjeros[:cupo] + resto[: n - cupo]
    if len(hoy) < n:
        hoy += extranjeros[cupo : cupo + n - len(hoy)]
    print(f"Plan: {len(todas)} búsquedas, faltan {len(pendientes)} en esta vuelta; hoy {len(hoy)} ({cupo} de proveedores extranjeros).")
    return hoy


def marcar_hecha(consulta: str) -> None:
    with HECHAS.open("a", encoding="utf-8") as f:
        f.write(consulta + "\n")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--consultas", default=str(AQUI / "consultas.txt"))
    ap.add_argument("--max-por-consulta", type=int, default=10)
    ap.add_argument("--enviar", metavar="URL", help="webhook 'Importar prospectos' de n8n: manda lo nuevo a la hoja (n8n quita duplicados)")
    ap.add_argument("--solo-enviar", action="store_true", help="no busca; reenvía todo datos/nuevos.jsonl a n8n (n8n quita duplicados)")
    ap.add_argument("--auto", type=int, metavar="N", help="toma las siguientes N búsquedas de plan_busqueda.json (rota sola; al terminar todas vuelve a empezar)")
    args = ap.parse_args()

    cfg = {} if args.solo_enviar else config_llm()
    DATOS.mkdir(exist_ok=True)
    vistos = ya_vistos()
    nuevos = 0
    lote: list[dict] = []
    usos_ia = 0

    consultas = [] if args.solo_enviar else (plan_auto(args.auto) if args.auto else leer_consultas(Path(args.consultas)))
    for pais, tipo, idioma, consulta in consultas:
        print(f"\n🔎 {consulta}")
        time.sleep(float(os.environ.get("PAUSA_BUSQUEDA_S", "15")))
        try:
            sitios = buscar_sitios(consulta, args.max_por_consulta, cfg)
        except Exception as e:  # noqa: BLE001
            print(f"  ✖ la búsqueda falló: {type(e).__name__}: {str(e)[:200]}")
            if "401" in str(e) or "Authentication" in type(e).__name__:
                sys.exit("La llave de la IA fue rechazada (401): revisa LLM_API_KEY en .env")
            continue
        for url in sitios:
            dom = dominio_de(url)
            if dom in vistos:
                continue
            c = extraer_rapido(url)
            if c and not c.get("email") and c.get("es_cnc") and usos_ia < MAX_IA:
                usos_ia += 1
                try:
                    ia = extraer_contacto(url, cfg)
                    ia = ia if isinstance(ia, dict) else {}
                    c = {**ia, **{k: v for k, v in c.items() if v}} if ia else c
                    if ia.get("email"):
                        c["email"], c["fuente_url"] = ia["email"], ia.get("fuente_url", c.get("fuente_url"))
                except Exception as e:  # noqa: BLE001
                    print(f"  ✖ IA en {dom}: {type(e).__name__}")
            if not c or not c.get("es_cnc"):
                continue
            email = (c.get("email") or "").strip().lower()
            if email and (not EMAIL_RE.match(email) or email not in texto_pagina(c["fuente_url"])):
                email = ""  # no aparece literal en la página: se descarta
            if email in vistos:
                continue
            if no_es_empresa_cnc(c):
                continue
            fila = {k: str(c.get(k) or "").strip() for k in CAMPOS}
            fila.update(tipo=tipo, pais=pais, idioma=idioma, web=url, dominio=dom, email=email,
                        segmento=consulta, fuente_url=c["fuente_url"])
            real = pais_por_contacto(fila["telefono"], fila["whatsapp"], email, dom, solo_mx=tipo == "Proveedor extranjero")
            if real and real != pais:
                fila.update(pais=real, ciudad="", estado="")
                # Un «proveedor extranjero» que resulta ser de México es un proveedor local
                if real == "México" and tipo == "Proveedor extranjero":
                    fila.update(tipo="Proveedor", idioma="es")
            with SALIDA.open("a", encoding="utf-8") as f:
                f.write(json.dumps(fila, ensure_ascii=False) + "\n")
            vistos.update({dom, email} - {""})
            nuevos += 1
            lote.append(fila)
            print(f"  ✔ {fila['empresa'] or dom}  {email or fila['telefono']}")
        # Perfiles de negocio en Instagram y Facebook (sólo los que publican contacto)
        if idioma in ("es", "pt") and os.environ.get("REDES_SOCIALES", "1") != "0":
            ciudad = ciudad_de(consulta)
            for red in REDES_BUSQUEDA:
                time.sleep(float(os.environ.get("PAUSA_BUSQUEDA_S", "15")))
                for c in buscar_perfiles(consulta, red, max(3, args.max_por_consulta // 2)):
                    dom, email = c["dominio"], c["email"]
                    if dom in vistos or (email and email in vistos):
                        continue
                    if no_es_empresa_cnc(c):
                        continue
                    fila = {k: str(c.get(k) or "").strip() for k in CAMPOS}
                    # La ciudad de la búsqueda sólo se pone si el perfil la menciona: el buscador
                    # también trae negocios de otras ciudades y saldrían mal en el mapa.
                    en_texto = ciudad and ciudad.lower().split(" ")[0] in c.get("_texto", "")
                    fila.update(tipo=tipo, pais=pais, idioma=idioma, ciudad=ciudad if en_texto else "", segmento=consulta)
                    real = pais_por_contacto(fila["telefono"], fila["whatsapp"], email, dom)
                    if real and real != pais:
                        fila.update(pais=real, ciudad="", estado="")
                    with SALIDA.open("a", encoding="utf-8") as f:
                        f.write(json.dumps(fila, ensure_ascii=False) + "\n")
                    vistos.update({dom, email} - {""})
                    nuevos += 1
                    lote.append(fila)
                    print(f"  ✔ [{red}] {fila['empresa']}  {email or fila['telefono']}")
        if args.auto:
            marcar_hecha(consulta)

    print(f"\n{nuevos} prospectos nuevos → {SALIDA}  ({date.today()})")
    if args.solo_enviar and SALIDA.exists():
        lote = [json.loads(l) for l in SALIDA.read_text(encoding="utf-8").splitlines() if l.strip()]
    if args.enviar and lote:
        lista = []
        for p in lote:  # última limpieza (también para lo guardado por versiones anteriores)
            p = dict(p)
            dom = (p.get("dominio") or "").lower()
            if not dom or any(x in dom for x in NO_EMPRESA):
                continue
            em = (p.get("email") or "").lower()
            if em and (not EMAIL_RE.match(em) or any(b in em for b in BASURA_MAIL)):
                p["email"] = ""
            p["empresa"] = html_mod.unescape(p.get("empresa") or "").strip() or dom
            lista.append(p)
        for p in lista:
            p["id"] = p.get("dominio", "")
            p["region"] = p.pop("estado", "")
        req = urllib.request.Request(args.enviar, data=json.dumps({"prospectos": lista}).encode(),
                                     headers={"Content-Type": "application/json", "User-Agent": UA,
                                          **({"x-hetna-token": os.environ["N8N_REDES_TOKEN"]} if os.environ.get("N8N_REDES_TOKEN") else {})}, method="POST")
        with urllib.request.urlopen(req, timeout=60) as r:
            print(f"Enviados {len(lista)} a n8n ({r.status}); n8n agrega sólo los que no estén en la hoja.")


if __name__ == "__main__":
    main()
