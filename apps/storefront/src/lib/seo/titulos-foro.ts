// Títulos para Google (<title>) de temas del foro que tienen búsquedas
// concretas en Search Console. El título visible del tema (h1) no cambia: sólo
// lo que sale en el resultado de Google. Clave: slug del tema.
//
// Cómo agregar uno: el reporte «SEO semanal» de Telegram dice qué búsqueda le
// falta al título; aquí se escribe con esas palabras al inicio y sin pasar de
// ~60 caracteres (Google corta lo demás).
export const TITULOS_SEO_FORO: Record<string, string> = {
  // 27 nov 2026: «g97 cnc» (pos 10.8), «g96 cnc» (17.4), «g97 torno cnc» (7.7), «g96 y g97 cnc» (8.8)
  // 17 dic 2026: sigue en 7.8 con 93 impresiones y 0 clics. Se pone «vs» (como se
  // busca la comparación) y lo que trae que no traen los manuales: el límite G50.
  "torno-cnc-cuando-usar-g96-y-cuando-g97": "G96 vs G97 en torno CNC: cuál usar y el límite G50",
}

// Descripción a la medida (5 dic 2026): el tema de G96/G97 sigue en 8.9 con 99
// impresiones y 0 clics en 7 días. La descripción ahora contesta la duda de
// inmediato y dice qué más trae (ejemplo de código), en vez de repetir la pregunta.
export const DESCRIPCIONES_SEO_FORO: Record<string, string> = {
  "torno-cnc-cuando-usar-g96-y-cuando-g97":
    "G96 = velocidad de corte constante (m/min) para careado y torneado; G97 = RPM fijas para roscar y barrenar. Cuándo usar cada uno y para qué sirve el límite G50.",
}

// Artículos del blog del foro (17 dic 2026, Search Console): título y descripción
// para Google cuando el del artículo no se lleva clics. Clave: slug del artículo.
// Sin «| Blog Foro CNC»: con el sufijo Google cortaba el título.
export const TITULOS_SEO_BLOG: Record<string, string> = {
  // 75 impresiones en posición 4.3 y 1 clic en 7 días
  "cuanto-cobrar-por-un-trabajo-de-corte-cnc": "Cuánto cobrar por corte CNC: fórmula y ejemplo en pesos",
}

export const DESCRIPCIONES_SEO_BLOG: Record<string, string> = {
  "cuanto-cobrar-por-un-trabajo-de-corte-cnc":
    "Precio = hora-máquina + material con merma + diseño + margen. Ejemplo real: 55 min de router y ½ lámina de MDF = $714 más IVA. Sirve para router, láser y plasma.",
}
