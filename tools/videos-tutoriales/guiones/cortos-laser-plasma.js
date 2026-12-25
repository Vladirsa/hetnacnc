// Cortos de láser (piezas para vender) y de plasma y lámina
const path = require("path")
const { E, DXF, corto } = require("../cortos-base")

/** Deja la página quieta en `y`: al tocar un control ya no se recorre y el dibujo no se sale del cuadro. */
const fija = (y) => async (p) => {
  await p.evaluate((y) => { scrollTo(0, y); addEventListener("scroll", () => { if (Math.abs(scrollY - y) > 2) scrollTo({ top: y, behavior: "instant" }) }) }, y)
  await p.waitForTimeout(1500)
}
/** Espera a que la página termine de calcular y toma la foto. */
const lista = async (g) => { await g.p.waitForTimeout(700); await g.p.getByText("Calculando…").first().waitFor({ state: "hidden", timeout: 15000 }); await g.p.waitForTimeout(700); await g.foto() }
// Cajas con vista 3D: el visor está al centro y los controles a los lados
const CAJA3D = { columnas: [[4, 278], [1004, 1276]], lienzo: [285, 140, 995, 900], preparar: fija(150) }
const exacto = (g, n) => g.p.getByLabel(n, { exact: true }).first()
/** Arrastra un punto de la pantalla a otro, con el cursor a la vista. */
const arrastra = async (g, de, a) => {
  g.apuntaXY(...de)
  await g.p.mouse.move(...de)
  await g.p.mouse.down()
  await g.p.waitForTimeout(150)
  for (let i = 1; i <= 8; i++) {
    const x = de[0] + ((a[0] - de[0]) * i) / 8, y = de[1] + ((a[1] - de[1]) * i) / 8
    await g.p.mouse.move(x, y)
    await g.p.waitForTimeout(60)
    g.apuntaXY(x, y, 0.05)
    await g.foto()
  }
  await g.p.mouse.up()
  await g.p.waitForTimeout(300)
}

