// Guías de trabajo industrial (28 dic 2026): maquinados, pailería, engranes y
// moldes y troqueles. En tres meses las búsquedas de «maquinados…» mostraron el
// sitio 885 veces y dieron 1 clic: salían perfiles sueltos del directorio porque
// ninguna página usaba esas palabras.
//
// Son nacionales, sin página por ciudad: de pailería, engranes y moldes hay pocas
// empresas por estado y serían páginas vacías. Las de maquinado por estado ya
// existen (/talleres/en/<estado>/maquinado-cnc) y la guía las enlaza.
//
// Nada de precios, plazos ni certificaciones que no podamos comprobar.
import type { Guia } from "./guias"

export const GUIAS_INDUSTRIALES: Guia[] = [
  {
    slug: "maquinados-industriales",
    titulo: "Maquinados industriales en México: cotiza gratis",
    descripcion: "Maquinados industriales en acero, inoxidable, aluminio, bronce y plásticos: refacciones, prototipos y lotes. Sube tu plano y compara propuestas.",
    h1: "Maquinados industriales en México",
    intro: [
      "Un maquinado industrial es una pieza que se corta de barra, placa o fundición hasta la medida del plano: flechas, bujes, bridas, bases, coples, fixtures y refacciones para máquinas.",
      "Publica tu pieza una vez y talleres de maquinado de México te mandan su precio y tiempo de entrega. Comparas, eliges y pagas dentro de HETNA.",
    ],
    servicio: "Maquinado",
    coincide: ["Maquinado", "Fresado de metal", "Maquinado convencional (torno y fresa)"],
    materiales: ["Acero", "Acero inoxidable", "Aluminio", "Bronce"],
    tipo: "Maquinados industriales",
    cta: { href: "/cotizar?servicio=Maquinado", texto: "Pedir propuestas" },
    enMexico: "estados",
    secciones: [
      {
        titulo: "Qué piezas se maquinan",
        lista: [
          "Refacciones para máquinas: flechas, bujes, coples, poleas, levas y soportes.",
          "Bridas, tapas, bases y placas con barrenos y roscas a medida.",
          "Fixtures, gauges, plantillas y herramentales para líneas de producción.",
          "Prototipos y piezas únicas antes de pedir un lote.",
          "Producción en serie de la misma pieza, con la primera pieza aprobada por ti.",
        ],
      },
      {
        titulo: "Qué proceso necesita tu pieza",
        lista: [
          "Torno: piezas redondas, como flechas, bujes, pernos y roscas.",
          "Fresado en centro de maquinado: piezas con caras planas, cajas, ranuras y barrenos.",
          "4 y 5 ejes: piezas con caras en varios ángulos que conviene hacer en una sola sujeción.",
          "Rectificado: diámetros y caras que piden centésimas o milésimas de milímetro, sobre todo después de templar.",
          "Electroerosión por hilo o penetración: esquinas internas vivas, cuñeros y acero ya templado.",
        ],
      },
      {
        titulo: "Materiales más pedidos",
        lista: [
          "Acero 1018: bases, placas y piezas que se van a soldar.",
          "Acero 1045 y 4140: flechas, engranes y piezas con esfuerzo; aceptan temple.",
          "Inoxidable 304 y 316: alimentos, agua y ambientes corrosivos.",
          "Acero grado herramienta D2, O1 o H13: punzones, matrices y piezas de desgaste.",
          "Aluminio 6061 y 7075: piezas ligeras, fixtures y prototipos.",
          "Bronce, nylamid, acetal y UHMW: bujes, guías y piezas que rozan.",
        ],
      },
      {
        titulo: "Tolerancias y acabado",
        parrafos: [
          "Pon tolerancia sólo en las medidas que ensamblan. Como referencia: ±0.1 mm es una medida general, de ±0.02 a ±0.05 mm es trabajo de precisión, y por debajo de ±0.01 mm casi siempre pide rectificado y sube el costo.",
          "En acabado, un Ra de 3.2 µm es el normal de maquinado y 1.6 µm ya es fino. Pide 0.8 µm o menos sólo donde haya sello, balero o deslizamiento.",
        ],
      },
      {
        titulo: "Qué incluir en tu solicitud",
        lista: [
          "Plano en PDF con medidas, tolerancias y roscas; si tienes el modelo, agrégalo en STEP.",
          "Material y, si aplica, dureza, tratamiento térmico o recubrimiento.",
          "Cantidad de esta vez y cuántas piezas usas al año: un lote baja el costo por pieza.",
          "Si no hay plano: fotos de la pieza con medidas y para qué máquina es.",
          "Documentos que necesitas: certificado de material, reporte dimensional o ISO 9001. Escríbelo desde el inicio para que coticen talleres que puedan entregarlo.",
        ],
      },
    ],
    faqs: [
      { p: "¿Hacen una sola pieza o sólo lotes?", r: "Las dos cosas, según el taller. Pon la cantidad en tu solicitud y te mandan propuesta los que la aceptan. En una sola pieza pesa más la preparación de la máquina; en un lote ese costo se reparte." },
      { p: "¿Pueden hacer una refacción si no tengo el plano?", r: "Sí. Sube fotos con medidas y explica dónde trabaja la pieza. Muchos talleres copian la pieza de muestra o la dibujan; en su propuesta te dicen si necesitan tenerla en la mano." },
      { p: "¿Cuánto cuesta un maquinado industrial?", r: "Depende del material, el tamaño, las horas de máquina, las tolerancias y la cantidad. Por eso cada taller cotiza sobre tu plano: publicar la solicitud es gratis y comparas varias propuestas." },
      { p: "¿Quién ve mi plano?", r: "Tú eliges quién puede descargarlo: cualquier taller que cotiza, sólo los que autorices o sólo el que elijas. Tus datos de contacto no se comparten." },
      { p: "¿Los talleres tienen ISO 9001 o IATF 16949?", r: "Algunos sí y otros no. Si tu pieza lo requiere, escríbelo en la solicitud y pide que adjunten el certificado vigente antes de elegir la propuesta." },
    ],
    enlaces: [
      { href: "/categories/maquinado-cnc", texto: "Talleres de maquinado CNC", detalle: "Trabajos abiertos y talleres de la red" },
      { href: "/cnc/torno-cnc", texto: "Servicio de torno CNC", detalle: "Flechas, bujes y roscas" },
      { href: "/cnc/maquinado-cnc-aluminio", texto: "Maquinado de aluminio", detalle: "Aleaciones y tolerancias" },
      { href: "/cnc/fabricacion-de-engranes", texto: "Fabricación de engranes", detalle: "Qué datos dar al taller" },
      { href: "/cnc/moldes-y-troqueles", texto: "Moldes y troqueles", detalle: "Inyección, corte y embutido" },
      { href: "/cnc/paileria-industrial", texto: "Pailería industrial", detalle: "Tanques, tolvas y estructuras" },
    ],
  },
  {
    slug: "paileria-industrial",
    titulo: "Pailería industrial en México: cotiza gratis",
    descripcion: "Pailería industrial en acero al carbón e inoxidable: tanques, tolvas, ductos, bases y estructuras. Qué datos dar y cómo pedir precio a varios talleres.",
    h1: "Pailería industrial",
    intro: [
      "La pailería convierte lámina, placa y perfil en equipo: se corta, se dobla o rola y se suelda. Así se hacen tanques, tolvas, ductos, guardas, plataformas y bases para maquinaria.",
      "Publica tu trabajo con dibujo o fotos con medidas y recibe propuestas de talleres con precio y tiempo de entrega.",
    ],
    servicio: "Soldadura",
    coincide: ["Soldadura", "Herrería"],
    materiales: ["Acero", "Acero inoxidable"],
    tipo: "Pailería industrial",
    cta: { href: "/cotizar?servicio=Soldadura", texto: "Pedir propuestas" },
    enMexico: "empresas",
    secciones: [
      {
        titulo: "Qué se fabrica en pailería",
        lista: [
          "Tanques, tinas y depósitos abiertos o cerrados.",
          "Tolvas, ciclones, ductos y chimeneas.",
          "Plataformas, escaleras, barandales y pasarelas.",
          "Bases para motores y máquinas, guardas de seguridad y transportadores.",
          "Racks, carros y mesas de trabajo.",
          "Estructuras de acero para naves, techumbres y mezzanines.",
        ],
      },
      {
        titulo: "Cómo se hace",
        lista: [
          "Corte: láser de fibra para lámina, plasma para placa y oxicorte para placa muy gruesa de acero al carbón.",
          "Doblez en prensa y rolado para cilindros y conos.",
          "Soldadura: MIG para producción en acero, TIG para inoxidable y acabado limpio, electrodo para campo y placa gruesa.",
          "Maquinado de las caras que asientan: bridas, bases y alojamientos.",
          "Acabado: primer y pintura, galvanizado, o decapado y pulido en inoxidable.",
        ],
      },
      {
        titulo: "Qué material conviene",
        lista: [
          "Acero al carbón A36: estructuras, bases y tolvas. Es el más económico y lleva pintura.",
          "Lámina galvanizada: ductos y cubiertas ligeras.",
          "Inoxidable 304: alimentos, agua y equipo que se lava seguido.",
          "Inoxidable 316: contacto con sal, cloruros o químicos.",
        ],
      },
      {
        titulo: "Qué incluir en tu solicitud",
        lista: [
          "Dibujo con medidas generales, espesor de lámina o placa y tipo de perfil; un croquis a mano con medidas también sirve.",
          "Qué va a contener o cargar, temperatura y si trabaja a presión.",
          "Tipo de soldadura o prueba que pides: líquidos penetrantes, hermeticidad o radiografía.",
          "Acabado y color.",
          "Dónde se entrega y si necesitas instalación: el tamaño decide si cabe en un flete normal.",
        ],
      },
    ],
    faqs: [
      { p: "¿Qué diferencia hay entre pailería y herrería?", r: "La herrería hace sobre todo protecciones, puertas y barandales. La pailería trabaja lámina y placa para equipo industrial: cilindros, conos, tolvas y piezas que deben cerrar, cargar peso o ensamblar con maquinaria." },
      { p: "¿Pueden hacer un tanque a presión?", r: "Sólo un taller que trabaje con ese requisito. Un recipiente a presión lleva cálculo, soldadores calificados y pruebas; en México además aplica la NOM-020-STPS. Dilo en tu solicitud y pide los documentos antes de elegir." },
      { p: "¿Hacen instalación o sólo fabrican?", r: "Depende del taller. Escribe la ciudad y qué se tiene que montar para que la propuesta diga si incluye flete, maniobras e instalación." },
      { p: "¿Puedo mandar sólo una foto?", r: "Sí, con medidas. Para dar precio el taller necesita por lo menos largo, ancho, alto, espesor y material." },
    ],
    enlaces: [
      { href: "/cnc/corte-plasma", texto: "Corte plasma", detalle: "Placa y lámina de acero" },
      { href: "/cnc/corte-laser-fibra", texto: "Corte láser de fibra", detalle: "Lámina con corte fino" },
      { href: "/cnc/maquinados-industriales", texto: "Maquinados industriales", detalle: "Bridas, bases y refacciones" },
      { href: "/licitaciones-gobierno", texto: "Licitaciones de gobierno", detalle: "Contratos abiertos por estado" },
    ],
  },
  {
    slug: "fabricacion-de-engranes",
    titulo: "Fabricación de engranes a la medida en México",
    descripcion: "Engranes rectos, helicoidales, cónicos, coronas y sinfines a la medida o según muestra. Cómo sacar el módulo y qué datos dar para que te coticen bien.",
    h1: "Fabricación de engranes a la medida",
    intro: [
      "Cuando se rompe un engrane y ya no hay refacción, se puede fabricar uno nuevo a partir del plano o del que tienes en la mano, aunque le falten dientes.",
      "Publica tu engrane con sus datos y fotos, y recibe propuestas de talleres de México con precio, material y tiempo de entrega.",
    ],
    servicio: "Maquinado",
    coincide: ["Maquinado", "Fresado de metal", "Maquinado convencional (torno y fresa)"],
    materiales: ["Acero", "Bronce", "Nylon"],
    tipo: "Fabricación de engranes",
    cta: { href: "/cotizar?servicio=Maquinado", texto: "Pedir propuestas" },
    enMexico: "empresas",
    secciones: [
      {
        titulo: "Qué tipos se fabrican",
        lista: [
          "Rectos: los más comunes, para flechas paralelas.",
          "Helicoidales: más silenciosos; hay que indicar el ángulo y si la hélice es derecha o izquierda.",
          "Cónicos: para flechas que se cruzan, casi siempre a 90°.",
          "Corona y sinfín: mucha reducción en poco espacio.",
          "Cremalleras: convierten giro en movimiento recto.",
          "Catarinas y poleas dentadas: para cadena o banda.",
        ],
      },
      {
        titulo: "Cómo saber el módulo de tu engrane",
        parrafos: [
          "En un engrane recto normal, mide el diámetro exterior en milímetros y divídelo entre el número de dientes más 2. Ejemplo: 88 mm con 42 dientes son 88 ÷ 44 = módulo 2.",
          "Si no sale un número cerrado, quizá está en pulgadas. El diametral pitch (DP) es el número de dientes más 2 entre el diámetro exterior en pulgadas, y equivale a 25.4 ÷ módulo.",
          "Si el engrane está gastado, mide también la distancia entre centros de las dos flechas: ayuda al taller a confirmar el dato.",
        ],
      },
      {
        titulo: "Qué datos dar al taller",
        lista: [
          "Módulo o DP y número de dientes.",
          "Ángulo de presión: 20° es el normal; en máquinas viejas puede ser 14.5°.",
          "Ancho del diente, diámetro del barreno y medida del cuñero.",
          "En helicoidales, ángulo y mano de la hélice. En corona y sinfín, el número de entradas.",
          "Material y dureza, o para qué máquina es y cuánta carga lleva.",
          "Fotos del engrane y del que trabaja con él.",
        ],
      },
      {
        titulo: "Material y tratamiento",
        lista: [
          "Acero 1045: uso general.",
          "Acero 4140: más carga; se pide tratado.",
          "Acero 8620 cementado: diente duro por fuera y tenaz por dentro, para cajas de velocidades.",
          "Bronce: coronas que trabajan con un sinfín de acero.",
          "Nylamid o acetal: poca carga, sin ruido y con poca lubricación.",
          "Si lleva temple y mucha velocidad, pregunta si incluye rectificado del diente.",
        ],
      },
    ],
    faqs: [
      { p: "¿Pueden copiar un engrane roto?", r: "Sí, si se pueden contar los dientes completos y medir el diámetro exterior y el ancho. Manda fotos con vernier y, si te lo piden, la pieza." },
      { p: "¿Conviene cambiar sólo un engrane del par?", r: "Si el otro ya está gastado, el nuevo se acaba más rápido y hace ruido. Revisa los dos y pide precio por la pieza y por el par." },
      { p: "¿Puedo hacer un engrane en impresión 3D o láser?", r: "Para prototipos, juguetes o poca carga, sí. En el generador gratis de engranes pones módulo y dientes, y descargas el archivo. Para una máquina de producción pide acero, bronce o nylamid maquinado." },
      { p: "¿Hacen una sola pieza?", r: "Muchos talleres sí, sobre todo en refacciones. Escribe que es una pieza y si la máquina está parada, para que te digan cuál es su entrega más rápida." },
    ],
    enlaces: [
      { href: "/disenar/engranes", texto: "Generador de engranes gratis", detalle: "Para láser, router e impresión 3D" },
      { href: "/cnc/maquinados-industriales", texto: "Maquinados industriales", detalle: "Refacciones y piezas a medida" },
      { href: "/cnc/torno-cnc", texto: "Servicio de torno CNC", detalle: "Flechas y bujes" },
      { href: "/calculadora-cnc", texto: "Calculadora de avance y RPM", detalle: "Parámetros de partida" },
    ],
  },
  {
    slug: "moldes-y-troqueles",
    titulo: "Moldes y troqueles: fabricación en México",
    descripcion: "Fabricación de moldes de inyección, soplado y hule, y troqueles de corte, doblez y embutido. Aceros, procesos y qué datos dar para comparar propuestas.",
    h1: "Moldes y troqueles",
    intro: [
      "Un molde da forma a plástico, hule o metal fundido; un troquel corta, dobla o embute lámina en una prensa. Los dos se justifican cuando vas a repetir la misma pieza muchas veces.",
      "Publica tu proyecto con la pieza que quieres producir y recibe propuestas de talleres con precio, tiempo y condiciones.",
    ],
    servicio: "Maquinado",
    coincide: ["Maquinado", "Fresado de metal"],
    materiales: ["Acero", "Aluminio"],
    tipo: "Fabricación de moldes y troqueles",
    cta: { href: "/cotizar?servicio=Maquinado", texto: "Pedir propuestas" },
    enMexico: "empresas",
    secciones: [
      {
        titulo: "Qué se fabrica",
        lista: [
          "Moldes de inyección de plástico, de una o varias cavidades.",
          "Moldes de soplado para botellas y envases, y de compresión para hule y silicón.",
          "Troqueles de corte y punzonado, de doblez y de embutido.",
          "Troqueles progresivos: hacen varias operaciones en cada golpe de la prensa.",
          "Suajes para cartón, foam, piel y empaques.",
          "Reparación, ajuste y refacciones: punzones, matrices, insertos y expulsores.",
        ],
      },
      {
        titulo: "Cómo se fabrican",
        lista: [
          "Diseño del molde o troquel a partir de tu pieza.",
          "Fresado CNC en 3, 4 o 5 ejes para desbaste y formas.",
          "Electroerosión por hilo para punzones y matrices, y por penetración para detalles finos.",
          "Tratamiento térmico y rectificado.",
          "Pulido o textura, ajuste y muestra: la primera pieza que sale es la que apruebas.",
        ],
      },
      {
        titulo: "Aceros más usados",
        lista: [
          "P20: moldes de inyección de producción media; ya viene pretemplado.",
          "H13: moldes con calor y desgaste, y fundición a presión.",
          "Inoxidable para molde (tipo 420): piezas transparentes o plásticos corrosivos.",
          "D2 y O1: punzones y matrices de troquel.",
          "Aluminio 7075: moldes para prueba o lotes cortos.",
        ],
      },
      {
        titulo: "Qué incluir en tu solicitud",
        lista: [
          "Modelo 3D de la pieza que quieres producir (STEP) y plano con las medidas críticas.",
          "Material de la pieza: tipo de plástico, o calibre y acero de la lámina.",
          "Cuántas piezas por mes y por cuánto tiempo: define el acero y el número de cavidades.",
          "Máquina donde va a trabajar: toneladas, espacio entre columnas o medida de la cama.",
          "Si también quieres que el taller produzca las piezas o sólo entregue el molde.",
        ],
      },
    ],
    faqs: [
      { p: "¿De quién es el molde cuando lo pago?", r: "De quien lo acuerden, así que déjalo por escrito antes de pagar: que el molde y sus planos son tuyos, dónde se guarda y qué pasa si cambias de taller." },
      { p: "¿Cómo pruebo mi pieza antes de pagar un molde?", r: "Imprímela en 3D o maquínala en el mismo tipo de plástico para revisar forma y ensamble. Corregir un archivo cuesta mucho menos que modificar un molde de acero." },
      { p: "¿Cuántas piezas justifican un molde o troquel?", r: "Divide el costo del molde entre las piezas que vas a vender y súmalo al costo de cada una. Para pocas piezas suele convenir impresión 3D, corte láser o maquinado directo." },
      { p: "¿Reparan un molde o troquel que ya tengo?", r: "Varios talleres sí: afilan, cambian punzones, sueldan y ajustan. Manda fotos del daño, medidas y qué defecto sale en la pieza." },
    ],
    enlaces: [
      { href: "/cnc/moldes-3d-resina", texto: "Moldes 3D para resina, yeso y silicón", detalle: "Para artesanías y piezas chicas" },
      { href: "/cnc/impresion-3d", texto: "Impresión 3D", detalle: "Prueba tu pieza antes del molde" },
      { href: "/cnc/programacion-cam-5-ejes", texto: "Programación CAM de 5 ejes", detalle: "Superficies complejas" },
      { href: "/cnc/maquinados-industriales", texto: "Maquinados industriales", detalle: "Punzones, insertos y refacciones" },
    ],
  },
]
