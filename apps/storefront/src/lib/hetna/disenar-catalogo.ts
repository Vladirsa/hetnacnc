// Catálogo visual del inicio de "Diseñar y escanear": secciones con tarjetas
// de color, filtrables por máquina. Cada tarjeta lleva a una herramienta o a
// un modelo concreto (una caja de Boxes.py, una plantilla de empaque).

export type Proceso = "laser" | "fibra" | "router" | "plasma" | "3d" | "papel"

export const PROCESOS: { id: Proceso; nombre: string; color: string }[] = [
  { id: "laser", nombre: "Láser", color: "#FF6A1A" },
  { id: "fibra", nombre: "Láser de fibra", color: "#E11D48" },
  { id: "router", nombre: "Router", color: "#19B374" },
  { id: "plasma", nombre: "Plasma", color: "#7C3AED" },
  { id: "3d", nombre: "Impresión 3D", color: "#0EA5E9" },
  { id: "papel", nombre: "Papel", color: "#7C3AED" },
]

export type TarjetaDiseno = {
  nombre: string
  texto: string
  href: string
  icono: string
  color: string
  acceso: "gratis" | "creditos"
  // en prueba: se marca "Beta" (ronda 10, dic 2026)
  beta?: boolean
  para: Proceso[]
  // palabras extra para el buscador
  claves?: string
}

export type SeccionDiseno = {
  id: string
  titulo: string
  subtitulo: string
  ver?: { texto: string; href: string }
  tarjetas: TarjetaDiseno[]
}

const NARANJA = "#FF6A1A"
const NARANJA2 = "#FF8A4C"
const VERDE = "#19B374"
const MORADO = "#6D28D9"
const AZUL = "#0EA5E9"
const AZUL2 = "#0284C7"
const AMARILLO = "#FFC53D"
const MARINO = "#142033"
const ROSA = "#DB2777"
const GRIS = "#64748B"

