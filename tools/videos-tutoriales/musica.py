"""Música de fondo propia, hecha por síntesis (sin muestras de nadie: no genera reclamos de derechos).

python musica.py <carpeta>            crea corto-a, corto-b y tutorial (WAV que se repiten sin corte)
python musica.py <video.mp4> <pista.wav> <salida.mp4>   le pone la pista a un video con voz

La música baja sola cuando hay voz y termina en desvanecido.
"""
import subprocess, sys
from pathlib import Path
import numpy as np
import soundfile as sf

SR = 48000
azar = np.random.default_rng(7)
nota = lambda n: 440 * 2 ** ((n - 69) / 12)


def filtro(x, corte, alto=False):
    """Pasabajas (o pasaaltas) suave, por frecuencia y circular: así la pista se repite sin chasquido."""
    F = np.fft.rfft(x, axis=0)
    h = 1 / np.sqrt(1 + (np.fft.rfftfreq(len(x), 1 / SR) / corte) ** 4)
    if alto:
        h = np.sqrt(np.maximum(0, 1 - h ** 2))
    return np.fft.irfft(F * h.reshape(-1, *[1] * (x.ndim - 1)), len(x), axis=0)


def piano(f, d, fuerza=1.0):
    """Piano eléctrico por FM."""
    t = np.arange(int(d * SR)) / SR
    m = 1.5 * fuerza * np.exp(-t * 5) * np.sin(2 * np.pi * f * t) + 0.25 * np.exp(-t * 18) * np.sin(2 * np.pi * 7 * f * t)
    e = np.minimum(1, t / 0.006) * np.exp(-t * 1.25) * np.minimum(1, (d - t) / 0.08)
    return fuerza * e * np.sin(2 * np.pi * f * t + m)


def marimba(f, d=0.7):
    t = np.arange(int(d * SR)) / SR
    return np.minimum(1, t / 0.003) * np.minimum(1, (d - t) / 0.05) * (np.exp(-t * 7) * np.sin(2 * np.pi * f * t) + 0.22 * np.exp(-t * 22) * np.sin(2 * np.pi * 3.93 * f * t))


def bajo(f, d):
    t = np.arange(int(d * SR)) / SR
    return np.minimum(1, t / 0.01) * np.minimum(1, (d - t) / 0.05) * np.exp(-t * 0.9) * np.tanh(1.4 * np.sin(2 * np.pi * f * t) + 0.25 * np.sin(4 * np.pi * f * t))


def bombo():
    t = np.arange(int(0.32 * SR)) / SR
    return np.exp(-t * 13) * np.sin(2 * np.pi * (48 * t + 5.2 * (1 - np.exp(-t * 28))))


def ruido(d, caida, corte):
    t = np.arange(int(d * SR)) / SR
    return filtro(azar.standard_normal(len(t)), corte, True) * np.exp(-t * caida) * np.minimum(1, t / 0.001)


# Cuatro acordes por vuelta: (bajo, notas del acorde)
PISTAS = {
    "corto-a": dict(bpm=104, ritmo=1.0, vueltas=4, acordes=[(41, [60, 64, 67, 69]), (43, [59, 62, 67, 71]), (40, [59, 62, 64, 67]), (45, [60, 64, 67, 71])]),
    "corto-b": dict(bpm=112, ritmo=1.0, vueltas=4, acordes=[(38, [57, 61, 64, 66]), (47, [57, 61, 62, 66]), (43, [59, 62, 66, 69]), (45, [57, 61, 64, 67])]),
    "tutorial": dict(bpm=88, ritmo=0.55, vueltas=6, acordes=[(36, [59, 64, 67, 71]), (45, [60, 64, 67, 71]), (41, [57, 60, 64, 67]), (43, [57, 60, 62, 67])]),
}


