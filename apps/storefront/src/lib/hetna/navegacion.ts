// Datos del menú principal (auditoría del 13 nov 2026, problema 5: navegación
// demasiado extensa). Una sola fuente para la barra de computadora y el menú
// de celular.
//
// Menú principal de cinco secciones: Categorías (tienda), Fabricación (por
// tipo de proceso), Herramientas CNC, Talleres y Foro CNC. Más dos accesos
// rápidos: cotizar un trabajo y vender en HETNA.

// evento: nombre del evento de GA4 que se manda al dar clic (ver
// escucharClicsMedidos en lib/analytics/events.ts).
export type EnlaceMenu = { texto: string; href: string; detalle?: string; evento?: string }
export type GrupoMenu = { titulo: string; enlaces: EnlaceMenu[] }

// Fabricación por tipo de proceso: cada enlace lleva a la página del servicio
// (talleres y trabajos abiertos) o a su guía.
export const FABRICACION: GrupoMenu[] = [
  {
    titulo: "Corte",
    enlaces: [
      { texto: "Corte láser", href: "/categories/corte-laser" },
      { texto: "Router CNC", href: "/cnc/taller-router-cnc-mexico" },
      { texto: "Corte plasma", href: "/categories/corte-plasma" },
    ],
  },
  {
    titulo: "Maquinado",
    enlaces: [
      { texto: "Maquinado CNC", href: "/categories/maquinado-cnc" },
      { texto: "Torneado CNC", href: "/categories/torneado-cnc" },
      { texto: "4 y 5 ejes", href: "/categories/maquinado-4-y-5-ejes" },
      { texto: "Aluminio", href: "/cnc/maquinado-cnc-aluminio" },
      { texto: "Maquinados industriales", href: "/cnc/maquinados-industriales" },
      { texto: "Moldes y troqueles", href: "/cnc/moldes-y-troqueles" },
      { texto: "Pailería", href: "/cnc/paileria-industrial" },
    ],
  },
  {
    titulo: "Impresión 3D y producción",
    enlaces: [
      { texto: "Impresión 3D", href: "/categories/impresion-3d" },
      { texto: "Prototipos", href: "/categories/prototipado" },
      { texto: "Maquila por lotes", href: "/categories/maquila", evento: "clic_menu_maquila" },
    ],
  },
  {
    titulo: "Diseño y CAM",
    enlaces: [
      { texto: "Diseño 2D y 3D", href: "/categories/diseno-2d-3d" },
      { texto: "Programación CAM", href: "/categories/programacion-cam" },
      { texto: "Archivos DXF", href: "/cnc/archivos-dxf-router-cnc" },
    ],
  },
]

// Pie del menú de Fabricación
export const FABRICACION_EXTRA: EnlaceMenu[] = [
  { texto: "Cómo funciona", href: "/fabricacion" },
  { texto: "Trabajos abiertos", href: "/trabajos" },
  { texto: "Guías CNC", href: "/cnc" },
]

// Accesos rápidos (arriba del menú de celular)
export const ACCESOS_RAPIDOS: EnlaceMenu[] = [
  { texto: "Cotizar un trabajo", href: "/cotizar", detalle: "Recibe propuestas de talleres" },
  // Dic 2026: ya no hay precio al instante; el asistente de /cotizar mide el archivo
  { texto: "Sube tu archivo", href: "/cotizar?modo=archivo", detalle: "DXF, SVG o STL: vemos sus medidas" },
  { texto: "Calculadora CNC", href: "/calculadora-cnc", detalle: "Avance y RPM" },
]

// Ayuda y pedidos (prueba con 20 celulares, dic 2026): el menú no tenía Ayuda
// ni Contacto y estaban sólo en el pie, a ~9,000 px. Lupita, Marisol y Gaby
// casi se van por eso. Va en el menú de celular, con WhatsApp aparte.
export const AYUDA: EnlaceMenu[] = [
  { texto: "Rastrear mi pedido", href: "/rastrear" },
  { texto: "Devoluciones", href: "/devoluciones" },
  { texto: "Envíos", href: "/servicios/envios-hetna" },
  // Ronda 16 (marisol): sólo estaba en el pie de página
  { texto: "Formas de pago", href: "/formas-de-pago" },
  { texto: "Preguntas frecuentes", href: "/preguntas-frecuentes" },
  { texto: "Contacto", href: "/contacto" },
  // Ronda 3 (dic 2026): quien desconfía busca quiénes somos y la privacidad, y
  // sólo estaban en el pie de página.
  { texto: "Quiénes somos", href: "/quienes-somos" },
  { texto: "Aviso de privacidad", href: "/aviso-de-privacidad" },
  { texto: "Términos y condiciones", href: "/terminos-y-condiciones" },
]

// Ronda 18 (raul, mariana): Importación, Distribuidores, Paquetes y Novedades
// sólo estaban dentro de «Más secciones»; ahora a la vista.
export const PARA_EMPRESAS: EnlaceMenu[] = [
  { texto: "Cotizar por volumen", href: "/cotizar?necesidad=Producci%C3%B3n%20por%20volumen" },
  { texto: "Licitaciones de gobierno", href: "/licitaciones-gobierno" },
  { texto: "Importación", href: "/importacion" },
  { texto: "Distribuidores de máquinas", href: "/distribuidores" },
  // Ronda 20 (mariana): /paquetes aún no tiene paquetes; se oculta del menú
  { texto: "Novedades", href: "/novedades" },
]

// WhatsApp con el mensaje ya escrito: el chat en blanco no dice de dónde viene
// ni qué preguntar.
export const whatsappConTexto = (numero: string, texto: string) =>
  `https://wa.me/${numero}?text=${encodeURIComponent(texto)}`