module.exports = {
  "corto-caja-bisagra": corto("caja-con-juntas?tipo=bisagra&x=180&y=120&h=90&thickness=3&outside=1", ["Caja con tapa", "que sí abre"], 1,
    { titulo: "Caja con tapa y bisagra de madera para láser: gratis", etiquetas: "caja mdf, corte laser, bisagra de madera, cajas para vender, dxf gratis" },
    [
      E("Caja de madera con tapa que abre: gira sobre dos pernos.", async (g) => { g.encuadra([365, 250, 925, 870]); g.espera(1) }),
      E("Pon el ancho que te pidieron.", async (g) => { await g.escribe(exacto(g, "Ancho"), "240", 1500); g.espera(1) }),
      E("Escoge el grueso de tu material y las uniones cambian solas.", async (g) => { await g.clic(g.boton("MDF 6 mm"), 1800); g.espera(1) }),
      E("Mira cómo se arma antes de gastar material.", async (g) => { await g.clic(g.boton("Separada"), 1800); g.espera(1); await g.clic(g.boton("Armada"), 1500); g.espera(0.6) }),
      E("Descarga gratis y haz una prueba de encaje.", async (g) => { await g.apunta(g.boton("DXF")); g.espera(1) }),
      E("Haz la tuya en hetnacnc.com."),
    ], CAJA3D),
  "corto-cajonera": corto("caja-con-juntas?tipo=cajonera&x=200&y=160&h=90&thickness=3&outside=1", ["Cajonera", "cortada en láser"], 1,
    { titulo: "Cajonera y caja de tapa corrediza para láser: gratis", etiquetas: "cajonera mdf, corte laser, caja corrediza, organizador, dxf gratis" },
    [
      E("Cajonera de madera con su cajón y su jaladera, lista para cortar.", async (g) => { g.encuadra([325, 290, 945, 830]); g.espera(1) }),
      E("El cajón ya trae el juego para que entre y salga.", async (g) => { await g.apunta(g.boton("Cajonera")); g.espera(1) }),
      E("¿La quieres con tapa? Toca corrediza.", async (g) => { await g.clic(g.boton("Corrediza"), 2000); g.espera(1) }),
      E("Aquí ves las piezas separadas, para que sepas cómo va.", async (g) => { await g.clic(g.boton("Separada"), 1800); g.espera(1); await g.clic(g.boton("Armada"), 1500); g.espera(0.5) }),
      E("Descarga gratis y corta primero una de prueba.", async (g) => { await g.apunta(g.boton("DXF")); g.espera(1) }),
      E("Está en hetnacnc.com."),
    ], CAJA3D),
  "corto-caja-curva": corto("cajas/RoundedBox", ["Dobla madera", "con tu láser"], 1,
    { titulo: "Cómo doblar MDF con láser: caja de esquinas curvas", etiquetas: "bisagra viva, living hinge, mdf flexible, corte laser, caja curva" },
    [
      E("¿Cómo se dobla la madera con láser? Con muchos cortes juntos.", async (g) => { g.encuadra([330, 500, 990, 860]); g.espera(1) }),
      E("Donde van las esquinas, la pared lleva cortes y se vuelve flexible.", async (g) => { g.encuadra([400, 505, 640, 690]); g.espera(1) }),
      E("Cambia el radio para una curva más abierta.", async (g) => { g.encuadra([330, 480, 990, 900]); await g.escribe(g.campo(/^Radio/), "30", 2500); g.espera(1) }),
      E("Elige si va abierta, cerrada o con tapa.", async (g) => { await g.elige(g.campo(/^Parte superior/), { label: "tapa" }, 2500); g.espera(1) }),
      E("Corta primero una tira de prueba: cada material se dobla distinto.", async (g) => { g.espera(1) }),
      E("Descárgala gratis en hetnacnc.com."),
    ], { columnas: [[4, 324]], lienzo: [334, 215, 986, 1096] }),
  "corto-soporte-celular": corto("soporte-celular", ["Soporte de celular", "con retazos"], 1,
    { titulo: "Soporte de celular con retazos de MDF: archivo gratis", etiquetas: "soporte celular, retazos mdf, corte laser, ideas para vender, dxf gratis" },
    [
      E("Usa tus retazos: soporte de celular en capas pegadas.", async (g) => { g.encuadra([370, 545, 560, 660]); g.espera(1) }),
      E("Mide tu celular con todo y funda.", async (g) => { g.encuadra([360, 510, 960, 990]); await g.escribe(g.campo(/^Grueso con funda/), "14", 1300); g.espera(1) }),
      E("Cambia el ángulo a tu gusto.", async (g) => { await g.escribe(g.campo(/^Ángulo/), "60", 1500); g.espera(1) }),
      E("Con material de seis milímetros cortas la mitad de piezas.", async (g) => { await g.clic(g.boton("6 mm"), 1600); g.encuadra(null); g.espera(1) }),
      E("Descarga gratis, corta y pega una sobre otra.", DXF),
      E("Haz el tuyo en hetnacnc.com."),
    ]),
  "corto-calendario": corto("calendario-perpetuo", ["Un calendario", "para siempre"], 1,
    { titulo: "Calendario perpetuo para láser: sirve todos los años", etiquetas: "calendario perpetuo, corte laser, regalo de oficina, mdf, dxf gratis" },
    [
      E("Este calendario se corta una vez y sirve todos los años."),
      E("Ponle el nombre de la familia o del negocio.", async (g) => { await g.escribe(g.campo(/^Nombre o frase/), "Taller Méndez", 1000); g.espera(1) }),
      E("Hay de cubos, de ventana y de fichas.", async (g) => { await g.clic(g.boton("Ventana"), 1500); g.espera(0.9); await g.clic(g.boton("Fichas"), 1500); g.espera(0.9); await g.clic(g.boton("Cubos"), 1400); g.espera(0.4) }),
      E("Aquí están todas las piezas que vas a cortar.", async (g) => { await g.p.getByText("Piezas 2D", { exact: true }).first().click(); await g.p.waitForTimeout(1500); await g.foto(); g.espera(1) }),
      E("Descarga gratis tu archivo y haz uno de muestra.", DXF),
      E("Está en hetnacnc.com."),
    ]),
  "corto-laberinto": corto("laberinto", ["Laberinto", "siempre distinto"], 1,
    { titulo: "Laberinto para láser: uno distinto en cada clic", etiquetas: "laberinto, juegos de madera, corte laser, juguetes mdf, dxf gratis" },
    [
      E("Un laberinto distinto cada vez que tocas este botón.", async (g) => { const b = g.boton("Otro laberinto"); await g.clic(b, 900); g.espera(0.7); await g.clic(b, 900); g.espera(0.7); await g.clic(b, 900); g.espera(0.7) }),
      E("Siempre tiene un solo camino, de la entrada a la salida."),
      E("Más celdas, más difícil.", async (g) => { await g.escribe(g.campo(/^Celdas por lado/), "20", 1400); g.espera(1) }),
      E("El láser graba las paredes y corta el cuadro.", async (g) => { await g.apunta(g.boton("Láser CO₂")); g.espera(1) }),
      E("Descarga gratis en DXF, SVG o PDF.", DXF),
      E("Haz el tuyo en hetnacnc.com."),
    ]),
  "corto-reloj-palabras": corto("reloj-palabras", ["La hora", "con palabras"], 1,
    { titulo: "Reloj de palabras para láser: plantilla en español gratis", etiquetas: "reloj de palabras, word clock, corte laser, leds, decoracion" },
    [
      E("Este reloj no tiene manecillas: dice la hora con palabras.", async (g) => { g.encuadra([20, 285, 310, 500]); g.espera(1) }),
      E("Salen tres capas: el frente, la rejilla y el fondo.", async (g) => { g.encuadra([365, 590, 960, 800]); g.espera(1) }),
      E("El frente lleva las letras caladas, en español.", async (g) => { g.encuadra([380, 610, 565, 785]); g.espera(1) }),
      E("Cambia el tamaño: más grande, letras más fuertes.", async (g) => { g.encuadra([370, 590, 945, 830]); await g.escribe(g.campo(/^Lado/), "450", 1800); g.espera(1) }),
      E("Atrás van luces LED, que se compran aparte. Aquí bajas la tabla para programarlas.", async (g) => { await g.apunta(g.boton(/^Bajar la tabla de LEDs/)); g.espera(1) }),
      E("El archivo es gratis en hetnacnc.com."),
    ], { lienzo: [4, 215, 976, 1096] }),
  "corto-mandalas": corto("patrones-radiales", ["Arte de pared", "en capas"], 1,
    { titulo: "Arte de pared en capas para láser, sin dibujar nada", etiquetas: "mandala, arte en capas, corte laser, decoracion mdf, dxf gratis" },
    [
      E("Arte de pared en capas, sin dibujar nada.", async (g) => { await g.clic(g.boton("Ondulado"), 1500); g.espera(1) }),
      E("Toca un ejemplo y cambia todo el dibujo.", async (g) => { await g.clic(g.boton("Remolino"), 1500); g.espera(1); await g.clic(g.boton("Espiral clásica"), 1500); g.espera(1) }),
      E("Sube los lados y se va haciendo redondo.", async (g) => { await g.escribe(g.campo(/^Lados/), "8", 1500); g.espera(1) }),
      E("Tú decides cuántas capas lleva.", async (g) => { await g.escribe(g.campo(/^Capas/), "12", 1500); g.espera(1) }),
      E("Descarga gratis y prueba primero en chico.", DXF),
      E("Inventa el tuyo en hetnacnc.com."),
    ]),
  "corto-incrustaciones": corto("incrustaciones", ["Madera dentro", "de madera"], 1,
    { titulo: "Incrustaciones en madera con router CNC: pieza y bolsillo", etiquetas: "incrustaciones, inlay, router cnc, carpinteria, letras de madera" },
    [
      E("Letras de una madera metidas en otra, y que sí entren."),
      E("Escribe el texto. Sale el hueco y sale la pieza.", async (g) => { await g.escribe(g.p.locator("main input").first(), "RIVERA", 1300); g.espera(1) }),
      E("Dile qué fresa usas: redondea las esquinas para que coincidan.", async (g) => { await g.clic(g.boton(/^1\/4"/), 1500); g.espera(0.9); await g.clic(g.boton(/^1\/8"/), 1500); g.espera(0.5) }),
      E("Ajusta la holgura con una prueba en tu madera.", async (g) => { await g.apunta(g.campo(/^Holgura por lado/)); g.espera(1) }),
      E("Descarga gratis para router o láser.", DXF),
      E("Pruébalo en hetnacnc.com."),
    ]),
  "corto-maceta-lamina": corto("maceta-lamina", ["Maceta de lámina", "a tu medida"], 1,
    { titulo: "Maceta de lámina para plasma: desarrollo listo y gratis", etiquetas: "maceta de lamina, corte plasma, herreria, jardinera, dxf gratis" },
    [
      E("¿Tienes plasma? Vende macetas de lámina a la medida del cliente."),
      E("Pon el ancho y el alto.", async (g) => { await g.escribe(g.campo(/^Ancho/), "500", 1000); g.espera(0.6); await g.escribe(g.campo(/^Alto/), "300", 1200); g.espera(0.8) }),
      E("Cálale el número de la casa.", async (g) => { await g.escribe(g.campo(/^Número o nombre calado/), "27", 1500); g.espera(1) }),
      E("Doblada es una sola pieza. También la puedes hacer soldada.", async (g) => { await g.p.getByText("Piezas 2D", { exact: true }).first().click(); await g.p.waitForTimeout(1500); await g.foto(); await g.apunta(g.boton("Doblada")); g.espera(1); await g.clic(g.boton("Soldada"), 1500); g.espera(1) }),
      E("Escoge el calibre y descarga gratis.", async (g) => { await g.elige(g.campo(/^Calibre de la lámina/), "16", 1300); g.espera(0.6); await DXF(g) }),
      E("Dóblala o suéldala. Está en hetnacnc.com."),
    ]),
  "corto-celosia-foto": corto("celosia-desde-imagen", ["De una foto", "a panel de lámina"], 1,
    { titulo: "Convierte la foto de una celosía en DXF para plasma", etiquetas: "celosia, corte plasma, panel decorativo, foto a dxf, herreria" },
    [
      E("¿Te mandan la foto de una celosía? Vuélvela un archivo para cortar.", async (g) => { g.imagen(g.ejemplo("celosia.jpg")); g.espera(1) }),
      E("Sube la foto y lleva los puntos a las esquinas del panel. Así la endereza.", async (g) => {
        g.imagen(null)
        const foto = g.p.locator("svg:has(image)").first(), f = await foto.boundingBox()
        // esquinas del panel en ejemplos/celosia.jpg (1700 × 1500)
        const esq = [[230, 110], [1480, 190], [1440, 1390], [190, 1330]].map(([x, y]) => [f.x + (x / 1700) * f.width, f.y + (y / 1500) * f.height])
        for (let i = 0; i < 4; i++) {
          const k = await foto.locator("circle").nth(i).boundingBox()
          await arrastra(g, [k.x + k.width / 2, k.y + k.height / 2], esq[i])
        }
        await lista(g); g.espera(1)
      }),
      E("Dile que se corta lo claro.", async (g) => { await g.clic(g.boton("Lo claro"), 500); await lista(g); g.espera(1) }),
      E("Pon la medida real de tu lámina.", async (g) => { await g.escribe(g.campo(/^Ancho/), "700", 500); await lista(g); await g.escribe(g.campo(/^Alto/), "620", 500); await lista(g); g.espera(1) }),
      E("Descarga gratis y revisa que ninguna pieza quede suelta.", DXF),
      E("Pruébalo en hetnacnc.com."),
    ], { preparar: async (p) => { await p.locator("input[type=file]").first().setInputFiles(path.join(process.env.EJEMPLOS || ".", "celosia.jpg")); await p.waitForTimeout(4000) } }),
  "corto-voronoi": corto("patron-voronoi", ["Panel de celdas", "nunca repetido"], 1,
    { titulo: "Panel Voronoi para plasma, láser o router: DXF gratis", etiquetas: "voronoi, celosia, corte plasma, panel decorativo, dxf gratis" },
    [
      E("Este panel de celdas nunca sale igual. Perfecto para divisores y lámparas.", async (g) => { await g.clic(g.boton("Otro diseño"), 1300); g.espera(0.8); await g.clic(g.boton("Otro diseño"), 1300); g.espera(0.8) }),
      E("Escoge una medida común, o escribe la tuya.", async (g) => { await g.clic(g.boton(/^Divisor/), 1800); g.espera(1); await g.clic(g.boton(/^Plafón/), 1500); g.espera(0.4) }),
      E("Junta más celdas al centro o en la orilla.", async (g) => { await g.clic(g.boton("Más al centro"), 1500); g.espera(0.8); await g.clic(g.boton("Más en la orilla"), 1500); g.espera(0.8) }),
      E("El puente es el material que queda entre huecos. No lo dejes muy delgado.", async (g) => { await g.escribe(g.campo(/^Puente/), "12", 1500); g.espera(1) }),
      E("Descarga gratis para plasma, láser o router.", DXF),
      E("Hazlo en hetnacnc.com."),
    ], { preparar: fija(60) }),
}
