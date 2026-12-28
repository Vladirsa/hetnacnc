"""Convierte la grabación en video con voz: python armar.py <carpeta> <salida.mp4> <carpeta de la voz>

Entrega: MP4 1920×1080 (H.264 + AAC), subtítulos .srt y capítulos .txt para YouTube.
"""
import json, math, os, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import soundfile as sf

G, SAL, VOZ = Path(sys.argv[1]), Path(sys.argv[2]), Path(sys.argv[3])
FUENTES = Path(__file__).resolve().parents[2] / "packages/api/assets/fonts"
FPS, W, H, BARRA = 25, 1920, 1080, 132
MARINO, NARANJA, BLANCO = (20, 32, 51), (255, 106, 26), (255, 255, 255)
PW, PH = 1600, 790  # pantalla grabada
LIMPIO = bool(os.environ.get("LIMPIO"))  # sin ligas ni marca en pantalla
f = lambda n, t: ImageFont.truetype(str(FUENTES / n), t)

# Cómo se dicen en voz alta las siglas (los subtítulos conservan la sigla).
DICHO = [(r"hetnacnc\.com", "jetna ce ene ce punto com"), (r"HETNA", "Jetna"), (r"\bCNC\b", "ce ene ce"),
         (r"\bDXF\b", "de equis efe"), (r"\bSVG\b", "ese ve ge"), (r"\bSTL\b", "ese te ele"), (r"\bSTEP\b", "estep"),
         (r"\bPDF\b", "pe de efe"), (r"\bMDF\b", "eme de efe"), (r"\bLightBurn\b", "láit bern"),
         (r"\bCAM\b", "cam"), (r"\bcódigo G\b", "código ge"), (r"\bWhatsApp\b", "guátsap"), (r"\bRPM\b", "erre pe eme"),
         (r"\brouter(s?)\b", r"ráuter\1"), (r"\b3D\b", "tres de"), (r"\b2D\b", "dos de"), (r"\bcódigo QR\b", "código cu erre"),
         (r"\bLED\b", "led"), (r"\bIllustrator\b", "ilustréitor"), (r"\bOXXO\b", "Oxo"), (r"\bIA\b", "i a"), (r"\bmm\b", "milímetros")]


def dicho(t):
    for a, b in DICHO:
        t = re.sub(a, b, t)
    return t


def hablar(textos, vel=1.03):
    from kokoro_onnx import Kokoro
    k = Kokoro(str(VOZ / "model.onnx"), str(VOZ / "voces.npz"))
    r = []
    for t in textos:
        a, sr = k.create(dicho(t), voice="em_alex", speed=vel, lang="es-419")
        # Si el modelo devuelve silencio o se salta palabras, no se publica un video mudo.
        if len(a) / sr < len(t) * 0.035 or not np.isfinite(a).all() or abs(a).max() < 0.05:
            sys.exit(f"voz incompleta: {t[:60]}")
        r.append(a.astype(np.float32))
    return r, sr


suave = lambda k: k * k * (3 - 2 * k)


def lineas(d, texto, fuente, ancho):
    r, x = [], ""
    for p in texto.split():
        if d.textlength((x + " " + p).strip(), font=fuente) > ancho and x:
            r.append(x); x = p
        else:
            x = (x + " " + p).strip()
    return r + [x]


def cursor_img():
    e = 4
    im = Image.new("RGBA", (44 * e, 60 * e), (0, 0, 0, 0))
    pts = [(4, 3), (4, 42), (14, 33), (21, 50), (29, 47), (22, 30), (36, 30)]
    ImageDraw.Draw(im).polygon([(x * e, y * e) for x, y in pts], fill=(255, 255, 255, 255), outline=(20, 32, 51, 255), width=3 * e)
    return im.resize((66, 90), Image.LANCZOS)


CURSOR = cursor_img()


def barra(n, total, titulo, derecha="hetnacnc.com"):
    im = Image.new("RGB", (W, BARRA), MARINO)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 0, 132, BARRA), fill=NARANJA)
    d.text((66, 66), str(n), font=f("Anton-Regular.ttf", 84), fill=BLANCO, anchor="mm")
    t = 66
    while d.textlength(titulo.upper(), font=f("Anton-Regular.ttf", t)) > 1230:
        t -= 2
    d.text((172, 62), titulo.upper(), font=f("Anton-Regular.ttf", t), fill=BLANCO, anchor="lm")
    d.text((W - 44, 62), derecha, font=f("Archivo-800.ttf", 40), fill=(255, 178, 122), anchor="rm")
    d.rectangle((0, BARRA - 8, W, BARRA), fill=(44, 60, 86))
    d.rectangle((0, BARRA - 8, int(W * n / total), BARRA), fill=NARANJA)
    return im


