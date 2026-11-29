#!/usr/bin/env python3
"""Arma flujo.sdk.js del flujo «Prospectos HETNA - Contacto directo (WhatsApp y llamadas)».

Los nodos Code viven en esta carpeta (comun.js se pega al inicio de cada uno) y
la página de la ficha en ficha.html. El código de cada nodo va en una plantilla
de JS (el SDK de n8n no admite .join ni métodos de cadena) con las barras
invertidas escapadas; la página va dentro del nodo como arreglo de renglones.
"""
import json
from pathlib import Path

AQUI = Path(__file__).resolve().parent
lee = lambda n: (AQUI / n).read_text(encoding="utf-8")


def renglones(texto: str) -> str:
    """Para dentro de un nodo Code: arreglo de cadenas de JS, una por renglón, unido con saltos de línea."""
    lineas = texto.split("\n")
    return "[\n" + "".join("  " + json.dumps(l, ensure_ascii=False) + ",\n" for l in lineas) + "].join('\\n')"


def plantilla(texto: str) -> str:
    """Para el código del SDK (que no admite .join ni métodos de cadena): una plantilla de JS."""
    return "`" + texto.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${") + "`"


comun = lee("comun.js")
pagina = "const PAGINA = " + renglones(lee("ficha.html")) + ";\n"
t = lee("flujo.template.js")
t = t.replace("__JS_LISTA__", plantilla(comun + "\n" + lee("armar_lista.js")))
t = t.replace("__JS_RESOLVER__", plantilla(comun + "\n" + pagina + lee("resolver.js")))
assert "__JS_" not in t
(AQUI / "flujo.sdk.js").write_text(t, encoding="utf-8")
print("ok", len(t), "renglones", t.count("\n"), "más largo", max(len(l) for l in t.split("\n")))
