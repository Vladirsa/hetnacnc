// Cortos de carpintería: muebles de melamina, molduras y pared de costillas
const path = require("path")
const { E, DXF, corto } = require("../cortos-base")
const EJEMPLOS = process.env.EJEMPLOS || "."

const NOTA = "Diseñar, ver el despiece y cotizar es gratis. Bajar los archivos para cortar usa créditos."
const VISOR = [287, 312, 913, 792] // el mueble, sin los paneles de los lados
const pagina = (ruta, ...x) => { const c = corto("", ...x); if (c.video.nota) c.mini.insignia = "DISEÑAR ES GRATIS"; return { ...c, ruta } }
const boton = (p, t) => p.locator("button", { hasText: t }).filter({ visible: true }).first()
/** Acerca (menos de 0) o aleja la vista 3D con la rueda. */
const rueda = async (p, veces, x = 600, y = 550) => { await p.mouse.move(x, y); for (let i = 0; i < Math.abs(veces); i++) { await p.mouse.wheel(0, Math.sign(veces) * 120); await p.waitForTimeout(80) } await p.waitForTimeout(700) }
/** Abre un mueble del catálogo con acabado realista; `lejos` son los pasos de rueda para alejarlo. */
const mueble = (lejos, ...pasos) => ({
  columnas: [[0, 248], [952, 1280]], lienzo: [250, 122, 1280, 985],
  preparar: async (p) => {
    await boton(p, /^Realista$/).click()
    for (const t of pasos) { await boton(p, t).click(); await p.waitForTimeout(1800) }
    await rueda(p, lejos)
  },
})
/** Gira la vista 3D arrastrando; en grabación toma una foto en cada paso. */
const gira = async (p, dx, pasos = 1, g) => {
  await p.mouse.move(656, 640); await p.mouse.down()
  for (let i = 1; i <= pasos; i++) { await p.mouse.move(656 + (dx * i) / pasos, 640, { steps: g ? 1 : 10 }); if (g) { await p.waitForTimeout(90); await g.foto({ d: 0.09 }) } }
  await p.mouse.up(); await p.waitForTimeout(500)
}
/** Mueve el control de «Explotar» poco a poco. */
const separa = async (g, hasta) => {
  const l = g.campo("Separar las piezas"); await g.apunta(l, 0.1)
  for (let i = 1; i <= 8; i++) { await l.fill(String(Math.round((hasta * i * 100) / 8) / 100)); await g.p.waitForTimeout(120); await g.foto({ d: 0.09 }) }
}

