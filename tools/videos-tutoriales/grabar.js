// Graba un tutorial de la página real: node grabar.js <guion> <carpeta de salida>
// Toma fotos nítidas (2x) en cada paso y anota cursor, clics y acercamientos en
// escenas.json. armar.py lo convierte en video con voz. No envía formularios.
const { chromium } = require("playwright")
const fs = require("fs")
const path = require("path")

const [guion, salida] = [process.argv[2], path.resolve(process.argv[3])]
const URL_BASE = process.env.URL_BASE || "https://hetnacnc.com"
const GUIONES = Object.assign({}, ...fs.readdirSync(path.join(__dirname, "guiones")).map((f) => require("./guiones/" + f)))
if (!GUIONES[guion]) throw new Error("guiones disponibles: " + Object.keys(GUIONES).join(", "))
// base: otra dirección (el panel del taller se graba en local); datos: respuestas de ejemplo
// corto: video vertical; pantalla más angosta y alta para que el dibujo salga grande (lo arma armar-corto.py)
const { menu, columnas, lienzo, ruta, escenas, preparar, mini, video, tour, base, datos, corto } = GUIONES[guion]
const [ANCHO, ALTO] = { estudio: [1280, 1100], celular: [500, 672] }[corto] || [1600, 790]
const BASE = base || `${URL_BASE}/mx`

