// Tutoriales de CAM, simulador y calculadora. Cada paso dice lo mismo que se ve en pantalla.
const FIN = (t) => ({ tarjeta: "final", voz: t })
const INI = (t) => ({ tarjeta: "inicio", voz: t })
const maq = (g, t) => g.p.getByRole("button", { name: t }).first()

module.exports = {
  calculadora: {
    ruta: "calculadora-cnc",
    preparar: (p) => p.evaluate(() => scrollTo(0, 440)),
    video: { titulo: "¿Qué RPM y AVANCE le pongo a mi router CNC? Calculadora gratis en español", para: "Talleres de router y fresadora", etiquetas: "rpm router cnc, avance router cnc, calculadora cnc, parametros de corte mdf, velocidades y avances, melamina cnc" },
    mini: { texto: ["¿Qué RPM", "le pongo?"], resalta: 0, insignia: "Calculadora gratis", tema: "amarillo", cierre: "Calcula gratis" },
    escenas: [
      INI("¿Se te quema el corte, o rompes fresas a cada rato? Casi siempre es por la velocidad. Te enseño a calcularla en un minuto."),
      { titulo: "Abre la calculadora", voz: "Esta es la calculadora CNC de HETNA. Es gratis. Deja el modo fácil, que sólo te pide lo mínimo.", hacer: async (g) => { await g.apunta(maq(g, /Modo fácil/)); g.espera(1); await g.enfoca(maq(g, /Modo fácil/), 1.5); g.espera(1.5) } },
      { titulo: "Elige tu máquina", voz: "Primero toca la máquina que más se parece a la tuya. No es lo mismo una máquina de escritorio que un router de taller.", hacer: async (g) => { g.lejos(); await g.clic(maq(g, /Desktop \/ 3018/)); g.espera(1); await g.clic(maq(g, /1325 \/ 1530/)); g.espera(1.5) } },
      { titulo: "Material y espesor", voz: "Ahora el material y su espesor. Yo voy a cortar melamina de quince milímetros.", hacer: async (g) => { const s = g.p.locator("select").filter({ hasText: "Melamina" }).first(); const v = await s.locator("option", { hasText: "Melamina" }).first().getAttribute("value"); await g.elige(s, v); await g.p.getByRole("button", { name: /^(×|Cerrar|✕)$/ }).last().click({ timeout: 800 }).catch(() => {}); await g.escribe(g.campo(/Espesor o profundidad/), "15"); g.espera(1) } },
      { titulo: "Lee tus parámetros", voz: "Y aquí está lo que vas a poner en tu programa: las revoluciones, el avance, y cuánto bajar en cada pasada.", hacer: async (g) => { await g.scroll(440); await g.heroe([655, 100, 910, 330]); g.foco(1110, 300, 1.6); g.espera(3) } },
      { titulo: "Mira qué fresa usar", voz: "También te dice qué fresa conviene para ese trabajo, y por qué.", hacer: async (g) => { g.lejos(); await g.scroll(720); g.foco(1110, 260, 1.5); g.espera(2) } },
      { titulo: "No ignores los avisos", voz: "Baja y revisa los avisos. Si tu máquina se queda corta, la calculadora ajusta los números y te explica el motivo.", hacer: async (g) => { g.lejos(); await g.ver(g.p.getByText(/para tomar en cuenta/i).first(), 300); await g.enfoca(g.p.getByText(/para tomar en cuenta/i).first(), 1.4); g.espera(2.5) } },
      { titulo: "Llévatelo a la máquina", voz: "Copia los datos o mándatelos por WhatsApp. Son un punto de partida: haz siempre el primer corte en un retazo.", hacer: async (g) => { g.lejos(); await g.scroll(440); await g.apunta(g.boton("Copiar")); g.foco(1110, 300, 1.4); g.espera(2) } },
      FIN("Calcula los tuyos gratis en hetnacnc.com. Dime en los comentarios qué material cortas, y suscríbete para el siguiente tutorial."),
    ],
  },

  "calculadora-laser": {
    ruta: "calculadora-cnc",
    preparar: async (p) => { await p.getByText("Láser CO₂", { exact: true }).first().click(); await p.waitForTimeout(1500); await p.evaluate(() => scrollTo(0, 440)) },
    video: { titulo: "Potencia y velocidad para LÁSER CO₂: calcula según tu tubo y tu material (gratis)", para: "Talleres con láser CO₂", etiquetas: "potencia laser co2, velocidad corte laser mdf, parametros laser co2, k40 parametros, corte laser acrilico, lightburn parametros" },
    mini: { texto: ["Láser:", "potencia y", "velocidad"], resalta: 0, insignia: "Gratis", tema: "marino", cierre: "Calcula gratis" },
    escenas: [
      INI("Si tu láser no atraviesa, o deja la orilla negra, te falta ajustar potencia y velocidad. Aquí las calculas según tu tubo."),
      { titulo: "Elige láser CO₂", voz: "Entra a la calculadora CNC de HETNA y toca láser CO dos. También hay para fibra, plasma, torno e impresión 3D.", hacer: async (g) => { g.espera(1); g.foco(400, 400, 1.3); g.espera(2) } },
      { titulo: "Material y espesor", voz: "Escoge tu material y escribe el grueso. El resultado cambia al momento.", hacer: async (g) => { g.lejos(); const s = g.p.locator("select").filter({ hasText: /MDF/ }).first(); await g.ver(s); await g.apunta(s); g.espera(1); await g.escribe(g.campo(/^Espesor/), "6", 1200); g.espera(1.5) } },
      { titulo: "Lee el resultado", voz: "Aquí ves la velocidad, la potencia y las pasadas que te recomienda para empezar.", hacer: async (g) => { await g.scroll(440); await g.heroe([655, 100, 910, 330]); g.foco(1110, 300, 1.55); g.espera(2.5) } },
      { titulo: "Lee los consejos", voz: "Más abajo vienen los avisos para ese material. Nunca cortes PVC en láser: suelta un gas tóxico que daña tus pulmones y tu máquina.", hacer: async (g) => { g.lejos(); await g.seccion(/consejos para este caso|para tomar en cuenta/i, 200); g.foco(1110, 330, 1.3); g.espera(2.5) } },
      { titulo: "Haz una prueba", voz: "Cada tubo se desgasta distinto. Usa estos números de partida y afínalos con una matriz de prueba, que también es gratis en HETNA.", hacer: async (g) => { await g.ir("disenar/pruebas-maquina", 4000); await g.clic(g.boton("Material"), 1500); g.vista(1.2); g.espera(2) } },
      FIN("Calcula los tuyos gratis en hetnacnc.com. Escribe abajo de cuántos watts es tu tubo, y suscríbete para el siguiente tutorial."),
    ],
  },

  "cam-2d": {
    ruta: "cam/subir",
    video: { titulo: "De DXF a CÓDIGO G para tu router CNC, gratis y en el navegador (Mach3, GRBL)", para: "Talleres con router CNC que hoy pagan o batallan con un programa CAM", etiquetas: "dxf a gcode, generar codigo g gratis, cam gratis en español, mach3, grbl, router cnc gcode, cam online" },
    mini: { texto: ["DXF a", "código G"], resalta: 1, insignia: "Sin programas", tema: "naranja" },
    escenas: [
      INI("¿Tienes el dibujo, pero no sabes cómo pasarlo a tu router? Te enseño a sacar el código G sin instalar programas."),
      { titulo: "Sube tu DXF", voz: "Entra al CAM 2D de HETNA CNC y sube tu DXF o SVG. Yo voy a usar la pieza de ejemplo: una placa con cuatro barrenos.", hacer: async (g) => { g.espera(1); await g.clic(g.boton("Probar con una pieza de ejemplo"), 2300); g.vista(1.2); g.espera(1.5) } },
      { titulo: "Elige tu máquina", voz: "Escoge tu control: Mach3, GRBL, LinuxCNC y otros. Cada uno necesita su propio formato.", hacer: async (g) => { g.lejos(); const s = g.p.locator("select").filter({ hasText: "GRBL" }).first(); await g.ver(s); await g.apunta(s); await g.enfoca(s, 1.6); g.espera(2) } },
      { titulo: "Material y espesor", voz: "Marca el material y el espesor. Los parámetros de corte se llenan solos según lo que elijas.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Pino"), 700); g.espera(0.7); await g.clic(g.boton("MDF"), 700); g.espera(1) } },
      { titulo: "Fresa y pestañas", voz: "Elige tu fresa y deja puestas las pestañas. Son puentecitos que sostienen la pieza, para que no salga volando al final.", hacer: async (g) => { await g.ver(g.campo(/^Herramienta/)); await g.apunta(g.campo(/^Herramienta/)); g.espera(1); const c = g.campo(/^Cuántas pestañas/); await g.ver(c); await g.apunta(c); g.espera(2) } },
      { titulo: "Calcula la trayectoria", voz: "Toca calcular trayectoria. En naranja ves por dónde pasa la fresa, y a la derecha el tiempo estimado.", hacer: async (g) => { await g.clic(g.boton("Calcular trayectoria"), 5000); g.vista(1.15); g.espera(2.5) } },
      { titulo: "Mira cómo queda", voz: "En material quitado ves la pieza ya cortada, con sus barrenos y sus pestañas. Si algo está mal, lo descubres aquí y no en la madera.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Material quitado"), 3500); await g.heroe([385, 185, 800, 520]); g.vista(1.2); g.espera(2.5) } },
      { titulo: "Descarga el código", voz: "Calcular y simular es gratis y sin cuenta. Para descargar entras con tu cuenta gratis, que incluye cinco programas al mes.", hacer: async (g) => { g.lejos(); const b = g.p.getByText(/Entrar para descargar/).first(); await g.apunta(b); await g.enfoca(b, 1.5); g.espera(2.5) } },
      FIN("Pruébalo gratis en hetnacnc.com. La primera vez, corre el programa en el aire, sin tocar el material. Suscríbete para el siguiente tutorial."),
    ],
  },

  simulador: {
    ruta: "cam/simulador",
    video: { titulo: "SIMULADOR de código G gratis: mira tu programa cortar antes de romper una fresa", para: "Operadores, estudiantes y talleres de fresadora, router y torno", etiquetas: "simulador codigo g, simulador cnc gratis, simulador gcode online, aprender codigo g, simulador torno cnc, g02 g03" },
    mini: { texto: ["No rompas", "tu fresa"], resalta: 0, insignia: "Simulador gratis", tema: "marino", cierre: "Simula gratis" },
    escenas: [
      INI("Un error en el código G te cuesta la fresa, el material y el día. Revísalo aquí antes de mandarlo a tu máquina."),
      { titulo: "Abre el simulador", voz: "Este es el simulador CNC de HETNA. Es gratis, y trae ejercicios de fresadora, router y torno.", hacer: async (g) => { g.espera(1); g.foco(1000, 420, 1.2); g.espera(1.5) } },
      { titulo: "Pon tu programa", voz: "A la izquierda pegas o abres tu programa. Yo voy a usar el ejercicio de círculos, con G dos y G tres.", hacer: async (g) => { g.lejos(); await g.elige(g.p.locator("select").first(), { index: 2 }, 1200); g.foco(230, 470, 1.7); g.espera(1.5) } },
      { titulo: "Dale ciclo de inicio", voz: "Toca ciclo de inicio y la fresa empieza a cortar, línea por línea, igual que en la máquina.", hacer: async (g) => { g.lejos(); await g.clic(maq(g, /Ciclo de inicio/), 200); await g.scroll(120); for (let i = 0; i < 14; i++) { await g.foto({ d: 0.16 }); await g.p.waitForTimeout(120) } g.espera(1) } },
      { titulo: "Ve el resultado", voz: "Si no quieres esperar, toca ver resultado. Aquí está la pieza terminada, y cuánto material se quitó.", hacer: async (g) => { await g.clic(maq(g, /Ver resultado/), 2800); await g.scroll(0); await g.heroe([640, 175, 760, 440]); g.foco(1000, 420, 1.2); g.espera(2) } },
      { titulo: "También para torno", voz: "En la pestaña de torno pruebas programas de dos ejes. Si hay un choque, la simulación te avisa en qué línea pasó.", hacer: async (g) => { g.lejos(); await g.scroll(0); await g.clic(g.boton(/Torno CNC/), 1800); await g.clic(maq(g, /Ver resultado/), 2500); await g.scroll(0); g.espera(2) } },
      { titulo: "Practica con calificación", voz: "Y si estás aprendiendo, los ejercicios calificados revisan tu programa y te ponen nota.", hacer: async (g) => { await g.scroll(0); await g.clic(g.boton(/Ejercicios calificados/), 300); await g.p.getByText(/Contorno rectangular/).filter({ visible: true }).first().waitFor(); await g.p.waitForTimeout(1500); await g.foto(); g.espera(2.5) } },
      FIN("Prueba tu programa gratis en hetnacnc.com. Compártelo con quien esté aprendiendo CNC, y suscríbete para el siguiente tutorial."),
    ],
  },

  torno: {
    ruta: "cam/torno",
    video: { titulo: "PATAS DE MESA y balaustres en router con 4.º eje: diseña y simula el corte", para: "Carpinterías y talleres con eje rotativo", etiquetas: "cuarto eje cnc, torno cnc madera, balaustre cnc, pata de mesa cnc, eje rotativo router, columna salomonica cnc" },
    mini: { texto: ["Patas de", "mesa en", "4.º eje"], resalta: 2, insignia: "Diseña gratis", tema: "marino", cierre: "Diseña gratis" },
    escenas: [
      INI("Con un cuarto eje, tu router hace patas de mesa, balaustres y columnas. Te enseño a diseñarlas sin dibujar."),
      { titulo: "Elige una pieza", voz: "Entra a torno de cuatro ejes en HETNA CNC. Ya vienen listos el balaustre, la pata de mesa y la columna. Voy a tomar la pata.", hacer: async (g) => { g.espera(1); await g.clic(g.boton("Columna"), 1500); await g.clic(g.boton("Pata de mesa"), 1600); await g.heroe([50, 370, 780, 240]); g.espera(1) } },
      { titulo: "Cambia las medidas", voz: "La pieza se arma por tramos. En cada uno pones dónde empieza, dónde termina y su radio. El dibujo cambia contigo.", hacer: async (g) => { g.foco(1230, 330, 1.35); g.espera(1); await g.escribe(g.p.getByLabel(/^Radio de la bola/).first(), "24", 900); g.lejos(); g.espera(2) } },
      { titulo: "Agrega estrías", voz: "¿La quieres más elegante? Toca pata con estrías. También hay columna salomónica, con la espiral ya hecha.", hacer: async (g) => { await g.scroll(0); await g.clic(g.boton("Columna salomónica"), 1800); g.espera(1); await g.clic(g.boton("Pata con estrías"), 1800); g.espera(1.5) } },
      { titulo: "Material y máquina", voz: "Pon el material, el bloque que vas a montar y tu fresa. Mide bien el bloque: tiene que ser más grande que la pieza.", hacer: async (g) => { const c = g.campo(/^Ancho del bloque/); await g.escribe(c, "85", 900); g.espera(2) } },
      { titulo: "Genera y revisa", voz: "Genera el código G. La página revisa el programa completo: si corta de más, si choca, y cuánto tiempo tarda.", hacer: async (g) => { await g.clic(g.boton(/^Generar G-code/), 4500); g.espera(2.5) } },
      { titulo: "Mira el corte", voz: "Con ver el corte miras cómo la fresa va redondeando el bloque, pasada por pasada.", hacer: async (g) => { const b = g.boton(/Ver el corte$/); await g.clic(b, 300); for (let i = 0; i < 12; i++) { await g.foto({ d: 0.2 }); await g.p.waitForTimeout(160) } g.espera(1) } },
      FIN("Diseñar y simular es gratis en hetnacnc.com. Para descargar el programa del torno necesitas el plan Taller. Suscríbete para el siguiente tutorial."),
    ],
  },

  muebles: {
    ruta: "cam/muebles",
    video: { titulo: "Diseña una COCINA en 3D y saca el despiece: lista de corte y precio en minutos", para: "Carpinterías y talleres de melamina", etiquetas: "diseño de cocinas 3d gratis, despiece de muebles, lista de corte melamina, programa para cocinas, muebles melamina cnc, optimizador de corte" },
    mini: { texto: ["Cocina", "con", "despiece"], resalta: 2, insignia: "En 3D", tema: "naranja", cierre: "Diseña la tuya gratis" },
    escenas: [
      INI("Tu cliente quiere ver su cocina, y tú necesitas la lista de corte. Aquí salen las dos cosas del mismo diseño."),
      { titulo: "Abre el diseñador", voz: "Este es el diseñador de muebles de HETNA CNC. Empieza con una cocina de ejemplo, para que no partas de cero.", hacer: async (g) => { g.espera(1); g.foco(780, 400, 1.3); g.espera(1.5) } },
      { titulo: "Agrega muebles", voz: "A la izquierda está la biblioteca. Toca un mueble y se acomoda junto al anterior. Voy a sumar una cajonera.", hacer: async (g) => { g.lejos(); await g.clic(maq(g, /^Cajonera 3 cajones/), 2000); g.espera(1.5) } },
      { titulo: "Cambia medidas y color", voz: "Con el mueble seleccionado cambias ancho, alto, fondo y color, a la derecha.", hacer: async (g) => { g.foco(1300, 320, 1.4); g.espera(2.5) } },
      { titulo: "Abre las puertas", voz: "Abre las puertas para enseñarle a tu cliente cómo queda por dentro.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Abrir puertas"), 2200); await g.heroe([560, 165, 700, 480]); g.foco(800, 410, 1.25); g.espera(2) } },
      { titulo: "Medidas del cuarto", voz: "En cuarto pones la pared, el techo, las ventanas y las puertas. Mide en la obra, porque casi ninguna pared está derecha.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Cuarto"), 1200); g.foco(1300, 320, 1.35); g.espera(2) } },
      { titulo: "Costo aproximado", voz: "En costo ves lo que suman tableros y herrajes. Es una referencia: la mano de obra y tu ganancia las pones tú.", hacer: async (g) => { g.lejos(); await g.clic(g.boton("Costo"), 1300); g.foco(1300, 320, 1.4); g.espera(2) } },
      { titulo: "El despiece", voz: "Y en piezas y fabricar está el despiece: todas las piezas con su medida, y cómo se acomodan en cada tablero.", hacer: async (g) => { g.lejos(); await g.clic(g.boton(/Piezas y fabricar/), 3200); g.espera(1); await g.clic(g.boton(/^Piezas 2D/), 2500); g.espera(2) } },
      FIN("Diseña la tuya en hetnacnc.com. Antes de cortar toda la cocina, arma un mueble de prueba y revisa medidas. Suscríbete para el siguiente tutorial."),
    ],
  },
}
