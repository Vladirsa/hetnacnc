"""Video vertical (1080×1920) con voz, subtítulos grandes y música propia.

python armar-corto.py <carpeta> <salida.mp4> <carpeta de la voz> <pista.wav>

«estudio»: el dibujo se centra y se agranda solo, y abajo va el control que se está tocando.
«celular»: la página como se ve en el teléfono. Todo lo importante queda lejos de las
orillas que tapan los botones de Shorts, Reels y TikTok.
"""
import json, math, re, subprocess, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageOps
import soundfile as sf
sys.path.insert(0, str(Path(__file__).parent))
from armar import CURSOR, MARINO, NARANJA, BLANCO, f, hablar, G, SAL
from musica import poner

W, H, FPS = 1080, 1920, 30
AMARILLO = (255, 198, 41)
D = json.loads((G / "escenas.json").read_text())
ESTUDIO = D["corto"] == "estudio"
PW, PH = (1280, 1100) if ESTUDIO else (500, 672)
MENU = D.get("menu", 110)  # celular: alto del menú fijo, que no se muestra
VISTA = (40, 350, 1000, 770) if ESTUDIO else (40, 350, 1000, 1000)  # x, y, ancho, alto
CONTROL = (40, 1330, 1000, 290)
SUB = 1225 if ESTUDIO else 1450
LIENZO = tuple(D.get("lienzo") or (334, 268, 974, 1096))  # zona del dibujo en la pantalla grabada

COLUMNAS = D.get("columnas") or [[4, 320], [982, 1278]]  # dónde están los controles


def columna(x):
    c = next((c for c in COLUMNAS if c[0] <= x <= c[1]), None)
    return c or [min(max(x - 160, 0), PW - 320), min(max(x + 160, 320), PW)]