;(async () => {
  fs.mkdirSync(salida, { recursive: true })
  const b = await chromium.launch({
    proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: "localhost" } : undefined,
    args: ["--use-gl=swiftshader", "--enable-webgl", "--ignore-gpu-blocklist"],
  })
  const c = await b.newContext({ viewport: { width: ANCHO, height: ALTO }, deviceScaleFactor: corto ? 3 : 2, locale: "es-MX" })
  await c.route(/google|facebook|clarity|talkjs|doubleclick|tiktok/, (x) => x.abort())
  if (datos) await datos(c)
  // LIMPIO=1: sin logotipo en pantalla, para cortar el video y subirlo a otras redes
  if (process.env.LIMPIO) await c.addInitScript(() => {
    const css = 'header a[href$="/mx"],header a[href$="/mx/"],header a[href="/"],header img,header svg[aria-label*="HETNA" i],a[aria-label*="HETNA" i],img[alt*="HETNA" i][src*="ogo" i]{visibility:hidden!important}'
    const pon = () => { if (document.getElementById("limpio")) return; const e = document.createElement("style"); e.id = "limpio"; e.textContent = css; document.head.append(e) }
    document.readyState === "loading" ? addEventListener("DOMContentLoaded", pon) : pon(); setInterval(() => {
      if (document.head) pon()
      // el estimado de precio cambia: no debe quedar grabado en un video
      for (const e of document.querySelectorAll("main p,main div,main span")) if (/^precio aprox/i.test(e.textContent.trim()) && e.textContent.length < 260) e.style.display = "none"
    }, 300)
  })
  const p = await c.newPage()
  p.setDefaultTimeout(8000)
  await p.goto(`${BASE}/${ruta}`, { waitUntil: "domcontentloaded", timeout: 40000 })
  await p.waitForTimeout(5000)
  await p.getByRole("button", { name: "Solo necesarias" }).click().catch(() => {})
  // En los cortos no se graba el globo de ayuda: tapa lo que se está enseñando.
  if (corto) await p.addStyleTag({ content: 'a[href*="wa.me"],a[href*="whatsapp"],[aria-label*="WhatsApp" i]{visibility:hidden!important}' })
  if (preparar) await preparar(p)

  let n = 0
  const lista = []
  let ev
  const foto = async (extra = {}) => {
    const img = `${String(n++).padStart(3, "0")}.jpg`
    await p.screenshot({ path: path.join(salida, img), type: "jpeg", quality: 92 })
    ev.push({ t: "foto", img, ...extra })
  }
  const caja = async (l) => {
    const r = await l.boundingBox()
    if (!r) throw new Error("no se ve: " + l)
    return r
  }
  const g = {
    p,
    foto,
    /** Botón o pestaña por su texto (exacto, o con expresión regular). */
    boton: (nombre, base = p) => {
      const o = typeof nombre === "string" ? { name: nombre, exact: true } : { name: nombre }
      return base.getByRole("button", o).or(base.getByRole("tab", o)).first()
    },
    campo: (nombre) => p.getByLabel(nombre).first(),
    vista: (z = 1.4) => ev.push({ t: "foco", x: 830, y: 440, z }),
    espera: (peso = 1) => ev.push({ t: "espera", peso }),
    /** Desplaza la página (o su contenedor, en las pantallas del CAM) hasta la posición `y`. */
    async scroll(y) {
      const y0 = await p.evaluate(() => {
        const d = document.scrollingElement
        let c = d
        if (d.scrollHeight <= innerHeight + 4 || getComputedStyle(document.body).overflow === "hidden")
          for (const n of document.querySelectorAll("body *"))
            if (n.clientWidth > innerWidth * 0.8 && n.clientHeight > innerHeight * 0.5 && n.scrollHeight > n.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(n).overflowY)) { c = n; break }
        window.__pag = c
        return c.scrollTop
      })
      if (Math.abs(y - y0) < 4) return
      for (let i = 1; i <= 12; i++) {
        const k = i / 12, e = k * k * (3 - 2 * k)
        await p.evaluate((v) => window.__pag.scrollTo({ top: v, behavior: "instant" }), y0 + (y - y0) * e)
        await foto({ d: 0.045 })
      }
    },
    /** Deja un título a la vista, debajo del menú. */
    async seccion(t, a = 125) {
      const l = p.getByRole("heading", { name: t }).or(p.getByText(t)).filter({ visible: true }).first()
      const r = await caja(l)
      await g.scroll(Math.max(0, (await p.evaluate(() => scrollY)) + r.y - a))
    },
    /** Cortos: zona de la pantalla [x0, y0, x1, y1] que se agranda, en vez de buscar sola el dibujo. */
    encuadra: (caja) => ev.push({ t: "encuadre", caja }),
    /** Cortos: enseña una imagen del repositorio en lugar de la pantalla; null la quita. */
    imagen(ruta) {
      if (ruta) fs.copyFileSync(path.resolve(__dirname, "../..", ruta), path.join(salida, path.basename(ruta)))
      ev.push({ t: "dibujo", img: ruta && path.basename(ruta) })
    },
    /** Desliza hasta dejar el elemento a la altura `a` de la pantalla. */
    async seccionAlta(l, a = 130) {
      const r = await caja(l.first())
      await g.scroll(Math.max(0, (await p.evaluate(() => scrollY)) + r.y - a))
    },
    /** Baja o sube lo justo para que se vea el elemento a la altura `a`; respeta las columnas con desplazamiento propio. */
    async ver(l, a = Math.min(380, ALTO * 0.5)) {
      const libre = await l.evaluate((e) => {
        let n = e.parentElement
        while (n && n !== document.body && n !== document.documentElement) {
          const o = getComputedStyle(n).overflowY
          if ((o === "auto" || o === "scroll") && n.scrollHeight > n.clientHeight + 4) break
          n = n.parentElement
        }
        window.__col = n && n !== document.body && n !== document.documentElement ? n : null
        if (!window.__col) return null
        const c = n.getBoundingClientRect(), r = e.getBoundingClientRect()
        const abajo = Math.min(c.bottom, innerHeight) - 90
        if (r.top > c.top + 20 && r.bottom < abajo) return 0
        return r.top - (Math.max(c.top, 0) + (abajo - Math.max(c.top, 0)) * 0.55)
      })
      if (libre) {
        const y0 = await p.evaluate(() => window.__col.scrollTop)
        for (let i = 1; i <= 8; i++) {
          const k = i / 8, e = k * k * (3 - 2 * k)
          await p.evaluate((v) => window.__col.scrollTo({ top: v, behavior: "instant" }), y0 + libre * e)
          await foto({ d: 0.045 })
        }
      }
      const r = await caja(l)
      if (r.y > 150 && r.y + r.height < ALTO - (corto === "celular" ? 75 : 20)) return
      await g.scroll(Math.max(0, (await p.evaluate(() => scrollY)) + r.y - a))
    },
    /** Lleva el cursor a un punto de la pantalla en `d` segundos. */
    apuntaXY: (x, y, d) => ev.push({ t: "cursor", x, y, ...(d && { d }) }),
    /** Ruta de un archivo de la carpeta EJEMPLOS. */
    ejemplo: (n) => path.join(process.env.EJEMPLOS || ".", n),
    async apunta(l, dx = 0.5, dy = 0.5) {
      const r = await caja(l)
      ev.push({ t: "cursor", x: r.x + r.width * dx, y: r.y + r.height * dy })
    },
    async clic(l, ms = 900) {
      await g.ver(l)
      await g.apunta(l)
      ev.push({ t: "clic" })
      await l.click()
      await p.waitForTimeout(ms)
      await foto()
    },
    async escribe(l, texto, ms = 900) {
      await g.ver(l)
      await g.apunta(l, 0.4)
      ev.push({ t: "clic" })
      await l.fill("")
      for (let i = 1; i <= texto.length; i++) {
        await l.fill(texto.slice(0, i))
        await p.waitForTimeout(90)
        await foto({ d: 0.09 })
      }
      await p.waitForTimeout(ms)
      await foto()
    },
    async elige(l, valor, ms = 900) {
      await g.ver(l)
      await g.apunta(l)
      ev.push({ t: "clic" })
      await l.selectOption(valor)
      await p.waitForTimeout(ms)
      await foto()
    },
    /** Acercamiento a un punto de la pantalla (1600×790); z = 1 es completa. */
    foco: (x, y, z) => ev.push({ t: "foco", x, y, z }),
    /** Acercamiento a un elemento de la página. */
    async enfoca(l, z = 1.5) {
      const r = await caja(l)
      ev.push({ t: "foco", x: r.x + r.width / 2, y: r.y + Math.min(r.height, 700) / 2, z })
    },
    lejos: () => ev.push({ t: "foco", x: 800, y: 395, z: 1 }),
    /** Abre otra sección de la página. */
    async ir(r2, ms = 5000) {
      await p.goto(`${BASE}/${r2}`, { waitUntil: "domcontentloaded", timeout: 40000 })
      await p.waitForTimeout(ms)
      ev.push({ t: "foco", x: 800, y: 395, z: 1, corte: true })
      await foto()
    },
    /** Guarda la imagen principal de la miniatura: un elemento o un recuadro de la pantalla. */
    async heroe(l) {
      const r = l.boundingBox ? await caja(l) : { x: l[0], y: l[1], width: l[2], height: l[3] }
      await p.screenshot({ path: path.join(salida, "heroe.png"), clip: r })
    },
    /** Sube un archivo de ejemplo, como si lo eligiera el usuario. */
    async sube(archivo, ms = 2500) {
      await p.locator("input[type=file]").first().setInputFiles(archivo)
      await p.waitForTimeout(ms)
      await foto()
    },
    /** Cierra avisos que tapan la pantalla. */
    async cierra() {
      for (const x of await p.getByRole("button", { name: "Cerrar", exact: true }).all())
        if (await x.isVisible().catch(() => false)) await x.click({ timeout: 1500 }).catch(() => {})
      await p.waitForTimeout(300)
      await foto()
    },
  }
  for (const e of escenas) {
    ev = []
    const s = { titulo: e.titulo, voz: e.voz, tarjeta: e.tarjeta || null, eventos: ev }
    if (!e.tarjeta) {
      await foto()
      await e.hacer(g)
    }
    lista.push(s)
    console.log("ok", e.titulo || e.tarjeta)
  }
  fs.writeFileSync(path.join(salida, "escenas.json"), JSON.stringify({ ruta: tour || ruta, ejemplo: Boolean(datos), corto, menu, columnas, lienzo, mini, video, escenas: lista }, null, 1))
  await b.close()
})().catch((e) => { console.error("ERROR", e.message.split("\n").slice(0, 3).join(" | ")); process.exit(1) })
