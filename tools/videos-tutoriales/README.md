# Tutoriales de YouTube

Graba la página real paso a paso y arma el video con voz, subtítulos, capítulos y miniatura.

```bash
export NODE_PATH=$(npm root -g) EJEMPLOS=/ruta/a/ejemplos   # Playwright global
node grabar.js letreros g-letreros        # fotos + escenas.json
node miniatura.js g-letreros              # miniatura 1280×720
python armar.py g-letreros sal/letreros.mp4 <carpeta de modelos de voz>
python textos.py . youtube-textos.md 2026-12-28
```

## Cortos verticales y música

```bash
python musica.py musica                                   # crea las 3 pistas propias (.wav)
node grabar.js corto-cruz g/cruz
python armar-corto.py g/cruz sal/cruz.mp4 <carpeta de modelos de voz> musica/corto-a.wav
node textos-cortos.js 2026-12-29 19 > cortos-textos.md    # orden, fechas y textos (desde el corto 19)
python musica.py video.mp4 musica/tutorial.wav salida.mp4 # música a un video ya armado
```

- `guiones/cortos.js`, `guiones/cortos-laser-plasma.js` y `guiones/cortos-carpinteria.js` (lo común está en `cortos-base.js`; `corto-celosia-foto` y `corto-costillas` buscan `celosia.jpg` y `ondas.png` en `EJEMPLOS=<carpeta>`): `corto()` enseña el dibujo arriba y el control abajo; `celular()` enseña la página como en un teléfono.
- El mapa de montañas y la muestra de «imagen a 3D» usan una imagen (`g.imagen` o un evento `dibujo` en `escenas.json`) en lugar de la pantalla. Para el mapa se dibujó aparte el STL que exporta la herramienta.
- La música la compone `musica.py` con ondas y ruido: no usa grabaciones de nadie.

## Notas

- `LIMPIO=1` en `grabar.js` y `armar.py`: sin logotipo ni ligas en pantalla, para sacar cortos o subir a otras redes.
- `guiones/academia-regalos.js`: Academia, manuales, corona de Reyes, lámpara LED y esténcil. La voz no dice precios.
- `guiones/*.js`: un objeto por video (ruta, textos de YouTube, miniatura y escenas). Uno nuevo se agrega ahí.
- `guiones/panel.js` graba el panel del taller en local (`cd apps/vendor && bun run dev`) con datos inventados de `panel-ejemplo.js`; el video lleva el letrero «Datos de ejemplo».
- `EJEMPLOS` es una carpeta con los archivos que se suben en pantalla (`foto.png`, `producto.png`, …).
- Los videos no se guardan en el repositorio.
- Las grabaciones nunca envían formularios en la página real.
- `armar.py` usa Pillow, numpy, ffmpeg y la voz Kokoro (`em_alex`).