def fondo():
    im = Image.new("RGB", (W, H), MARINO)
    d = ImageDraw.Draw(im)
    for x in range(0, W, 60):
        d.line((x, 0, x, H), fill=(28, 42, 65))
    for y in range(0, H, 60):
        d.line((0, y, W, y), fill=(28, 42, 65))
    y = 206
    for i, t in enumerate(D["mini"]["texto"]):
        c = 116
        while d.textlength(t.upper(), font=f("Anton-Regular.ttf", c)) > 980:
            c -= 2
        d.text((W // 2, y), t.upper(), font=f("Anton-Regular.ttf", c), fill=NARANJA if i == D["mini"]["resalta"] else BLANCO, anchor="ms")
        y += 128
    u = f("Archivo-900.ttf", 46)
    d.text((W // 2, 1700 if ESTUDIO else 1650), "hetnacnc.com", font=u, fill=(190, 201, 219), anchor="mm")
    return im


def mascara(w, h, r):
    m = Image.new("L", (w * 2, h * 2), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 2 - 1, h * 2 - 1), r * 2, fill=255)
    return m.resize((w, h), Image.LANCZOS)


def dibujo(im):
    """Recuadro (en px de pantalla) de lo que tiene color dentro del lienzo."""
    s = im.width / PW
    a = np.asarray(im.crop([round(v * s) for v in LIENZO]).reduce(2)).astype(np.int16)
    m = (a.max(2) - a.min(2)) > 38
    ys, xs = np.where(m.sum(1) > 1)[0], np.where(m.sum(0) > 1)[0]
    if not len(ys) or not len(xs):
        return None
    k = 2 / s
    return [LIENZO[0] + xs[0] * k, LIENZO[1] + ys[0] * k, LIENZO[0] + xs[-1] * k, LIENZO[1] + ys[-1] * k]


def encuadre(b):
    """Centro y ancho para que el dibujo llene la tarjeta con aire alrededor."""
    w, h = b[2] - b[0], b[3] - b[1]
    return [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2, max(w * 1.12, h * 1.12 * VISTA[2] / VISTA[3], 260)]


def recorte(im, cx, cy, ancho, tam, limite):
    """Trozo de la pantalla centrado en (cx, cy); fuera de `limite` queda blanco."""
    s, esc = im.width / PW, tam[0] / ancho
    x0, y0 = cx - ancho / 2, cy - tam[1] / esc / 2
    x1, y1 = x0 + ancho, y0 + tam[1] / esc
    a, b, c, d = max(x0, limite[0]), max(y0, limite[1]), min(x1, limite[2]), min(y1, limite[3])
    r = Image.new("RGB", tam, BLANCO)
    X, Y, Z, T = (round((v - o) * esc) for v, o in ((a, x0), (b, y0), (c, x0), (d, y0)))
    if Z > X and T > Y:
        r.paste(im.resize((Z - X, T - Y), Image.BILINEAR, box=(a * s, b * s, c * s, d * s), reducing_gap=2.0), (X, Y))
    return r


def trozos(t):
    """Subtítulos de pocas palabras."""
    r, x = [], ""
    for p in t.split():
        if x and (len(x) + len(p) > 21 or x[-1] in ".,:?"):
            r.append(x); x = p
        else:
            x = (x + " " + p).strip()
    return r + [x]


def rotulo(t):
    im = Image.new("RGBA", (W, 170), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    c = 84
    while d.textlength(t, font=f("Archivo-900.ttf", c)) > 960:
        c -= 2
    d.text((W // 2, 85), t, font=f("Archivo-900.ttf", c), fill=AMARILLO, anchor="mm", stroke_width=10, stroke_fill=MARINO)
    return im


def pastilla(t, color):
    im = Image.new("RGBA", (W, CONTROL[3]), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    fu = f("Archivo-900.ttf", 76)
    a = d.textlength(t, font=fu) / 2 + 56
    d.rounded_rectangle((W / 2 - a, 60, W / 2 + a, 220), 80, fill=color, outline=BLANCO, width=8)
    d.text((W / 2, 138), t, font=fu, fill=BLANCO, anchor="mm")
    return im


def main():
    esc = D["escenas"]
    voces, sr = hablar([e["voz"] for e in esc], 1.1)
    ff = subprocess.Popen(["ffmpeg", "-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{H}", "-r", str(FPS), "-i", "-",
                           "-an", "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-pix_fmt", "yuv420p", "-threads", "2", str(SAL) + ".v.mp4"], stdin=subprocess.PIPE)
    base, mv, mc = fondo(), mascara(*VISTA[2:], 40), mascara(*CONTROL[2:], 40)
    fotos, cajas = {}, {}

    def foto(n):
        if n not in fotos:
            if len(fotos) > 3:
                fotos.pop(next(iter(fotos)))
            fotos[n] = Image.open(G / n).convert("RGB")
            if ESTUDIO and n not in cajas and fotos[n].size != VISTA[2:]:
                cajas[n] = dibujo(fotos[n])
        return fotos[n]

    audio, col, img, fija, dib, cam, cur, ctl = [], None, None, None, None, None, None, None
    dt = 1 / FPS
    for num, (e, v) in enumerate(zip(esc, voces)):
        con = np.where(abs(v) > 0.01)[0]
        v = v[max(0, con[0] - 400): con[-1] + 1200]
        primero, ultimo = num == 0, num == len(esc) - 1
        FIJO = {"cursor": 0.45, "clic": 0.2, "foco": 0}
        fijo = sum(x.get("d", FIJO.get(x["t"], 0)) for x in e["eventos"])
        peso = sum(x["peso"] for x in e["eventos"] if x["t"] == "espera") or 1
        libre = max(len(v) / sr + (1.6 if ultimo else 0.22) - fijo, 0.4 * peso)
        linea, t = [], 0.0
        for x in e["eventos"]:
            d = x["peso"] / peso * libre if x["t"] == "espera" else x.get("d", FIJO.get(x["t"], 0))
            linea.append((t, x, d)); t += d
        n = round(max(t, len(v) / sr + 0.2) * FPS)
        a = np.zeros(round(n / FPS * sr), np.float32); a[: len(v)] = v[: len(a)]
        audio.append(a)
        tz = trozos(e["voz"]); largo = sum(len(x) + 3 for x in tz)
        subs, q = [], 0.0
        for x in tz:
            q += (len(x) + 3) / largo * len(v) / sr; subs.append((q, rotulo(x.rstrip(".,:"))))
        insignia = pastilla(D["mini"].get("insignia", "GRATIS · SIN CUENTA"), (18, 161, 80)) if primero else pastilla("hetnacnc.com", NARANJA) if ultimo else None
        hay_control = ESTUDIO and any(x["t"] == "cursor" for x in e["eventos"])
        k_ev, viaje, ondas = 0, None, []
        # Si el primer control está en la otra columna, la tarjeta ya arranca ahí.
        c1 = next((x for x in e["eventos"] if x["t"] == "cursor"), None)
        if ESTUDIO and c1 and (cur is None or col != columna(c1["x"])):
            col = columna(c1["x"])
            cur, ctl = [c1["x"] + 40, c1["y"] + 30], None
        for i in range(n):
            t = i * dt
            while k_ev < len(linea) and linea[k_ev][0] <= t + 1e-6:
                ti, x, d = linea[k_ev]; k_ev += 1
                if x["t"] == "foto":
                    img = x["img"]
                elif x["t"] == "cursor":
                    if cur is None or (ESTUDIO and col != columna(x["x"])):
                        cur, ctl = [x["x"] + 30, x["y"] + 26], None
                    col = columna(x["x"])
                    viaje = (ti, max(d, 0.01), list(cur), [x["x"], x["y"]])
                elif x["t"] == "dibujo":
                    dib = x["img"]
                elif x["t"] == "encuadre":
                    fija = x["caja"]
                elif x["t"] == "clic":
                    ondas.append(ti)
            if viaje:
                k = min(1, (t - viaje[0]) / viaje[1]); k = k * k * (3 - 2 * k)
                cur = [p + (r - p) * k for p, r in zip(viaje[2], viaje[3])]
            F = foto(img)
            cu = base.copy()
            if dib:  # imagen ya lista de 1000×770 (el modelo 3D que exporta la herramienta)
                cu.paste(ImageOps.fit(foto(dib), VISTA[2:], Image.LANCZOS), VISTA[:2], mv)
            elif ESTUDIO:
                if fija or cajas.get(img):
                    meta = encuadre(fija or cajas[img])
                    cam = meta if cam is None else [c + (m - c) * (1 - math.exp(-dt * 8)) for c, m in zip(cam, meta)]
                c = cam or [654, 680, 640]
                acerca = 1 + 0.05 * i / n if not primero else 1.12 - 0.12 * min(1, t / 0.6)
                cu.paste(recorte(F, c[0], c[1], c[2] / acerca, VISTA[2:], LIENZO), VISTA[:2], mv)
            else:
                s = F.width / PW
                pag = F.resize(VISTA[2:], Image.BILINEAR, box=(0, MENU * s, PW * s, (MENU + 500) * s))
                cu.paste(pag, VISTA[:2], mv)
            punto = None
            if hay_control and cur:
                ctl = cur[1] if ctl is None else ctl + (cur[1] - ctl) * (1 - math.exp(-dt * 9))
                lim = (col[0], 60, col[1], PH)
                an = lim[2] - lim[0]; al = an * CONTROL[3] / CONTROL[2]
                cy = min(max(ctl, lim[1] + al / 2), lim[3] - al / 2)
                cu.paste(recorte(F, (lim[0] + lim[2]) / 2, cy, an, CONTROL[2:], lim), CONTROL[:2], mc)
                z = CONTROL[2] / an
                punto = (CONTROL[0] + (cur[0] - lim[0]) * z, CONTROL[1] + CONTROL[3] / 2 + (cur[1] - cy) * z)
            elif not ESTUDIO and cur and any(x["t"] == "cursor" for x in e["eventos"]):
                z = VISTA[2] / PW
                punto = (VISTA[0] + cur[0] * z, VISTA[1] + (cur[1] - MENU) * z)
            zona = CONTROL if ESTUDIO else VISTA
            if punto and zona[1] < punto[1] < zona[1] + zona[3] - 45:
                ondas = [o for o in ondas if t - o < 0.5]
                if ondas:
                    capa = Image.new("RGBA", (260, 260), (0, 0, 0, 0)); d = ImageDraw.Draw(capa)
                    k = (t - ondas[-1]) / 0.5; r = 25 + 95 * k
                    d.ellipse((130 - r, 130 - r, 130 + r, 130 + r), outline=NARANJA + (int(255 * (1 - k)),), width=14)
                    cu.paste(capa, (int(punto[0]) - 130, int(punto[1]) - 130), capa)
                cu.paste(CURSOR, (int(punto[0]) - 6, int(punto[1]) - 5), CURSOR)
            if ultimo and not ESTUDIO:
                cu.paste(Image.blend(cu.crop((40, 350, 1040, 1350)), Image.new("RGB", (1000, 1000), MARINO), 0.6 * min(1, t / 0.3)), (40, 350), mv)
            if insignia and (ultimo or (ESTUDIO and not hay_control)):
                cu.paste(insignia, (0, CONTROL[1] if ESTUDIO else 705), insignia)
            s = next((r for fin, r in subs if t < fin), subs[-1][1])
            cu.paste(s, (0, SUB - 85), s)
            if primero and i == round(0.7 * FPS):
                cu.save(SAL.with_suffix(".jpg"), quality=92)
            ff.stdin.write(cu.tobytes())
    ff.stdin.close()
    if ff.wait():
        sys.exit("falló ffmpeg")
    sf.write(str(SAL) + ".wav", np.concatenate(audio), sr)
    mudo = str(SAL) + ".voz.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(SAL) + ".v.mp4", "-i", str(SAL) + ".wav", "-map", "0:v", "-map", "1:a", "-c:v", "copy",
                    "-af", "highpass=f=70,loudnorm=I=-14:TP=-1.5:LRA=11", "-ar", "48000", "-ac", "2", "-c:a", "aac", "-b:a", "192k", mudo], check=True)
    poner(mudo, sys.argv[4], SAL)
    for x in (str(SAL) + ".v.mp4", str(SAL) + ".wav", mudo):
        Path(x).unlink()
    print(f"{SAL.name}: {sum(map(len, audio)) / sr:.1f} s")


main()
