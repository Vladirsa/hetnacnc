// Piezas comunes de los guiones de videos cortos (los guiones están en guiones/cortos*.js)
/** Escena: lo que dice la voz y lo que se hace en pantalla. */
const E = (voz, hacer = (g) => g.espera(1)) => ({ voz, hacer })
const DXF = async (g) => { const d = g.boton("DXF"); await g.ver(d); await g.apunta(d); g.espera(1) }
const corto = (ruta, texto, resalta, video, escenas, extra = {}) => ({ ruta: "disenar/" + ruta, corto: "estudio", mini: { texto, resalta }, video, escenas, ...extra })
const celular = (ruta, texto, resalta, video, escenas, extra = {}) => ({ ruta, corto: "celular", mini: { texto, resalta }, video, escenas, ...extra })

module.exports = { E, DXF, corto, celular }
