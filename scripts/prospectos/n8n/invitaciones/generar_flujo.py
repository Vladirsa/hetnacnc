#!/usr/bin/env python3
"""Arma flujo.sdk.js del flujo «HETNA - Invitar talleres con un trabajo real».

Reutiliza contactos/comun.js (teléfonos, fichas, marcas de notas, perfiles) y la
tabla de estados vecinos de packages/api/src/lib/estado-mx.ts.
Uso: python3 generar_flujo.py  -> flujo.sdk.js (flujo completo) y nodo.js (sólo el nodo «Elegir a quién invitar»)
"""
import json
import re
from pathlib import Path

AQUI = Path(__file__).resolve().parent
RAIZ = AQUI.parents[3]


def vecinos() -> str:
    ts = (RAIZ / "packages/api/src/lib/estado-mx.ts").read_text(encoding="utf-8")
    cuerpo = re.search(r"VECINOS_MX: Record<string, string\[\]> = \{(.*?)\n\}", ts, re.S).group(1)
    tabla = {m[0]: re.findall(r'"([^"]+)"', m[1]) for m in re.findall(r'"([^"]+)": \[(.*?)\]', cuerpo)}
    assert len(tabla) == 32, len(tabla)
    return json.dumps(tabla, ensure_ascii=False)


def plantilla(texto: str) -> str:
    return "`" + texto.replace("\\", "\\\\").replace("`", "\\`").replace("${", "\\${") + "`"


comun = (AQUI.parent / "contactos/comun.js").read_text(encoding="utf-8")
# Los mensajes genéricos de contacto directo no se usan aquí (son la mitad del archivo)
comun = comun[: comun.index("const NOMBRE_PERFIL")] + comun[comun.index("const wa =") :]
nodo = comun + "\n" + (AQUI / "invitar.js").read_text(encoding="utf-8").replace("__VECINOS__", vecinos())
# En n8n va sin los renglones de comentario: la explicación vive en el repositorio
nodo = "\n".join(l for l in nodo.split("\n") if l.strip() and not l.strip().startswith("//"))
(AQUI / "nodo.js").write_text(nodo, encoding="utf-8")
t = (AQUI / "flujo.template.js").read_text(encoding="utf-8").replace("__JS_INVITAR__", plantilla(nodo))
assert "__JS_" not in t
(AQUI / "flujo.sdk.js").write_text(t, encoding="utf-8")
print("ok", len(t))