export const SECCIONES: SeccionDiseno[] = [
  {
    id: "disenos-2d",
    titulo: "Diseños a tu medida",
    subtitulo: "Letreros, herrería, juegos, mascotas, bodas, hogar y más · pon tu texto y tus medidas",
    ver: { texto: "Ver los 133", href: "/disenar/disenos-2d" },
    tarjetas: [
      { nombre: "Letrero de mesa con QR", texto: "WhatsApp, pago o wifi, con tu nombre.", href: "/disenar/disenos-2d/letrero-qr", icono: "letrero", color: MORADO, acceso: "gratis", para: ["laser", "router"], claves: "menu restaurante negocio codigo" },
      { nombre: "Lotería, dominó y memorama", texto: "Con los nombres y dibujos de tu familia.", href: "/disenar/disenos-2d/loteria", icono: "anidado", color: NARANJA, acceso: "gratis", para: ["laser"], claves: "juegos mesa domino tablero" },
      { nombre: "Casa, cama y platos de mascota", texto: "Con su nombre y a su medida.", href: "/disenar/disenos-2d/casa-mascota", icono: "caja", color: NARANJA2, acceso: "gratis", para: ["router", "laser"], claves: "perro gato casita" },
      { nombre: "Portones, protecciones y barandal", texto: "Paneles calados para herrería.", href: "/disenar/disenos-2d/panel-porton", icono: "letrero", color: GRIS, acceso: "gratis", para: ["plasma", "fibra"], claves: "reja ventana herrero celosia" },
      { nombre: "Fogateros, asadores y veletas", texto: "Se arman sin soldar o con dos puntos.", href: "/disenar/disenos-2d/fogatero", icono: "caja", color: GRIS, acceso: "gratis", para: ["plasma", "fibra"], claves: "lamina rancho" },
      { nombre: "Gabinetes, ductos y catarinas", texto: "Desarrollo de lámina con su descuento.", href: "/disenar/disenos-2d/gabinete", icono: "empaque", color: AZUL2, acceso: "gratis", para: ["fibra", "plasma"], claves: "doblez industria codo transicion" },
      { nombre: "Bodas y XV", texto: "Bienvenida, plano de mesas, recuerdos y más.", href: "/disenar/disenos-2d/letrero-bienvenida", icono: "letrero", color: ROSA, acceso: "gratis", para: ["laser", "router"], claves: "evento invitacion medalla trofeo" },
      { nombre: "Cajas de bocina", texto: "Con litros, hueco y puerto calculados.", href: "/disenar/disenos-2d/caja-bocina", icono: "caja", color: MARINO, acceso: "gratis", para: ["router"], claves: "subwoofer audio auto" },
      { nombre: "Escritorio y oficina", texto: "Organizador, porta celular y base para laptop.", href: "/disenar/disenos-2d/organizador-armable", icono: "caja", color: AZUL2, acceso: "gratis", para: ["laser", "router"], claves: "monitor revistero audifonos nombre" },
      { nombre: "Llaveros, cruces y recuerdos", texto: "En lote, con un nombre en cada uno.", href: "/disenar/disenos-2d/llavero-figura-nombre", icono: "vector", color: ROSA, acceso: "gratis", para: ["laser", "router"], claves: "rosario denario iman souvenir pareja religioso" },
      { nombre: "Cartera, calcomanías y tarjetas", texto: "Piel, vinil, papel y tela.", href: "/disenar/disenos-2d/cartera-piel", icono: "vector", color: VERDE, acceso: "gratis", para: ["laser", "papel"], claves: "llavero correa patron tela aretes" },
    ],
  },
  {
    id: "cajas",
    titulo: "Cajas de madera y acrílico",
    subtitulo: "Para láser y router · juntas de dedo, bisagras, cajones, tapas",
    ver: { texto: "Ver las 170+", href: "/disenar/cajas" },
    tarjetas: [
      { nombre: "Caja con juntas de dedo", texto: "Medidas, espesor y kerf. DXF, SVG, PDF.", href: "/disenar/caja-con-juntas", icono: "caja", color: NARANJA, acceso: "gratis", para: ["laser", "router"], claves: "finger joint" },
      { nombre: "Caja con tapa y bisagra", texto: "Bisagra viva de madera, cierre opcional.", href: "/disenar/cajas/HingeBox", icono: "empaque", color: NARANJA, acceso: "gratis", para: ["laser"] },
      { nombre: "Organizador con divisores", texto: "Cuadrícula o divisiones a tu medida.", href: "/disenar/cajas/DividerTray", icono: "anidado", color: NARANJA2, acceso: "gratis", para: ["laser", "router"], claves: "charola bandeja" },
      { nombre: "Caja redonda y curva", texto: "Pared flexible con cortes vivos.", href: "/disenar/cajas/RoundedBox", icono: "torno", color: NARANJA, acceso: "gratis", para: ["laser"], claves: "flex" },
      { nombre: "Cajonera y tapa corrediza", texto: "Cajones con jaladera y rieles.", href: "/disenar/cajas/SlidingDrawer", icono: "mueble", color: NARANJA2, acceso: "gratis", para: ["laser", "router"], claves: "cajón" },
    ],
  },
  {
    id: "papel",
    titulo: "Plantillas de papel y cartón",
    subtitulo: "Regalo, repostería, cosmética · líneas de corte y doblez separadas",
    ver: { texto: "Ver las 49", href: "/disenar/plantillas-empaque" },
    tarjetas: [
      { nombre: "Caja de regalo con tapa", texto: "Base y tapa, pestañas de pegado.", href: "/disenar/plantillas-empaque?modelo=tapa-fondo", icono: "empaque", color: VERDE, acceso: "gratis", para: ["papel", "laser"] },
      { nombre: "Caja almohada", texto: "Para detalles y recuerdos.", href: "/disenar/plantillas-empaque?modelo=pillow", icono: "empaque", color: VERDE, acceso: "gratis", para: ["papel", "laser"], claves: "pillow" },
      { nombre: "Caja para pizza o pastel", texto: "Tapa unida, con solapas que entran.", href: "/disenar/plantillas-empaque?modelo=pizza", icono: "empaque", color: VERDE, acceso: "gratis", para: ["papel"], claves: "repostería" },
      { nombre: "Bolsa con asas", texto: "Fuelle, refuerzo y ojales para listón.", href: "/disenar/plantillas-empaque?modelo=bolsa-asa", icono: "tienda", color: VERDE, acceso: "gratis", para: ["papel", "laser"] },
      { nombre: "Pirámides, conos y macetas", texto: "De 3 a 10 lados, con o sin base.", href: "/disenar/plantillas-empaque?modelo=piramide", icono: "cam", color: VERDE, acceso: "gratis", para: ["papel"], claves: "cubeta vaso" },
    ],
  },
  {
    id: "texto",
    titulo: "Con tu texto o tu imagen",
    subtitulo: "Letreros, vectorizado, grabado, relieves y escaneo",
    tarjetas: [
      { nombre: "Letreros y nombres", texto: "19 letras, unidas y listas para cortar.", href: "/disenar/letreros", icono: "letrero", color: MORADO, acceso: "gratis", para: ["laser", "router"], claves: "nombre texto tipografía" },
      { nombre: "Esferas navideñas con nombre", texto: "Adornos de una pieza; varios nombres a la vez.", href: "/disenar/esferas-navidad", icono: "llavero", color: "#DC2626", acceso: "gratis", para: ["laser", "papel"], claves: "navidad esfera adorno nombre árbol regalo personalizado" },
      { nombre: "Llaveros y placas con nombre", texto: "Láser o impresión 3D, con argolla.", href: "/disenar/llaveros", icono: "llavero", color: "#DB2777", acceso: "gratis", para: ["laser", "3d"], claves: "llavero placa mascota etiqueta corazón adorno" },
      { nombre: "Placa redonda con texto en arco", texto: "Texto arriba y abajo y monograma al centro.", href: "/disenar/placa-redonda", icono: "letrero", color: MORADO, acceso: "gratis", para: ["laser", "router"], claves: "letrero redondo circular arco monograma iniciales negocio logo sello" },
      { nombre: "Incrustaciones (inlay)", texto: "Bolsillo y pieza que sí encajan.", href: "/disenar/incrustaciones", icono: "letrero", color: "#C2560A", acceso: "gratis", para: ["router", "laser"], claves: "inlay incrustacion madera contraste tabla letrero nogal maple resina" },
      { nombre: "Etiquetas en braille", texto: "Puntos a la medida estándar, acentos y ñ.", href: "/disenar/etiquetas-braille", icono: "llavero", color: "#DB2777", acceso: "gratis", para: ["3d"], claves: "braille ciegos inclusion accesibilidad señaletica baño puerta stl" },
      { nombre: "Etiquetas para cajas", texto: "Muchas de una vez; Gridfinity 36 × 11.", href: "/disenar/etiquetas-cajas", icono: "llavero", color: "#DB2777", acceso: "gratis", para: ["3d", "laser"], claves: "etiqueta label gridfinity cajon tornilleria organizador stl" },
      { nombre: "Organizador desde foto", texto: "La silueta de tus herramientas en espuma o MDF.", href: "/disenar/organizador-herramientas", icono: "vector", color: AZUL, acceso: "gratis", para: ["laser", "router", "3d"], claves: "shadow board foam espuma eva caja herramientas inserto kaizen silueta foto" },
      { nombre: "Vectorizar un logo", texto: "De JPG o PNG a DXF/SVG limpio.", href: "/disenar/vectorizador", icono: "vector", color: AZUL, acceso: "gratis", para: ["laser", "router"], claves: "imagen foto" },
      { nombre: "Imagen multicapa", texto: "Tu foto o dibujo en 2 a 5 capas, o en mandala.", href: "/disenar/imagen-multicapa", icono: "vector", color: AZUL, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "multicapa capas layered mandala 3d cuadro foto imagen arte pared sombras shadow box" },
      { nombre: "Foto para grabado láser", texto: "Tramada al tamaño y DPI de tu láser.", href: "/disenar/grabado-foto", icono: "grabado", color: AZUL2, acceso: "gratis", para: ["laser"] },
      { nombre: "Foto a relieve o litofanía", texto: "STL para tallar o imprimir.", href: "/disenar/litofania-relieve", icono: "relieve", color: AZUL2, acceso: "gratis", para: ["3d", "router"], claves: "lámpara" },
      { nombre: "Partir modelo 3D", texto: "No cabe en tu impresora: en piezas con pernos.", href: "/disenar/partir-3d", icono: "partir", color: AZUL, acceso: "gratis", para: ["3d"], claves: "dividir cortar stl grande piezas pernos imanes split cama impresora" },
      { nombre: "De STL a bloques para armar", texto: "Tu modelo o tu foto en bloques, con instructivo.", href: "/disenar/stl-a-bloques", icono: "partir", color: AZUL, acceso: "gratis", para: ["3d"], claves: "bloques ladrillos lego brick armar construir juguete mosaico pixel voxel stl foto imagen" },
      { nombre: "Generador de moldes 3D", texto: "Tu pieza en un molde de 2 partes o caja para silicona.", href: "/disenar/moldes-3d", icono: "partir", color: AZUL, acceso: "gratis", para: ["3d"], claves: "molde moldes silicona resina yeso concreto jabón jabon vela chocolate colado vaciado stl negativo" },
      { nombre: "SVG o DXF a STL", texto: "Extruye logos y letras; llaveros con placa.", href: "/disenar/svg-a-stl", icono: "extruir", color: MORADO, acceso: "gratis", para: ["3d", "router"], claves: "llavero sello 3d" },
      { nombre: "Imagen a 3D con IA", texto: "Una foto → modelo 3D con textura.", href: "/disenar/imagen-a-3d", icono: "ia", color: AMARILLO, acceso: "creditos", beta: true, para: ["3d", "router"], claves: "escaneo refacción" },
    ],
  },
  {
    id: "modelos-3d",
    titulo: "Modelos 3D a tu medida",
    subtitulo: "Para impresión 3D · mueve las medidas y descarga el STL, sin saber CAD",
    ver: { texto: "Ver todos", href: "/disenar/modelos-3d" },
    tarjetas: [
      { nombre: "Cajas Gridfinity", texto: "Cajitas y base del sistema modular de 42 mm.", href: "/disenar/modelos-3d?modelo=gridfinity-caja", icono: "anidado", color: AZUL, acceso: "gratis", para: ["3d"], claves: "gridfinity bin baseplate organizador modular cajon stl" },
      { nombre: "Florero para modo espiral", texto: "Con ondas y giro, en una sola pasada.", href: "/disenar/modelos-3d?modelo=florero-espiral", icono: "caja", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "florero jarron vase mode espiral decoracion stl" },
      { nombre: "Pantalla de lámpara", texto: "Ondulada, con aro para socket E27.", href: "/disenar/modelos-3d?modelo=pantalla-lampara", icono: "caja", color: AZUL, acceso: "gratis", para: ["3d"], claves: "pantalla lampara lamp shade e27 foco stl" },
      { nombre: "Cadena portacables", texto: "Eslabones para los cables de tu CNC.", href: "/disenar/modelos-3d?modelo=cadena-portacables", icono: "cam", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "cadena portacables drag chain eslabon cnc impresora stl" },
      { nombre: "Organizador de fresas y brocas", texto: "Agujeros a la medida de tus zancos.", href: "/disenar/modelos-3d?modelo=organizador-fresas", icono: "anidado", color: AZUL, acceso: "gratis", para: ["3d"], claves: "broca fresa end mill porta zanco router stl" },
      { nombre: "Soporte de motor NEMA 17 / 23", texto: "Escuadra con refuerzos y barrenos.", href: "/disenar/modelos-3d?modelo=soporte-nema", icono: "cam", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "motor paso a paso stepper bracket stl" },
      { nombre: "Charola con divisiones", texto: "Compartimentos para tornillos y piezas.", href: "/disenar/modelos-3d?modelo=charola-divisiones", icono: "anidado", color: AZUL, acceso: "gratis", para: ["3d"], claves: "bandeja organizador tornillos tuercas stl" },
      { nombre: "Caja con tapa a presión", texto: "Caja y tapa listas para imprimir.", href: "/disenar/modelos-3d?modelo=caja-tapa", icono: "caja", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "estuche contenedor electronica stl" },
      { nombre: "Abrazadera, escuadra y espaciadores", texto: "Herrajes de taller a tu medida.", href: "/disenar/modelos-3d?modelo=abrazadera-tubo", icono: "partir", color: AZUL, acceso: "gratis", para: ["3d"], claves: "clip tubo angulo separador buje brida stl" },
      { nombre: "Tapones para PTR y tubo", texto: "Regatones a presión a la medida de tu tubo.", href: "/disenar/modelos-3d?modelo=tapon-ptr", icono: "caja", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "tapon regaton ptr tubo cuadrado redondo pata mesa herreria stl" },
      { nombre: "Soporte de spindle y chumaceras", texto: "Abrazadera de husillo y soporte de rodamiento.", href: "/disenar/modelos-3d?modelo=soporte-husillo", icono: "cam", color: AZUL, acceso: "gratis", para: ["3d"], claves: "spindle husillo 52 65 80 chumacera rodamiento balero 608 stl" },
      { nombre: "Sujetador de mesa CNC", texto: "Clamp con ranura para tuerca T.", href: "/disenar/modelos-3d?modelo=mordaza-cnc", icono: "cam", color: AZUL, acceso: "gratis", para: ["3d"], claves: "clamp sujetador mordaza router hold down stl" },
      { nombre: "Caja para Arduino, ESP32 o Raspberry", texto: "Postes para atornillar la tarjeta y ventilación.", href: "/disenar/modelos-3d?modelo=caja-electronica", icono: "caja", color: AZUL, acceso: "gratis", para: ["3d"], claves: "caja electronica arduino esp32 raspberry pcb gabinete stl" },
      { nombre: "Bisagra y bujes", texto: "Bisagra de dos hojas y bujes con brida.", href: "/disenar/modelos-3d?modelo=bisagra", icono: "partir", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "bisagra buje casquillo brida stl" },
      { nombre: "Prueba de holguras", texto: "Calibra qué holgura usa tu impresora.", href: "/disenar/modelos-3d?modelo=prueba-holgura", icono: "anidado", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "tolerancia calibracion impresora ajuste stl" },
      { nombre: "Perilla con tuerca embebida", texto: "Para tornillos M3 a M12: prensas y topes.", href: "/disenar/modelos-3d?modelo=perilla-tuerca", icono: "torno", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "perilla knob tuerca m6 m8 prensa stl" },
      { nombre: "Macetas, lapiceros y soportes", texto: "Para casa y oficina.", href: "/disenar/modelos-3d?modelo=maceta", icono: "torno", color: AZUL2, acceso: "gratis", para: ["3d"], claves: "maceta lapicero celular gancho stl" },
    ],
  },
  {
    id: "taller",
    titulo: "Para el taller",
    subtitulo: "Muebles, anidado, rompecabezas, patrones y conversión de archivos",
    tarjetas: [
      { nombre: "Molduras y tallados", texto: "Perfiles y paneles tallados en 3D.", href: "/cam/accesorios?modo=molduras", icono: "mueble", color: "#C2560A", acceso: "gratis", para: ["router"], claves: "moldura tallado relieve panel puerta rosetón perfil fresa bola stl" },
      { nombre: "Costillas desde imagen", texto: "Pared paramétrica o banca que sigue tu imagen.", href: "/cam/accesorios?modo=costillas", icono: "mueble", color: "#C2560A", acceso: "gratis", para: ["router", "laser"], claves: "costillas paramétrico parametrico pared muro cabecera banca banco mesa ola relieve rebanado slice waffle imagen" },
      { nombre: "Mueble desde una imagen", texto: "Foto o plano → piezas listas, vistas armadas.", href: "/cam/muebles?modo=foto", icono: "mueble", color: "#C2560A", acceso: "creditos", beta: true, para: ["router", "laser"], claves: "foto plano imagen ia mueble mesa librero banco repisa ranura espiga" },
      { nombre: "Muebles de ensamble", texto: "Exhibidores y libreros sin tornillos, del catálogo.", href: "/cam/muebles?modo=foto", icono: "mueble", color: "#C2560A", acceso: "gratis", para: ["router", "laser"], claves: "exhibidor repisa estante librero ranura espiga sin tornillos stand" },
      { nombre: "Cocina y muebles de melamina", texto: "Gabinetes, libreros, roperos y cómodas a tu medida, con despiece y hojas.", href: "/cam/muebles", icono: "mueble", color: "#C2560A", acceso: "gratis", para: ["router"], claves: "gabinete closet ropero librero comoda buro zapatera mueble tv cocina melamina planos despiece" },
      { nombre: "Posavasos con nombre", texto: "Uno por invitado: redondo, cuadrado, hexagonal o corazón.", href: "/disenar/posavasos-nombre", icono: "generador", color: AMARILLO, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "posavasos coaster boda xv bautizo recuerdo nombre calibre lamina" },
      { nombre: "Marcalugares", texto: "Placa, servilletero, marcacopas o números de mesa.", href: "/disenar/marcalugares", icono: "generador", color: AMARILLO, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "marcalugares marcalugar servilletero marcacopas numero de mesa invitado boda xv bautizo graduacion place card" },
      { nombre: "Servilleteros con imagen", texto: "Sube tu temática y ponle el nombre. Al grueso del MDF.", href: "/disenar/servilleteros", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "servilletero servilleteros mdf imagen tematica fiesta infantil baby shower bautizo nombre niño niña vectorizar napkin ring holder" },
      { nombre: "Número de centro de mesa", texto: "15, XV, 18 o 50 con nombre y corona.", href: "/disenar/numero-centro-mesa", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "numero 15 xv años quinceañera centro de mesa topper pastel flores cumpleaños boda aniversario birthday number centerpiece" },
      { nombre: "Número de casa", texto: "Con calle o apellido, por calibre.", href: "/disenar/numero-casa", icono: "generador", color: NARANJA, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "numero de casa direccion placa calle apellido familia fachada domicilio lamina calibre plasma house number address sign" },
      { nombre: "Maceta de lámina", texto: "Para doblar o soldar, a tu medida.", href: "/disenar/maceta-lamina", icono: "generador", color: VERDE, acceso: "gratis", para: ["fibra", "plasma"], claves: "maceta jardinera macetero lamina calibre doblez soldar plasma jardin planter sheet metal" },
      { nombre: "Tabla de quesos con nombre", texto: "Con mango, ranura y nombre.", href: "/disenar/tabla-quesos", icono: "generador", color: AMARILLO, acceso: "gratis", para: ["router", "laser"], claves: "tabla quesos picar cocina charcuteria carnes frias nombre regalo boda router cutting board cheese" },
      { nombre: "Corazón con dos nombres", texto: "En dos mitades, de pie o cruzado.", href: "/disenar/corazon-nombres", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "corazon san valentin 14 de febrero amor amistad pareja nombres novios aniversario llavero mitades rompecabezas latido boda valentine heart couple" },
      { nombre: "Caja para rosas o chocolates", texto: "Con charola, tapa de corazón y nombres.", href: "/disenar/caja-rosas", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "router"], claves: "caja rosas eternas preservadas flores chocolates bombones fresas san valentin 14 de febrero dia de las madres regalo corazon charola rose box" },
      { nombre: "Portarretrato de pareja", texto: "Ventana de corazón, nombres y fecha.", href: "/disenar/portarretrato-pareja", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "portarretrato marco foto pareja novios san valentin 14 de febrero aniversario boda corazon tira cabina instax polaroid photo frame" },
      { nombre: "Calavera o catrina", texto: "De pie con base o cruzada.", href: "/disenar/calavera-catrina", icono: "generador", color: MORADO, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "calavera catrina dia de muertos halloween craneo cempasuchil encastre sugar skull day of the dead" },
      { nombre: "Altar de Muertos en miniatura", texto: "De 2, 3 o 7 niveles, con nombre.", href: "/disenar/altar-muertos", icono: "generador", color: MORADO, acceso: "gratis", para: ["laser", "router"], claves: "altar de muertos ofrenda dia de muertos escalones niveles calaveras miniatura encastre" },
      { nombre: "Nacimiento", texto: "Portal con apellido o figuras con base.", href: "/disenar/nacimiento", icono: "generador", color: VERDE, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "nacimiento navidad belen pesebre sagrada familia reyes magos portal nativity" },
      { nombre: "Calendario de adviento", texto: "24 cajoncitos o árbol con fichas.", href: "/disenar/calendario-adviento", icono: "generador", color: VERDE, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "calendario de adviento navidad 24 cajones cajoncitos dulces chocolates arbol fichas advent calendar" },
      { nombre: "Cruz con nombre", texto: "Con base de encastre, para bautizo, comunión o recuerdo.", href: "/disenar/cruz-nombre", icono: "generador", color: AMARILLO, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "cruz bautizo comunion funeral recuerdo nombre calibre lamina plasma" },
      { nombre: "Laberinto", texto: "Distinto cada vez, con entrada y salida.", href: "/disenar/laberinto", icono: "rompecabezas", color: AMARILLO, acceso: "gratis", para: ["laser", "fibra", "router"], claves: "laberinto maze juego niños regalo" },
      { nombre: "Soporte de celular", texto: "Capas que se pegan, a tu ángulo y tu funda.", href: "/disenar/soporte-celular", icono: "generador", color: VERDE, acceso: "gratis", para: ["laser", "router", "3d"], claves: "soporte celular telefono base escritorio tablet" },
      { nombre: "Calendario perpetuo", texto: "Cubos, ventana o fichas. Sirve todos los años.", href: "/disenar/calendario-perpetuo", icono: "generador", color: AMARILLO, acceso: "gratis", para: ["laser", "fibra", "router", "plasma", "3d"], claves: "calendario perpetuo escritorio cubos fecha mes dia año nuevo oficina regalo calibre lamina" },
      { nombre: "Anidado de piezas", texto: "Tus DXF acomodados en la hoja.", href: "/disenar/anidado-piezas", icono: "anidado", color: MARINO, acceso: "gratis", para: ["laser", "router"], claves: "nesting hoja" },
      { nombre: "Rompecabezas", texto: "Piezas a tu medida, con marco y base.", href: "/disenar/rompecabezas", icono: "rompecabezas", color: AMARILLO, acceso: "gratis", para: ["laser"], claves: "puzzle juego regalo foto" },
      { nombre: "Patrones y mandalas", texto: "Arte de pared en capas.", href: "/disenar/patrones-radiales", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "router"] },
      { nombre: "Celosía desde imagen", texto: "Tu foto de celosía → panel para plasma o láser.", href: "/disenar/celosia-desde-imagen", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "router", "plasma"], claves: "celosia foto imagen plasma panel pinterest copiar dxf" },
      { nombre: "Patrón Voronoi", texto: "Celdas irregulares: celosías, lámparas y mosaicos.", href: "/disenar/patron-voronoi", icono: "generador", color: ROSA, acceso: "gratis", para: ["laser", "router"] },
      { nombre: "Desarrollo de lámina", texto: "Conos, cuadrado a redondo y boca de pescado.", href: "/disenar/desarrollo-lamina", icono: "convertir", color: MARINO, acceso: "gratis", para: ["laser", "fibra", "plasma"], claves: "plasma paileria lamina cono reduccion transicion cuadrado redondo boca pescado tubo plantilla" },
      { nombre: "Pruebas de kerf y material", texto: "Calibra tu láser: kerf, ajuste y potencia.", href: "/disenar/pruebas-maquina", icono: "generador", color: MARINO, acceso: "gratis", para: ["laser"], claves: "kerf prueba calibrar ajuste ranura potencia velocidad lightburn matriz material" },
      { nombre: "Mapa topográfico por capas", texto: "Montañas reales de México en capas.", href: "/disenar/mapa-topografico", icono: "generador", color: VERDE, acceso: "gratis", para: ["laser", "router"], claves: "mapa topografico relieve montaña volcan capas regalo decoracion" },
      { nombre: "Reloj de palabras", texto: "La hora escrita con letras que se iluminan.", href: "/disenar/reloj-palabras", icono: "generador", color: AMARILLO, acceso: "gratis", para: ["laser"], claves: "reloj palabras word clock led arduino esp32 decoracion" },
      { nombre: "Convertir y reescalar", texto: "DXF ↔ SVG, STEP ↔ STL ↔ OBJ, otro espesor.", href: "/disenar/convertidor", icono: "convertir", color: GRIS, acceso: "gratis", para: ["laser", "router", "3d"], claves: "convertidor pulgadas step stp" },
    ],
  },
]