def tarjeta_final(ruta, cierre):
    im = Image.new("RGB", (W, H), MARINO)
    d = ImageDraw.Draw(im)
    for x in range(0, W, 60):
        d.line((x, 0, x, H), fill=(28, 42, 65))
    for y in range(0, H, 60):
        d.line((0, y, W, y), fill=(28, 42, 65))
    d.rectangle((0, 0, 28, H), fill=NARANJA)
    if LIMPIO:
        d.text((W // 2, H // 2), cierre, font=f("Anton-Regular.ttf", 130), fill=BLANCO, anchor="mm")
        return im
    d.text((W // 2, 170), cierre, font=f("Anton-Regular.ttf", 130), fill=BLANCO, anchor="mm")
    u = f"hetnacnc.com/mx/{ruta}" if len(ruta) < 34 else "hetnacnc.com"
    t = f("Archivo-900.ttf", 58)
    a = d.textlength(u, font=t) / 2 + 50
    d.rounded_rectangle((W / 2 - a, 270, W / 2 + a, 372), 51, fill=NARANJA)
    d.text((W // 2, 320), u, font=t, fill=BLANCO, anchor="mm")
    # Espacio libre para el video sugerido y el botón de suscripción de YouTube.
    d.text((W // 2, 1010), "Suscríbete · tutoriales gratis para tu taller", font=f("Archivo-800.ttf", 40), fill=(190, 201, 219), anchor="mm")
    return im


def main():
    datos = json.loads((G / "escenas.json").read_text())
    esc = datos["escenas"]
    voces, sr = hablar([e["voz"] for e in esc])
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-pix_fmt", "yuv420p", "-threads", "2", str(SAL) + ".v.mp4"], stdin=subprocess.PIPE)
    pasos = [e for e in esc if not e["tarjeta"]]
    fotos, orden = {}, []

    def foto(n):
        if n not in fotos:
            fotos[n] = Image.open(G / n).convert("RGB"); orden.append(n)
            if len(orden) > 4:
                fotos.pop(orden.pop(0))
        return fotos[n]

    audio, srt, caps, t0 = [], [], [], 0.0
    cur, cam, img = [800.0, 500.0], [800.0, 395.0, 1.0], None
    n = 0
    for e, v in zip(esc, voces):
        dv = len(v) / sr
        dur = dv + (0.9 if e["tarjeta"] else 0.55)
        if e["tarjeta"] == "final":
            dur = max(dur, dv + 6)
        linea = []  # (inicio, tipo, datos, duración)
        if not e["tarjeta"]:
            n += 1
            FIJO = {"cursor": 0.6, "clic": 0.3, "foco": 0.35}
            fijo = sum(x.get("d", FIJO.get(x["t"], 0)) for x in e["eventos"])
            peso = sum(x["peso"] for x in e["eventos"] if x["t"] == "espera")
            libre = max(dur - fijo, 0.35 * peso)
            t = 0.0
            for x in e["eventos"]:
                d = x["peso"] / peso * libre if x["t"] == "espera" else x.get("d", FIJO.get(x["t"], 0))
                linea.append((t, x, d)); t += d
            dur = max(dur, t)
            marco = barra(n, len(pasos), e["titulo"], "Datos de ejemplo" if datos.get("ejemplo") else "" if LIMPIO else "hetnacnc.com")
        cuadros = round(dur * FPS)
        dur = cuadros / FPS
        a = np.zeros(round(dur * sr), np.float32); m = v[: len(a) - int(0.12 * sr)]
        a[int(0.12 * sr): int(0.12 * sr) + len(m)] = m
        audio.append(a)
        # Subtítulos: una frase por bloque, repartida según su largo.
        fr = re.findall(r"[^.?!]+[.?!]+(?!\w)(?:\s|$)|[^.?!]+(?:\.\w+)*[^.?!]*[.?!]?", e["voz"])
        fr = [x.strip() for x in fr if x.strip()]
        tot, tt = sum(map(len, fr)), t0 + 0.12
        for x in fr:
            dd = dv * len(x) / tot; srt.append((tt, tt + dd, x)); tt += dd
        caps.append((t0, "Introducción" if e["tarjeta"] == "inicio" else "Pruébalo gratis" if e["tarjeta"] else e["titulo"]))
        if e["tarjeta"]:
            base = Image.open(G / "miniatura.png").convert("RGB").resize((W, H), Image.LANCZOS) if e["tarjeta"] == "inicio" else tarjeta_final(datos["ruta"], (datos["mini"].get("cierre") or "Pruébalo gratis").upper())
            for i in range(cuadros):
                if e["tarjeta"] == "inicio":
                    z = 1 + 0.06 * i / cuadros
                    w, h = W / z, H / z
                    q = base.resize((W, H), Image.BILINEAR, box=((W - w) / 2, (H - h) / 2, (W + w) / 2, (H + h) / 2)).tobytes()
                elif i == 0:
                    q = base.tobytes()
                ff.stdin.write(q)
        else:
            i_ev, animo, ondas, previo, q = 0, [], [], None, None
            for i in range(cuadros):
                t = i / FPS
                while i_ev < len(linea) and linea[i_ev][0] <= t + 1e-6:
                    ti, x, d = linea[i_ev]; i_ev += 1
                    if x["t"] == "foto":
                        img = x["img"]
                    elif x["t"] == "cursor":
                        animo.append(["cur", ti, d, list(cur), [x["x"], x["y"]]])
                    elif x["t"] == "clic":
                        ondas.append(ti)
                    elif x["t"] == "foco":
                        z = x["z"]; mx, my = PW / z / 2, PH / z / 2
                        meta = [min(max(x["x"], mx), PW - mx), min(max(x["y"], my), PH - my), z]
                        animo = [y for y in animo if y[0] != "cam"]
                        if x.get("corte"):
                            cam[:] = meta
                        else:
                            animo.append(["cam", ti, 0.9, list(cam), meta])
                for y in list(animo):
                    k = suave(min(1, (t - y[1]) / y[2])) if y[2] else 1
                    dst = cur if y[0] == "cur" else cam
                    dst[:] = [p + (r - p) * k for p, r in zip(y[3], y[4])]
                    if k >= 1:
                        animo.remove(y)
                ondas = [o for o in ondas if t - o < 0.5]
                estado = (img, tuple(cur), tuple(cam), t if ondas else 0)
                if estado != previo:
                    F = foto(img); s = F.width / PW
                    w, h = PW / cam[2], PH / cam[2]
                    x0, y0 = cam[0] - w / 2, cam[1] - h / 2
                    pag = F.resize((W, H - BARRA), Image.BILINEAR if animo else Image.LANCZOS, box=(max(0, x0 * s), max(0, y0 * s), min(F.width, (x0 + w) * s), min(F.height, (y0 + h) * s)))
                    cx, cy = (cur[0] - x0) * W / w, (cur[1] - y0) * (H - BARRA) / h
                    if ondas:
                        capa = Image.new("RGBA", pag.size, (0, 0, 0, 0)); d = ImageDraw.Draw(capa)
                        for o in ondas:
                            k = (t - o) / 0.5; r = 18 + 62 * k
                            d.ellipse((cx - r, cy - r, cx + r, cy + r), outline=NARANJA + (int(255 * (1 - k)),), width=9)
                        pag.paste(capa, (0, 0), capa)
                    pag.paste(CURSOR, (int(cx) - 6, int(cy) - 5), CURSOR)
                    cu = Image.new("RGB", (W, H)); cu.paste(marco, (0, 0)); cu.paste(pag, (0, BARRA))
                    q = cu.tobytes(); previo = estado
                ff.stdin.write(q)
        t0 += dur
    ff.stdin.close()
    if ff.wait():
        sys.exit("falló ffmpeg")
    sf.write(str(SAL) + ".wav", np.concatenate(audio), sr)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(SAL) + ".v.mp4", "-i", str(SAL) + ".wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                    "-af", "highpass=f=70,loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(SAL)], check=True)
    for x in (".v.mp4", ".wav"):
        Path(str(SAL) + x).unlink()
    h = lambda s: f"{int(s // 3600):02}:{int(s % 3600 // 60):02}:{int(s % 60):02},{int(s * 1000 % 1000):03}"
    SAL.with_suffix(".srt").write_text("\n".join(f"{i}\n{h(a)} --> {h(b)}\n{x}\n" for i, (a, b, x) in enumerate(srt, 1)))
    # YouTube pide que el primer capítulo empiece en 0:00 y que cada uno dure 10 s o más.
    juntos = []
    for a, x in caps:
        if not juntos or a - juntos[-1][0] >= 10:
            juntos.append((a, x))
    if len(juntos) > 1 and t0 - juntos[-1][0] < 10:
        juntos.pop()
    SAL.with_suffix(".capitulos.txt").write_text("\n".join(f"{int(a // 60)}:{int(a % 60):02} {x}" for a, x in juntos) + "\n")
    print(f"{SAL.name}: {t0:.1f} s")


if __name__ == "__main__":
    main()