module.exports = {
  "corto-closet": pagina("cam/muebles?modo=guiado", ["Clóset a la medida", "con despiece"], 1,
    { titulo: "Diseña un clóset a la medida y saca la lista de corte", etiquetas: "carpinteria, closet, melamina, despiece, lista de corte, muebles", nota: NOTA },
    [
      E("¿Te piden un clóset? Diséñalo en 3D y saca la lista de corte.", async (g) => { g.encuadra(VISOR); g.espera(1) }),
      E("Ponle el ancho que te pide tu cliente.", async (g) => { await g.escribe(g.campo("Ancho (mm)"), "900", 1500); g.espera(1) }),
      E("Ábrelo y revisa las repisas.", async (g) => { await g.clic(boton(g.p, /^Abrir$/), 2500); g.espera(1) }),
      E("Sepáralo para ver cómo se arma.", async (g) => { g.encuadra([285, 280, 915, 765]); await separa(g, 0.45); g.espera(1) }),
      E("Y aquí está cada pieza, con su medida y su canto.", async (g) => { await g.clic(g.boton(/Despiece/), 2500); g.encuadra([262, 135, 940, 640]); g.espera(1) }),
      E("Diséñalo gratis en hetnacnc.com."),
    ], mueble(5, /^Clóset$/, /^Clóset nórdico/)),
  "corto-librero": pagina("cam/muebles?modo=guiado", ["Librero:", "¿cuántas hojas lleva?"], 1,
    { titulo: "¿Cuántas hojas de melamina lleva un librero? Mira esto", etiquetas: "carpinteria, librero, melamina, optimizador de corte, retazos, muebles", nota: NOTA + " Un librero alto y angosto va atornillado a la pared." },
    [
      E("¿Cuántas hojas de melamina lleva este librero?", async (g) => { g.encuadra(VISOR); g.espera(1) }),
      E("Primero ponle tus medidas.", async (g) => { g.encuadra([280, 275, 920, 768]); await g.escribe(g.campo("Alto (mm)"), "1900", 1500); g.espera(1) }),
      E("Y cuántas repisas quieres.", async (g) => { await g.escribe(g.campo("Repisas (cantidad)"), "5", 1500); g.espera(1) }),
      E("En corte ves las piezas acomodadas en cada hoja.", async (g) => { await g.clic(g.boton(/Corte$/), 3000); g.encuadra([262, 135, 940, 640]); g.espera(1) }),
      E("Lo verde es el retazo que te sobra."),
      E("Hazlo antes de comprar material, en hetnacnc.com."),
    ], mueble(5, /Sala y estudio/, /^Librero$/, /^Librero abierto/)),
  "corto-mueble-tv": pagina("cam/muebles?modo=guiado", ["Mueble para tele:", "¿cuánto cobras?"], 1,
    { titulo: "¿Cuánto cobrar por un mueble de TV? Saca el precio así", etiquetas: "carpinteria, mueble de tv, melamina, cotizar muebles, presupuesto, centro de entretenimiento", nota: NOTA },
    [
      E("¿Cuánto cobrarías por este mueble para la tele?", async (g) => { g.encuadra(VISOR); g.espera(1) }),
      E("Cámbiale el color con un toque.", async (g) => { for (const m of ["Melamina blanca", "Melamina verde salvia", "Melamina nogal"]) { await g.clic(g.boton(m), 1300); g.espera(0.6) } }),
      E("Mira cómo se arma, pieza por pieza.", async (g) => { await separa(g, 0.4); g.espera(1) }),
      E("Pon tu mano de obra y tu ganancia.", async (g) => { await g.clic(g.boton(/Despiece/), 2500); g.encuadra([952, 560, 1280, 812]); await g.escribe(g.campo(/^Mano de obra/), "1500", 900); g.espera(0.6); await g.escribe(g.campo(/^Ganancia/), "35", 900); g.espera(1) }),
      E("Revisa los precios del material y ya tienes con qué cotizar.", async (g) => { g.encuadra([952, 590, 1280, 842]); await g.apunta(g.boton(/Ver y cambiar precios/)); g.espera(1) }),
      E("Haz la prueba en hetnacnc.com."),
    ], mueble(3, /Sala y estudio/, /TV$/, /^Centro de TV con cajones/)),
  "corto-molduras": pagina("cam/accesorios?modo=molduras", ["Molduras y tallados", "para tu router"], 1,
    { titulo: "Molduras y puertas talladas en router CNC, sin modelar en 3D", etiquetas: "carpinteria, molduras, router cnc, puerta tallada, tallado en madera", nota: "Diseñar y ver es gratis. Bajar el archivo cuesta 1 crédito la moldura y 2 el panel tallado." },
    [
      E("Diseña paneles tallados para tu router, sin modelar en 3D.", async (g) => { g.encuadra([475, 505, 835, 782]); g.espera(1) }),
      E("Elige el tallado del centro: rosetón, estrella u ondas.", async (g) => { await g.clic(g.boton("Estrella"), 3000); g.espera(0.7); await g.clic(g.boton("Ondas"), 3000); g.espera(0.7); await g.clic(g.boton("Rosetón"), 3000); g.espera(0.4) }),
      E("Cambia el perfil del marco.", async (g) => { await g.clic(g.boton("Escalonada"), 3000); g.espera(1) }),
      E("Y ponle la medida de tu puerta.", async (g) => { const a = g.campo("Alto"); await g.ver(a); await g.apunta(a); g.espera(1) }),
      E("Verlo es gratis. Bajar el archivo cuesta dos créditos.", async (g) => { const b = g.boton(/^STL, DXF/); await g.ver(b); await g.apunta(b); g.espera(1) }),
      E("Prueba el tuyo en hetnacnc.com."),
    ], { columnas: [[0, 320], [992, 1280]], lienzo: [324, 230, 912, 1070], preparar: async (p) => { 
      // Más hondo que de inicio, para que el relieve se note en pantalla chica
      await p.getByLabel("Hondo moldura").first().fill("12"); await p.getByLabel("Relieve del tallado").first().fill("10"); await p.waitForTimeout(2500)
      await p.evaluate(() => document.querySelectorAll("*").forEach((e) => { if (e.scrollTop) e.scrollTop = 0 })); await rueda(p, -9, 640, 610)
     } }),
  "corto-costillas": pagina("cam/accesorios?modo=costillas", ["De una imagen", "a pared de madera"], 1,
    { titulo: "Pared de costillas de madera desde una imagen: DXF gratis", etiquetas: "pared parametrica, costillas de madera, router cnc, carpinteria, panel decorativo, dxf gratis" },
    [
      E("Esta pared de madera salió de una imagen.", async (g) => { g.encuadra([470, 400, 860, 700]); await gira(g.p, -110, 14, g); g.espera(1) }),
      E("Sube una foto de olas, de montañas o un degradado.", async (g) => { g.imagen(g.ejemplo("ondas.png")); const b = g.p.getByText("Cambiar imagen").first(); await g.ver(b); await g.apunta(b); g.espera(1) }),
      E("Lo claro sale hacia ti, y lo oscuro se queda atrás.", async (g) => { g.imagen(null); const b = g.boton("Por brillo"); await g.ver(b); await g.apunta(b); g.espera(1) }),
      E("Aquí están las costillas, numeradas y acomodadas en hojas.", async (g) => { await g.clic(boton(g.p, /^Piezas 2D$/), 2500); g.encuadra([330, 330, 980, 900]); g.espera(1) }),
      E("El DXF es gratis. Corta primero una de prueba.", DXF),
      E("Haz la tuya en hetnacnc.com."),
    ], { columnas: [[0, 320], [992, 1280]], lienzo: [324, 230, 985, 1070], preparar: async (p) => {
      await p.locator("input[type=file]").first().setInputFiles(path.join(EJEMPLOS, "ondas.png")); await p.waitForTimeout(3500)
      await p.getByLabel("Fondo fijo (atrás)").first().fill("80"); await p.getByLabel("Aire entre costillas").first().fill("40"); await p.waitForTimeout(1500)
      await boton(p, /^Armado 3D$/).click(); await p.waitForTimeout(2500); await gira(p, -200); await gira(p, -50); await rueda(p, -4, 656, 640)
    } }),
}
