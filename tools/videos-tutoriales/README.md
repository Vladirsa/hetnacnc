# Tutoriales de YouTube

Graba la página real paso a paso y arma el video con voz, subtítulos, capítulos y miniatura.

```bash
export NODE_PATH=$(npm root -g) EJEMPLOS=/ruta/a/ejemplos   # Playwright global
node grabar.js letreros g-letreros        # fotos + escenas.json
node miniatura.js g-letreros              # miniatura 1280×720
python armar.py g-letreros sal/letreros.mp4 <carpeta de modelos de voz>
python textos.py . youtube-textos.md 2026-12-28
```

- `guiones/*.js`: un objeto por video (ruta, textos de YouTube, miniatura y escenas). Uno nuevo se agrega ahí.
- `guiones/panel.js` graba el panel del taller en local (`cd apps/vendor && bun run dev`) con datos inventados de `panel-ejemplo.js`; el video lleva el letrero «Datos de ejemplo».
- `EJEMPLOS` es una carpeta con los archivos que se suben en pantalla (`foto.png`, `producto.png`, …).
- Los videos no se guardan en el repositorio.
- Las grabaciones nunca envían formularios en la página real.
- `armar.py` usa Pillow, numpy, ffmpeg y la voz Kokoro (`em_alex`).
