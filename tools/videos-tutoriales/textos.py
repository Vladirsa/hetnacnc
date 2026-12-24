"""Escribe el texto de YouTube de cada video y el calendario.

    python3 textos.py <carpeta con g-*/ y sal/> <salida.md> <primer lunes AAAA-MM-DD>
"""
import datetime as dt
import json
import sys
from pathlib import Path

DIR, SALIDA, INICIO = Path(sys.argv[1]), Path(sys.argv[2]), dt.date.fromisoformat(sys.argv[3])
# Orden de publicación: primero lo que ya se busca en Google, luego temporada, luego el resto.
ORDEN = """que-usar letreros calculadora
corazon-nombres cajas panel-precios
torno llaveros vectorizador
une-tu-taller calculadora-laser rompecabezas
cam-2d relojes panel-cotizacion
grabado-foto simulador muebles
pruebas-maquina conseguir-trabajos anidado
celosias numero-casa panel-cotizar
convertidor planos-muebles letras-3d
codigo-qr desarrollo-lamina app-cotizador
cortadores relieve panel-publicar
multicapa empaques engranes
organizador modelos-3d como-piden
partir moldes panel-saldo
licitaciones""".split()
MESES = "ene feb mar abr may jun jul ago sep oct nov dic".split()

fecha = lambda i: INICIO + dt.timedelta(days=7 * (i // 3) + (0, 2, 4)[i % 3])
hay = {p.parent.name[2:] for p in DIR.glob("g-*/escenas.json")}
faltan, sobran = hay - set(ORDEN), set(ORDEN) - hay
if faltan or sobran:
    sys.exit(f"ORDEN no coincide con los videos. Sin orden: {faltan}. Sin video: {sobran}")

partes, tabla = [], []
for i, v in enumerate(ORDEN):
    d = json.loads((DIR / f"g-{v}" / "escenas.json").read_text())
    vid, liga, f = d["video"], f"https://hetnacnc.com/mx/{d['ruta']}", fecha(i)
    dia = f"{('lun', 'mié', 'vie')[i % 3]} {f.day} {MESES[f.month - 1]}"
    assert len(vid["titulo"]) <= 100, v
    n = f"{i + 1:02}-{v}"  # nombre del archivo que se entrega
    caps = (DIR / "sal" / f"{v}.capitulos.txt").read_text().strip()
    ejemplo = "\nLos datos que se ven en pantalla son de ejemplo." if d.get("ejemplo") else ""
    tabla.append(f"| {i + 1} | {dia} | {' '.join(d['mini']['texto']).replace('- ', '')} | {vid['para']} | `{n}.mp4` |")
    partes.append(f"""## {i + 1}. {dia} · `{n}.mp4`

**Título:** {vid['titulo']}

**Descripción:**

```text
{d['escenas'][0]['voz']}

👉 Entra aquí: {liga}?utm_source=youtube&utm_medium=video&utm_campaign={v}

{caps}

Para: {vid['para']}.{ejemplo}
¿Tienes taller? Regístralo gratis: https://hetnacnc.com/mx/talleres/unete
```

**Etiquetas:** {vid['etiquetas']}

**Miniatura:** `{n}.jpg` · **Subtítulos:** `{n}.srt`
""")
SALIDA.write_text("# Textos de YouTube, listos para copiar\n\n| # | Día | Miniatura | Para quién | Archivo |\n|---|---|---|---|---|\n" + "\n".join(tabla) + "\n\n" + "\n".join(partes))
print(len(ORDEN), "videos;", fecha(0), "a", fecha(len(ORDEN) - 1))