def pista(bpm, ritmo, vueltas, acordes):
    neg = 60 / bpm
    N = round(vueltas * 4 * 4 * neg * SR)
    tonos, golpes = np.zeros((N, 2)), np.zeros((N, 2))

    def pon(capa, t, x, vol, lado=0.0):
        i = (round(t * SR) + np.arange(len(x))) % N  # lo que sobra al final entra al principio
        capa[i, 0] += x * vol * (1 - max(0, lado))
        capa[i, 1] += x * vol * (1 + min(0, lado))

    for v in range(vueltas):
        for c, (b, ac) in enumerate(acordes):
            t0 = (v * 4 + c) * 4 * neg
            for k, (en, d, fu) in enumerate([(0, 2.4, 0.9), (2.5, 1.5, 0.6)]):
                for j, n in enumerate(ac):
                    pon(tonos, t0 + en * neg + j * 0.012, piano(nota(n), d * neg, fu), 0.115, (-0.35, 0.3, -0.15, 0.4)[j])
            pon(tonos, t0, bajo(nota(b), 1.4 * neg), 0.3)
            pon(tonos, t0 + 1.5 * neg, bajo(nota(b), 0.45 * neg), 0.2)
            pon(tonos, t0 + 2.5 * neg, bajo(nota(b + (7 if c % 2 else 12)), 1.2 * neg), 0.2)
            # La melodía entra en vueltas alternas para que no canse.
            if v % 2:
                for en, j, o in [(0.5, 2, 12), (1, 3, 12), (1.75, 1, 12), (2.5, 2, 12), (3.25, 0, 24 if c == 3 else 12)]:
                    pon(tonos, t0 + en * neg, marimba(nota(ac[j] + o)), 0.10, 0.35 if j % 2 else -0.35)
            for q in range(4):
                if q in (0, 2):
                    pon(golpes, t0 + q * neg, bombo(), 0.42 * ritmo)
                if q in (1, 3):
                    pon(golpes, t0 + q * neg, ruido(0.18, 26, 1500), 0.055 * ritmo)
                for m in (0, 0.5):
                    pon(golpes, t0 + (q + m + (0.04 if m else 0)) * neg, ruido(0.07, 70, 7000), (0.05 if m else 0.03) * ritmo, 0.25)
            if c % 2:
                pon(golpes, t0 + 3.5 * neg, bombo(), 0.25 * ritmo)
    # Sala: ruido que se apaga, en convolución circular
    t = np.arange(N) / SR
    sala = azar.standard_normal((N, 2)) * np.exp(-t * 4.5)[:, None]
    sala /= np.sqrt((sala ** 2).sum(0))
    eco = np.fft.irfft(np.fft.rfft(tonos, axis=0) * np.fft.rfft(filtro(sala, 3500), axis=0), N, axis=0)
    x = filtro(tonos, 5200) + 0.22 * eco + golpes
    # Hueco en medios para que la voz se entienda
    x = x - 0.45 * filtro(filtro(x, 900, True), 3200)
    x = np.tanh(1.2 * x)
    return x / abs(x).max() * 0.8


def dur(a):
    return float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", str(a)], capture_output=True, text=True, check=True).stdout)


def poner(video, musica, salida, nivel=-25):
    """Deja la voz como está y suma la música debajo; la imagen no se vuelve a comprimir."""
    d = dur(video)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(video), "-stream_loop", "-1", "-i", str(musica), "-filter_complex",
                    f"[0:a]asplit[v][llave];[1:a]atrim=0:{d:.3f},loudnorm=I={nivel}:TP=-6:LRA=7,aresample=48000,afade=t=in:d=0.3,afade=t=out:st={d - 2:.3f}:d=2[m];"
                    "[m][llave]sidechaincompress=threshold=0.03:ratio=3:attack=60:release=500:makeup=1[baja];"
                    "[v][baja]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.84:level=disabled[a]",
                    "-map", "0:v", "-map", "[a]", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-map_metadata", "0", "-movflags", "+faststart", str(salida)], check=True)


if __name__ == "__main__":
    if len(sys.argv) == 2:
        s = Path(sys.argv[1]); s.mkdir(parents=True, exist_ok=True)
        for n, o in PISTAS.items():
            x = pista(**o)
            sf.write(str(s / f"{n}.wav"), x.astype(np.float32), SR)
            print(n, f"{len(x) / SR:.1f} s")
    else:
        poner(*sys.argv[1:4])
