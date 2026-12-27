// El catálogo de diseños 2D (2D Studio › Diseños): qué hay y cómo se llama. Es sólo texto, para que
// la lista, el buscador y el mapa del sitio no carguen los motores; cada familia vive en su archivo
// y se baja cuando se abre uno de sus diseños (cargar.ts).
import type { ProcesoCorte } from "../procesoCorte"

export type Familia = "negocios" | "senales" | "herreria" | "industria" | "taller" | "mascotas" | "escuela" | "bodas" | "hogar" | "recuerdo" | "auto" | "jardin" | "papel" | "luz" | "premios" | "escritorio" | "llaveros" | "musica"
export type MetaDiseno = {
  id: string
  familia: Familia
  nombre: string
  texto: string
  /** otras formas de buscarlo */
  claves: string
  maquinas: ProcesoCorte[]
}
export const FAMILIAS: { id: Familia; nombre: string; texto: string }[] = [
  { id: "negocios", nombre: "Negocios y mostrador", texto: "Para cobrar, exhibir y anunciar en tu local." },
  { id: "senales", nombre: "Señales y avisos", texto: "Baños, números, directorios, estacionamiento y etiquetas en lote." },
  { id: "herreria", nombre: "Herrería", texto: "Portones, protecciones, letreros de rancho, fogateros y piezas de fijación." },
  { id: "industria", nombre: "Industria y lámina", texto: "Gabinetes, ductos, catarinas, juntas y guardas con su desarrollo." },
  { id: "taller", nombre: "Taller y plantillas", texto: "Plantillas, galgas, prensas y orden para tu propio taller." },
  { id: "mascotas", nombre: "Mascotas", texto: "Casas, camas, bases para platos y recuerdos con su nombre." },
  { id: "escuela", nombre: "Escuela y juegos", texto: "Juegos de mesa, rompecabezas y material didáctico con tu nombre." },
  { id: "bodas", nombre: "Bodas, XV y eventos", texto: "Invitaciones, letreros, plano de mesas, recuerdos, medallas y trofeos." },
  { id: "hogar", nombre: "Hogar y decoración", texto: "Árbol genealógico, percheros, biombos, faroles, vitrales y más." },
  { id: "recuerdo", nombre: "Recuerdo y religión", texto: "Cruces, denarios, cajas para rosario, capillas, recuerdos de bautizo y placas." },
  { id: "auto", nombre: "Auto, moto y audio", texto: "Cajas de bocina calculadas, aros, emblemas, marcos y cajoneras." },
  { id: "jardin", nombre: "Jardín y campo", texto: "Casitas para pájaros, estacas, jardineras y figuras de jardín." },
  { id: "escritorio", nombre: "Escritorio y oficina", texto: "Organizadores, porta celular, base para laptop, elevador de monitor y más, sin tornillos." },
  { id: "llaveros", nombre: "Llaveros y recuerdos", texto: "Llaveros con nombre o figura en lote, de pareja y recuerdos de tu ciudad con imán." },
  { id: "musica", nombre: "Música", texto: "Púas con nombre en lote, caja de kalimba y soporte de pared para tu guitarra." },
  { id: "premios", nombre: "Deportes y premios", texto: "Medalleros, cajas y cuadros para tus medallas, trofeos y medallas que se unen." },
  { id: "luz", nombre: "Luz y sombra", texto: "Con una vela LED, su sombra dibuja una figura, tu mascota, tu logo o un nombre." },
  { id: "papel", nombre: "Papel, vinil, piel y tela", texto: "Calcomanías, tarjetas, carteras, bolsas y dijes en lote." },
]
const TODAS: ProcesoCorte[] = ["co2", "fibra", "router", "plasma", "3d"]
const GRABA: ProcesoCorte[] = ["co2", "fibra", "router"]
const TABLERO: ProcesoCorte[] = ["co2", "router"]

const PLACA: ProcesoCorte[] = ["plasma", "fibra", "router"]
const LAMINAS: ProcesoCorte[] = ["fibra", "plasma", "router", "co2"]
const de = (familia: Familia, lista: Omit<MetaDiseno, "familia">[]): MetaDiseno[] => lista.map((x) => ({ ...x, familia }))

export const DISENOS_2D: MetaDiseno[] = [
  ...de("negocios", [
    { id: "letrero-qr", nombre: "Letrero de mesa con QR", texto: "Para cobrar, mandar WhatsApp o dar el wifi: el QR grabado, tu texto y su base.", claves: "exhibidor qr pago whatsapp wifi codigo mostrador transferencia clabe mercado pago", maquinas: GRABA },
    { id: "porta-menu", nombre: "Porta menú de mesa", texto: "Dos marcos y un separador donde entra la hoja por arriba, con base y tu nombre.", claves: "porta menu carta restaurante cafeteria exhibidor hoja media carta", maquinas: GRABA },
    { id: "precios-intercambiables", nombre: "Tablero de precios intercambiables", texto: "Tus productos grabados y rieles donde se cambian los números.", claves: "tablero precios numeros intercambiables menu tortilleria carniceria lista", maquinas: TABLERO },
    { id: "exhibidor-escalonado", nombre: "Exhibidor escalonado", texto: "Escalones de mostrador a la medida de tu producto, armados sin clavos.", claves: "exhibidor escalones mostrador perfumes velas jabones producto grada", maquinas: TABLERO },
    { id: "exhibidor-aretes", nombre: "Exhibidor para aretes y joyería", texto: "Panel de pie con barrenos para aretes o muescas para collares y pulseras.", claves: "exhibidor aretes collares pulseras joyeria bisuteria bazar", maquinas: GRABA },
    { id: "exhibidor-lentes", nombre: "Exhibidor para lentes, gorras o llaveros", texto: "Torre de mostrador con apoyos para lentes o ganchos para colgar.", claves: "exhibidor lentes gorras llaveros ganchos torre mostrador", maquinas: TABLERO },
    { id: "porta-tarjetas", nombre: "Porta tarjetas de presentación", texto: "Caja de mostrador para tus tarjetas, con tu nombre al frente.", claves: "porta tarjetas presentacion escritorio oficina mostrador", maquinas: TABLERO },
    { id: "abierto-cerrado", nombre: "Letrero Abierto / Cerrado con horario", texto: "De dos caras para colgar en la puerta, o con una regla que se desliza.", claves: "letrero abierto cerrado horario puerta negocio local", maquinas: TODAS },
    { id: "letrero-colgante", nombre: "Letrero colgante con ménsula", texto: "Letrero de dos caras que sale de la pared, con su brazo y su placa.", claves: "letrero bandera colgante mensula fachada herreria dos caras", maquinas: TODAS },
    { id: "sello", nombre: "Sello de madera o de lacre", texto: "Tu nombre, iniciales o logo en espejo, con su mango por discos.", claves: "sello madera lacre tinta iniciales boda jabon galletas", maquinas: GRABA },
  ]),
  ...de("senales", [
    { id: "senal-aviso", nombre: "Señal para baño, salida o no fumar", texto: "Quince señales con su figura: cambia el texto, la forma y cómo se fija.", claves: "senal letrero aviso baño hombres mujeres salida no fumar camaras extintor discapacidad señaletica", maquinas: TODAS },
    { id: "numeros-serie", nombre: "Números en serie", texto: "Del 101 al 120 o los que quieras, todos con la misma letra y listos para cortar.", claves: "numeros cuartos habitaciones hotel casilleros mesas departamentos lockers consecutivos", maquinas: TODAS },
    { id: "directorio", nombre: "Directorio con tiras cambiables", texto: "Tablero con rieles donde cada nombre es una tira que se cambia sola.", claves: "directorio oficinas edificio consultorios nombres tiras intercambiables", maquinas: TABLERO },
    { id: "placa-reservado", nombre: "Placa de estacionamiento reservado", texto: "Cajón reservado con el nombre, la figura y barrenos para poste o pared.", claves: "estacionamiento reservado cajon exclusivo grua visitas discapacidad placa", maquinas: TODAS },
    { id: "placas-lista", nombre: "Placas desde una lista", texto: "Pega tus nombres y puestos: sale una placa por renglón, todas parejas.", claves: "placas identificacion nombres puestos escritorio puertas lote excel gafete", maquinas: TODAS },
    { id: "etiquetas-qr", nombre: "Etiquetas con QR o número de serie", texto: "Un lote de etiquetas con su QR y su folio para inventario, equipos o producto.", claves: "etiquetas qr numero serie folio inventario activo fijo garantia placa datos", maquinas: ["co2", "fibra"] },
  ]),
  ...de("herreria", [
    { id: "panel-porton", nombre: "Panel calado para portón o puerta", texto: "Diez patrones a tu medida, con tu inicial, tu número o una figura al centro.", claves: "porton puerta zaguan panel calado lamina patron celosia herreria reja", maquinas: PLACA },
    { id: "proteccion-ventana", nombre: "Protección para ventana", texto: "Reja de una sola placa: barrotes, ondas, aros, rombos o sol, con orejas para fijar.", claves: "proteccion ventana reja herreria barrotes seguridad", maquinas: PLACA },
    { id: "barandal", nombre: "Barandal con paneles calados", texto: "Divide tu largo en tramos y saca los paneles, las orejas y las placas de los postes.", claves: "barandal balcon escalera terraza panel pasamanos herreria", maquinas: PLACA },
    { id: "letrero-rancho", nombre: "Letrero para entrada de rancho", texto: "El nombre calado con figuras a los lados, listo para colgar de su travesaño.", claves: "letrero rancho hacienda entrada porton nombre caballo toro ganado finca", maquinas: PLACA },
    { id: "fogatero", nombre: "Fogatero desarmable", texto: "Cuatro lados que se cruzan sin soldar, con su piso y una figura o tu apellido.", claves: "fogatero fogata brasero jardin fire pit desarmable lamina", maquinas: PLACA },
    { id: "asador", nombre: "Asador o anafre desarmable", texto: "Se guarda plano y se arma sin tornillos; la parrilla son varillas.", claves: "asador anafre parrilla carbon carne asada portatil desarmable", maquinas: PLACA },
    { id: "veleta", nombre: "Veleta con figura y rumbos", texto: "Doce figuras sobre su flecha, con los cuatro rumbos y sus rondanas.", claves: "veleta viento gallo techo rancho rumbos norte sur", maquinas: PLACA },
    { id: "placa-base", nombre: "Placa base con barrenos", texto: "Para poste, columna o máquina: medidas, barrenos, hueco al centro y peso.", claves: "placa base ancla poste columna barrenos ptr", maquinas: TODAS },
    { id: "cartelas", nombre: "Cartelas y refuerzos", texto: "Escuadras rectas o curvas con recorte para la soldadura, en la cantidad que pidas.", claves: "cartela refuerzo escuadra gusset mensula triangulo soldadura", maquinas: TODAS },
    { id: "bridas", nombre: "Bridas, arandelas y lainas", texto: "Con su círculo de barrenos, o lainas en U para nivelar máquinas.", claves: "brida arandela rondana laina calza circulo barrenos flange", maquinas: TODAS },
    { id: "rejilla-registro", nombre: "Rejilla y tapa de registro", texto: "Rejilla para agua de lluvia o tapa con su texto y huecos para levantarla.", claves: "rejilla coladera tapa registro drenaje agua luz canal", maquinas: PLACA },
  ]),
  ...de("industria", [
    { id: "tablero-electrico", nombre: "Frente de tablero eléctrico", texto: "Huecos para medidores, focos y botones, cada uno con su letrero, acomodados solos.", claves: "tablero electrico control botones pilotos medidores gabinete puerta selector", maquinas: LAMINAS },
    { id: "gabinete", nombre: "Gabinete de lámina con dobleces", texto: "Caja y tapa con sus líneas de doblez, cejas, entradas de tubo y rejillas.", claves: "gabinete caja lamina doblez dobladora desarrollo registro electrico tapa", maquinas: ["fibra", "plasma"] },
    { id: "perfiles-doblados", nombre: "Canal, ángulo, zeta, omega y charola", texto: "Dices las medidas ya doblado y sale el desarrollo con su descuento.", claves: "canal angulo charola zeta omega doblez lamina desarrollo perfil", maquinas: ["fibra", "plasma"] },
    { id: "codo-gajos", nombre: "Codo de ducto por gajos", texto: "Cada gajo desarrollado con sus marcas, para el ángulo y el radio que pidas.", claves: "codo gajos ducto tubo chimenea extraccion desarrollo hojalateria", maquinas: ["plasma", "fibra"] },
    { id: "reduccion-ducto", nombre: "Transición rectangular para ducto", texto: "Reducción centrada o con lados rectos, en cuatro caras con sus cejas.", claves: "transicion reduccion ducto rectangular tolva campana aire acondicionado", maquinas: ["plasma", "fibra"] },
    { id: "catarina", nombre: "Catarina para cadena", texto: "Para cadena 25 a 100 y de moto, con cuñero, barrenos para la masa y ventanas.", claves: "catarina sprocket cadena estrella dientes moto transmision", maquinas: ["fibra", "plasma", "router", "co2"] },
    { id: "junta", nombre: "Junta para motor, bomba o brida", texto: "Redonda, rectangular, de dos tornillos o de varios cilindros, a tu medida.", claves: "junta empaque motor bomba brida carburador escape cabeza corcho", maquinas: ["co2"] },
    { id: "guarda-banda", nombre: "Guarda para banda y poleas", texto: "Tapa que rodea las dos poleas, con ranuras de aire y el costado ya medido.", claves: "guarda proteccion banda poleas motor seguridad cubre", maquinas: ["fibra", "plasma"] },
  ]),
  ...de("taller", [
    { id: "plantilla-esquinas", nombre: "Plantilla para redondear esquinas", texto: "Los radios que tú escribas, cuatro por plantilla, para router con balero.", claves: "plantilla radios esquinas redondear router balero carpinteria", maquinas: TABLERO },
    { id: "plantilla-barrenos", nombre: "Plantilla para jaladeras y bisagras", texto: "Marca los barrenos siempre en el mismo lugar, con su tope para la orilla.", claves: "plantilla jaladeras bisagras cazoleta 35 barrenos cocina puertas", maquinas: TABLERO },
    { id: "galgas", nombre: "Galgas de radios y ángulos", texto: "Un juego con las medidas que escribas, cada una con su número.", claves: "galgas radios angulos medir plantilla comparar", maquinas: ["co2", "fibra", "router"] },
    { id: "panel-herramienta", nombre: "Panel de herramienta con ganchos", texto: "Tablero ranurado con ganchos y porta desarmadores que se cambian de lugar.", claves: "panel herramienta ganchos perforado pegboard taller pared orden", maquinas: TABLERO },
    { id: "mesa-sacrificio", nombre: "Mesa de sacrificio con barrenos", texto: "La cuadrícula de barrenos de tu router, con letras y números en cada hilera.", claves: "mesa sacrificio cama router barrenos tuerca t inserto mdf", maquinas: ["router"] },
    { id: "prensas-cnc", nombre: "Topes, cuñas y prensas para CNC", texto: "Levas, cuñas, topes y puentes para sujetar la hoja sin prensas de metal.", claves: "prensas topes cuñas leva sujetar router cnc clamps", maquinas: ["router", "co2"] },
    { id: "porta-brocas", nombre: "Porta brocas, puntas y fresas", texto: "Escribe tus medidas en milímetros o pulgadas y salen los huecos con su letrero.", claves: "porta brocas puntas fresas organizador medidas pulgadas", maquinas: TABLERO },
  ]),
  ...de("mascotas", [
    { id: "casa-mascota", nombre: "Casa para perro o gato", texto: "Cuatro tallas o tus medidas, con su nombre, piso levantado y techo de dos aguas.", claves: "casa perro gato mascota perrera madera techo", maquinas: ["router", "co2"] },
    { id: "base-platos", nombre: "Base para platos de mascota", texto: "Uno, dos o tres platos a la altura que necesita, con su nombre al frente.", claves: "platos comedero perro gato mascota base elevada", maquinas: TABLERO },
    { id: "cama-mascota", nombre: "Cama de madera para mascota", texto: "A la medida del colchón, con el frente bajo y su nombre.", claves: "cama perro gato mascota madera colchon", maquinas: ["router", "co2"] },
    { id: "silueta-mascota", nombre: "Silueta de tu mascota desde una foto", texto: "Sube su foto y sale de pie con base, para la pared o como llavero.", claves: "silueta foto perro gato mascota llavero recorte", maquinas: TODAS },
    { id: "urna-mascota", nombre: "Urna o placa de recuerdo", texto: "Con su nombre, fechas y frase; la urna se calcula según lo que pesaba.", claves: "urna cenizas mascota recuerdo placa perro gato huella", maquinas: TABLERO },
    { id: "cuidado-perro", nombre: "Letrero de cuidado con el perro", texto: "Con la silueta de tu perro desde una foto, grabado o calado en lámina.", claves: "cuidado perro letrero aviso puerta silueta foto", maquinas: TODAS },
  ]),
  ...de("escuela", [
    { id: "domino", nombre: "Dominó con nombre y caja", texto: "Doble seis o doble nueve, con su caja y tu nombre en la tapa.", claves: "domino fichas mula juego mesa caja", maquinas: TABLERO },
    { id: "loteria", nombre: "Lotería personalizada", texto: "Tus propias cartas: nombres, apodos y dibujos; las tablas se revuelven solas.", claves: "loteria tablas cartas juego familia mexicana", maquinas: ["co2"] },
    { id: "memorama", nombre: "Memorama", texto: "Con dibujos o con tus palabras para estudiar inglés, tablas o capitales.", claves: "memorama memoria pares cartas juego escuela ingles", maquinas: TABLERO },
    { id: "tangram", nombre: "Tangram con charola", texto: "Las siete piezas con su charola y el nombre de quien juega.", claves: "tangram geometria figuras rompecabezas escuela", maquinas: TABLERO },
    { id: "ajedrez-damas", nombre: "Ajedrez y damas", texto: "Tablero grabado y 32 piezas planas que se paran en su base, o fichas de damas.", claves: "ajedrez damas tablero piezas rey reina peon juego", maquinas: TABLERO },
    { id: "juegos-tablero", nombre: "Gato, serpientes y parchís", texto: "Tres juegos de tablero con sus fichas y el nombre de la familia.", claves: "gato serpientes escaleras parchis ludo tablero juego", maquinas: TABLERO },
    { id: "nombre-encaje", nombre: "Rompecabezas con su nombre", texto: "Cada letra sale de su hueco y se vuelve a meter, con una figura al final.", claves: "rompecabezas nombre letras encaje niños bebe didactico", maquinas: TABLERO },
    { id: "material-didactico", nombre: "Reloj, ábaco y tablas", texto: "Para aprender la hora, contar y multiplicar, con el nombre del niño.", claves: "reloj abaco tablas multiplicar didactico escuela montessori", maquinas: TABLERO },
    { id: "dinosaurio-encastre", nombre: "Dinosaurio de encastre", texto: "Tres dinosaurios que se arman sin pegamento, del tamaño que quieras.", claves: "dinosaurio animal encastre armable 3d puzzle costillas", maquinas: ["co2", "router", "fibra"] },
    { id: "medidor-crecimiento", nombre: "Medidor de crecimiento", texto: "Regla de pared en centímetros, con su nombre, partida en tramos.", claves: "medidor crecimiento estatura regla niños pared", maquinas: TABLERO },
    { id: "mapa-mexico", nombre: "Mapa de México por estados", texto: "Rompecabezas de los estados con su nombre, o de una pieza grabado para la pared.", claves: "mapa mexico estados republica rompecabezas escuela geografia", maquinas: TABLERO },
    { id: "torre-dados", nombre: "Torre de dados con bandeja", texto: "Los dados caen por tres rampas y salen a la bandeja; con tu nombre o figura al frente.", claves: "torre dados rol juegos de mesa bandeja tirar dados regalo jugador calabozos tablero", maquinas: TABLERO },
    { id: "bandeja-dados", nombre: "Bandeja para tirar dados", texto: "Hexagonal, octagonal, rectangular o redonda, por capas, con tu nombre en la orilla.", claves: "bandeja dados charola tirar rol juegos de mesa fieltro hexagonal regalo jugador", maquinas: TABLERO },
  ]),
  ...de("bodas", [
    { id: "invitacion-calada", nombre: "Invitación calada", texto: "En cartulina, con el frente calado, los nombres al centro y su tarjeta de adentro.", claves: "invitacion boda xv años bautizo cartulina papel calada", maquinas: ["co2"] },
    { id: "letrero-bienvenida", nombre: "Letrero de bienvenida con base", texto: "Grande y de pie, con nombres, fecha y adorno; las patas se quitan para guardarlo.", claves: "letrero bienvenida boda xv entrada recepcion patas", maquinas: TABLERO },
    { id: "plano-mesas", nombre: "Plano de mesas con nombres", texto: "Pegas la lista de invitados por mesa y sale el tablero o una placa por mesa.", claves: "plano mesas invitados lista boda seating acomodo", maquinas: TABLERO },
    { id: "caja-recuerdo", nombre: "Caja de recuerdo por invitado", texto: "Una cajita con tapa para cada nombre de tu lista, con adorno y fecha.", claves: "caja recuerdo invitados boda bautizo nombres regalo", maquinas: TABLERO },
    { id: "medallas-liston", nombre: "Medallas con listón", texto: "Una lista de lugares o categorías y sale una medalla para cada renglón.", claves: "medallas liston torneo escuela premio lugar carrera", maquinas: ["co2", "fibra", "router"] },
    { id: "trofeo-base", nombre: "Trofeo con base", texto: "Copa, estrella, arco o figura, con el nombre de quien gana en la base.", claves: "trofeo reconocimiento premio copa estrella torneo base", maquinas: TABLERO },
    { id: "arbol-firmas", nombre: "Árbol de huellas o de firmas", texto: "Tablero con árbol para dejar la huella, o con hojas y corazones para firmar.", claves: "arbol huellas firmas invitados boda bautizo libro", maquinas: TABLERO },
    { id: "porta-anillos", nombre: "Porta anillos", texto: "Corazón, redondo o rectangular, para amarrar con listón o con los anillos parados.", claves: "porta anillos boda alianzas argollas liston", maquinas: TABLERO },
    { id: "alcancia-sobres", nombre: "Alcancía para sobres", texto: "Caja grande con ranura en la tapa, nombres y adorno al frente.", claves: "alcancia sobres boda regalo dinero caja buzon", maquinas: TABLERO },
    { id: "caja-vino", nombre: "Caja para botella de vino o tequila", texto: "Para una o dos botellas, con los nombres, la fecha o tu logo grabados en la tapa.", claves: "caja botella vino tequila mezcal regalo boda empresa corporativo navidad padrinos", maquinas: TABLERO },
  ]),
  ...de("hogar", [
    { id: "arbol-genealogico", nombre: "Árbol genealógico", texto: "Escribes la familia por generaciones y sale el árbol con una ficha por nombre.", claves: "arbol genealogico familia abuelos nietos nombres cuadro", maquinas: TABLERO },
    { id: "mapa-calles", nombre: "Mapa de calles en cuadro", texto: "Sube la imagen de un mapa y sale grabado, con un corazón en tu lugar y su fecha.", claves: "mapa calles ciudad cuadro recuerdo lugar corazon", maquinas: ["co2"] },
    { id: "porta-llaves", nombre: "Porta llaves y perchero", texto: "Tabla con tu texto y ganchos que entran por ranura, de uno a doce.", claves: "porta llaves perchero ganchos entrada casa ropa", maquinas: TABLERO },
    { id: "biombo", nombre: "Biombo calado", texto: "Las hojas que quieras, con diez patrones y sus barrenos para bisagra.", claves: "biombo separador celosia hojas bisagra division cuarto", maquinas: ["router", "co2"] },
    { id: "celosia-arquitectura", nombre: "Celosía, cenefa y panel de escalera", texto: "Paneles rectos, cenefas de orilla ondulada y paneles con la inclinación de tu escalera.", claves: "celosia cenefa plafon escalera barandal panel calado moldura", maquinas: ["router", "co2", "plasma", "fibra"] },
    { id: "farol", nombre: "Farol o porta velas", texto: "Cuatro caras caladas con patrón o figura, para vela de led.", claves: "farol lampara vela led portavelas calado luz", maquinas: TABLERO },
    { id: "vitral", nombre: "Vitral de acrílico", texto: "Emplomado en una pieza y cada vidrio de color cortado aparte para embonar.", claves: "vitral vidrio acrilico color emplomado colibri ventana", maquinas: TABLERO },
    { id: "salvamanteles", nombre: "Salvamanteles", texto: "Roseta, patrón calado o con el nombre de la familia, en juego.", claves: "salvamanteles portaollas mesa cocina roseta calado", maquinas: TABLERO },
    { id: "especiero", nombre: "Especiero y porta botellas", texto: "Dices cuántos frascos o botellas y su medida, y sale el mueble armable.", claves: "especiero especias frascos cocina vino botellas cava estante", maquinas: ["router", "co2"] },
    { id: "casillero-fotos", nombre: "Casillero de fotos", texto: "Marco para varias fotos con título y fecha debajo de cada una.", claves: "fotos marco portarretratos casillero collage recuerdos", maquinas: TABLERO },
    { id: "contorno-foto", nombre: "Contorno de una foto o dibujo", texto: "El puro contorno en una sola pieza, como de alambre, para pared o con base.", claves: "contorno silueta linea alambre foto dibujo decoracion pared", maquinas: ["co2", "router", "fibra", "plasma"] },
    { id: "charola-servir", nombre: "Charola para servir con nombre", texto: "Con asas en las cabeceras y el nombre de la familia grabado en el piso.", claves: "charola bandeja servir desayuno cama cocina asas regalo boda familia nombre", maquinas: TABLERO },
    { id: "tabla-receta", nombre: "Tabla con la receta de la familia", texto: "La receta de la abuela grabada en una tabla, con mango o para colgar en la cocina.", claves: "tabla picar receta abuela mama cocina regalo dia de las madres grabada recuerdo", maquinas: TABLERO },
    { id: "sujetalibros", nombre: "Sujetalibros con figura o inicial", texto: "Con la figura recortada o grabada y el nombre; se arma sin tornillos y sale el par.", claves: "sujetalibros apoyalibros librero libros figura inicial nombre regalo maestro lector", maquinas: TABLERO },
    { id: "joyero", nombre: "Joyero con divisiones y nombre", texto: "Caja con tapa grabada y los espacios que digas para aretes, anillos y relojes.", claves: "joyero alhajero caja joyas aretes anillos relojes divisiones nombre regalo xv mama", maquinas: TABLERO },
    { id: "repisa-hexagonal", nombre: "Repisas hexagonales en panal", texto: "Dices cuántas y de qué tamaño; salen iguales para acomodarlas en panal en la pared.", claves: "repisa hexagonal panal pared estante decoracion sala recamara plantas flotante", maquinas: TABLERO },
    { id: "vitrina-coleccion", nombre: "Vitrina de pared para tu colección", texto: "Niveles a la medida de tus autos a escala o figuras, con letrero arriba.", claves: "vitrina exhibidor coleccion autos escala hot carritos figuras funko juguetes pared estante", maquinas: TABLERO },
    { id: "panel-ondas", nombre: "Panel de pared con ondas", texto: "Costillas numeradas que juntas dibujan ondas, dunas o una gota; para sala o recepción.", claves: "panel pared ondas parametrico costillas decoracion cabecera recepcion muro listones 3d", maquinas: TABLERO },
    { id: "banquito", nombre: "Banquito de encastre con nombre", texto: "Cuatro piezas que entran a presión, sin tornillos, con el nombre en el asiento.", claves: "banco banquito taburete nino escalon mueble encastre sin tornillos cnc triplay", maquinas: TABLERO },
    { id: "mesita-encastre", nombre: "Mesita de encastre de tres piezas", texto: "Dos patas cruzadas y la cubierta redonda, cuadrada o hexagonal, sin tornillos.", claves: "mesa mesita auxiliar lateral buro centro mueble encastre sin tornillos cnc triplay", maquinas: TABLERO },
    { id: "zapatera", nombre: "Zapatera de encastre a tu medida", texto: "Dices el ancho, los niveles y el alto libre, y sale el mueble sin tornillos.", claves: "zapatera zapatos estante entrada recamara mueble encastre sin tornillos cnc triplay", maquinas: TABLERO },
  ]),
  ...de("recuerdo", [
    { id: "placa-conmemorativa", nombre: "Placa conmemorativa", texto: "Para panteón, inauguración o reconocimiento: nombre, fechas, frase y símbolo.", claves: "placa conmemorativa panteon lapida memoria inauguracion reconocimiento", maquinas: TODAS },
    { id: "nicho-capilla", nombre: "Nicho o capilla", texto: "A la medida de tu imagen, de encastre, con arco, texto al pie y techo.", claves: "nicho capilla santo virgen altar imagen religion", maquinas: TABLERO },
    { id: "recuerdo-bautizo", nombre: "Recuerdo de bautizo o comunión", texto: "Con cruz, paloma o cáliz, nombre y fecha; de pie o para colgar, en lote.", claves: "recuerdo bautizo comunion confirmacion cruz paloma caliz", maquinas: TABLERO },
    { id: "cuadro-capas", nombre: "Cuadro por capas y vía crucis", texto: "Corazón, cruz o tu imagen con resplandor en capas, o las 14 estaciones.", claves: "capas via crucis sagrado corazon santo resplandor cuadro iglesia", maquinas: TABLERO },
    { id: "cruces-lote", nombre: "Cruces para rosario y dije", texto: "Seis estilos, lisas o caladas, con su agujero y un nombre distinto en cada una.", claves: "cruz cruces rosario dije colgante bautizo primera comunion confirmacion recuerdo lote nombre", maquinas: TODAS },
    { id: "denario-coche", nombre: "Denario para el coche o la bolsa", texto: "Una rueda con diez bolitas y su cruz al centro, con nombre y agujero para listón.", claves: "denario decenario rosario coche carro bolsa oracion cuentas cruz recuerdo", maquinas: TODAS },
    { id: "caja-rosario", nombre: "Caja para rosario con cruz", texto: "A la medida del rosario, con la cruz encimada o grabada, el nombre y la fecha.", claves: "caja rosario estuche cruz bautizo comunion padrinos recuerdo regalo", maquinas: TABLERO },
    { id: "cruz-ganchos", nombre: "Cruz de pared para colgar el rosario", texto: "Con uno o tres ganchos que entran a presión, tu apellido y una frase.", claves: "cruz pared gancho colgar rosario familia bendicion hogar perchero", maquinas: TABLERO },
  ]),
  ...de("auto", [
    { id: "caja-bocina", nombre: "Caja para bocina o subwoofer", texto: "Pones los litros y el hueco, y sale la caja con el largo de su puerto calculado.", claves: "caja bocina subwoofer bajo audio carro puerto litros", maquinas: ["router", "co2"] },
    { id: "aros-bocina", nombre: "Aros separadores para bocina", texto: "De 5 a 12 pulgadas y ovalada, con sus barrenos, para dar espacio en la puerta.", claves: "aro separador bocina adaptador puerta carro 6x9", maquinas: ["router", "co2"] },
    { id: "emblema-club", nombre: "Emblema o placa de club", texto: "Escudo, redondo o placa, con figura, nombre y ciudad, en una o dos capas.", claves: "emblema club moto carro escudo placa insignia", maquinas: TODAS },
    { id: "marco-estereo", nombre: "Marco de estéreo y base de celular", texto: "Marco para estéreo sencillo o doble, o base inclinada para celular y GPS.", claves: "estereo radio din marco tablero celular gps base carro", maquinas: TABLERO },
    { id: "cajonera-camioneta", nombre: "Cajonera para camioneta", texto: "A la medida de tu batea o vagoneta, con los cajones que quieras.", claves: "cajonera camioneta herramienta batea van cajones pickup", maquinas: ["router"] },
  ]),
  ...de("jardin", [
    { id: "casita-pajaros", nombre: "Casita y comedero para pájaros", texto: "Para anidar, con entrada a la medida del pájaro, o comedero abierto por dos lados.", claves: "casita pajaros nido comedero aves jardin semilla", maquinas: ["router", "co2"] },
    { id: "etiquetas-plantas", nombre: "Etiquetas con estaca para plantas", texto: "Una lista de nombres y sale una estaca por planta, en hoja, óvalo o rectángulo.", claves: "etiqueta estaca planta huerto vivero nombre hierbas", maquinas: ["co2", "router", "fibra"] },
    { id: "jardinera", nombre: "Jardinera de madera", texto: "A la medida, con o sin patas, desagüe en el piso y tu texto al frente.", claves: "jardinera maceta macetero madera plantas huerto patas", maquinas: ["router"] },
    { id: "enredadera", nombre: "Panel para enredadera", texto: "Abanico de varas o panel con arco y diez patrones, con estacas para clavar.", claves: "enredadera trepadora panel celosia espaldera abanico jardin", maquinas: ["router", "co2", "plasma", "fibra"] },
    { id: "figura-jardin", nombre: "Figuras de jardín con estaca", texto: "Mariposa, gallo, cactus o tu propio dibujo, con una o dos estacas y letrero.", claves: "figura jardin estaca adorno mariposa gallo silueta lamina", maquinas: ["co2", "router", "fibra", "plasma"] },
  ]),
  ...de("papel", [
    { id: "calcomanias", nombre: "Calcomanías en planilla", texto: "Una lista de textos y sale una calcomanía por renglón, con figura o logotipo.", claves: "calcomania sticker etiqueta escolar vinil planilla logo", maquinas: ["co2"] },
    { id: "vinil-vasos", nombre: "Vinil para vasos y termos", texto: "El dibujo ya sale curvo para vasos cónicos, recto para tazas y en espejo si quieres.", claves: "vinil vaso termo taza conico plantilla transferencia", maquinas: ["co2"] },
    { id: "tarjeta-3d", nombre: "Tarjeta que se abre en 3D", texto: "Un pastel de pisos que se levanta al abrirla, con tu figura arriba y tu texto.", claves: "tarjeta 3d pop up kirigami cumpleanos papel felicitacion", maquinas: ["co2"] },
    { id: "sobre-etiqueta", nombre: "Sobre y etiqueta colgante", texto: "Sobre a la medida de tu tarjeta, o etiquetas con agujero y tu marca en lote.", claves: "sobre etiqueta colgante marca ropa invitacion papel", maquinas: ["co2"] },
    { id: "cartera-piel", nombre: "Cartera y tarjetero de piel", texto: "Con bolsas para tarjetas, iniciales y los agujeros de costura que coinciden.", claves: "cartera tarjetero piel cuero costura billetera", maquinas: ["co2"] },
    { id: "llavero-correa-funda", nombre: "Llavero, correa y funda de piel", texto: "Llaveros en lote, correas con hebilla y fundas a la medida de tu herramienta.", claves: "llavero correa collar cinturon funda piel cuero herramienta", maquinas: ["co2"] },
    { id: "patron-tela", nombre: "Patrón de bolsa, cojín y mandil", texto: "Las piezas de tela a tu medida, con lo de la costura ya sumado y marcado.", claves: "patron tela bolsa cojin mandil costura molde ropa", maquinas: ["co2"] },
    { id: "aretes-dijes", nombre: "Aretes y dijes en lote", texto: "Figura, gota calada, aro o nombre, con su agujero y el par ya volteado.", claves: "aretes dijes joyeria bisuteria collar nombre pares", maquinas: ["co2", "fibra"] },
    { id: "parche-gorra", nombre: "Parches de piel para gorra en lote", texto: "Un parche por renglón, con figura o tu logo y agujeros para coser o filete.", claves: "parche gorra piel cuero leatherette chamarra mochila logo rancho negocio bordado lote", maquinas: ["co2"] },
    { id: "grabado-rodillo", nombre: "Arte para grabar vasos y termos en rodillo", texto: "Una franja por nombre, a la medida del vaso, lista para el rodillo de tu láser.", claves: "termo vaso taza rodillo rotativo grabado laser nombres lote franja regalo personalizado", maquinas: ["co2", "fibra"] },
  ]),
  ...de("premios", [
    { id: "medallero-nombre", nombre: "Medallero de pared con nombre", texto: "Con su nombre, su deporte y las barras que necesites para colgar las medallas.", claves: "medallero porta medallas colgar medallas pared corredor futbol natacion gimnasia nombre deporte", maquinas: TODAS },
    { id: "medallero-corredor", nombre: "Medallero con número y tiempos", texto: "Barras para medallas, un canal para tus números de corredor y tus mejores tiempos.", claves: "medallero corredor numero dorsal bib tiempos marcas maraton carrera 10k 21k 42k", maquinas: TABLERO },
    { id: "panal-medallas", nombre: "Panal de medallas para la pared", texto: "Un hexágono por medalla, con la carrera y el tiempo; crece con cada una que ganes.", claves: "panal hexagono medalla pared coleccion carreras maraton exhibidor", maquinas: TABLERO },
    { id: "base-medallas", nombre: "Base de mesa para medallas", texto: "Las medallas se paran en su ranura, cada una con su nombre grabado enfrente.", claves: "base exhibidor medallas mesa escritorio vitrina coleccion", maquinas: TABLERO },
    { id: "caja-medallas", nombre: "Caja para guardar medallas", texto: "Con charolas a la medida de tus medallas; la tapa, grabada o con ventana.", claves: "caja medallas guardar estuche charola coleccion monedas tapa ventana acrilico", maquinas: TABLERO },
    { id: "estuche-medalla", nombre: "Estuche para una medalla", texto: "Para entregarla de regalo: la tapa gira, cierra con imán y lleva el nombre.", claves: "estuche medalla caja regalo premiacion iman entrega nombre", maquinas: TABLERO },
    { id: "cuadro-carrera", nombre: "Cuadro para medalla, número y foto", texto: "Un marco con fondo para guardar juntos los recuerdos de esa carrera especial.", claves: "cuadro marco profundo medalla numero dorsal foto maraton recuerdo shadow box", maquinas: TABLERO },
    { id: "trofeo-capas", nombre: "Trofeo de tres capas", texto: "Tres siluetas encimadas que se asoman: combina madera con acrílico de color.", claves: "trofeo capas acrilico madera reconocimiento premio estrella escudo torneo", maquinas: TABLERO },
    { id: "trofeo-cruzado", nombre: "Trofeo armado en cruz", texto: "Copa, estrella o llama con dos siluetas cruzadas: se ve con volumen por todos lados.", claves: "trofeo copa 3d cruzado armado estrella llama premio torneo", maquinas: TABLERO },
    { id: "trofeo-hueco", nombre: "Trofeo con la figura en hueco", texto: "Moderno y sencillo: una forma lisa con el deporte calado y el nombre en la base.", claves: "trofeo minimalista moderno hueco calado silueta deporte premio reconocimiento", maquinas: GRABA },
    { id: "medallas-unidas", nombre: "Medallas que se unen", texto: "Una por carrera del serial: embonan entre sí y juntas completan el dibujo.", claves: "medallas rompecabezas serial serie coleccionables embonan unir carrera torneo", maquinas: TABLERO },
  ]),
  ...de("escritorio", [
    { id: "organizador-armable", nombre: "Organizador de escritorio armable", texto: "Para plumas, clips y notas, con las divisiones que quieras y tu nombre al frente.", claves: "organizador escritorio lapicero plumas clips oficina escuela nombre armable", maquinas: TABLERO },
    { id: "porta-celular-cruzado", nombre: "Porta celular de dos piezas", texto: "Dos tablitas que se cruzan sin pegamento, con figura o liso y tu nombre.", claves: "porta celular soporte telefono tableta base figura gato perro nombre escritorio regalo", maquinas: TABLERO },
    { id: "elevador-monitor", nombre: "Elevador de monitor", texto: "Sube la pantalla a tus ojos y deja lugar abajo para guardar el teclado.", claves: "elevador monitor pantalla base repisa teclado escritorio oficina", maquinas: TABLERO },
    { id: "base-laptop", nombre: "Base inclinada para laptop", texto: "Cuatro piezas a media madera: se desarma, corre el aire y sube la pantalla.", claves: "base laptop computadora soporte inclinado ventilacion escritorio portatil", maquinas: TABLERO },
    { id: "revistero-charolas", nombre: "Revistero y charolas para papeles", texto: "Revistero parado o charolas apiladas con su letrero, para carta u oficio.", claves: "revistero charola papeles documentos carta oficio archivo oficina entrada salida", maquinas: TABLERO },
    { id: "soporte-diadema", nombre: "Soporte para audífonos armable", texto: "Tres arcos que cuidan la diadema sobre una columna en cruz, con tu nombre.", claves: "soporte audifonos diadema headset gamer escritorio base nombre", maquinas: TABLERO },
  ]),
  ...de("llaveros", [
    { id: "llavero-figura-nombre", nombre: "Llaveros con figura y nombre en lote", texto: "Doce figuras, o tu logo, y una lista de nombres: sale un llavero por cada uno.", claves: "llavero figura nombre lote gato perro balon birrete graduacion fiesta recuerdo logo", maquinas: TODAS },
    { id: "llavero-forma-nombre", nombre: "Llaveros con la forma del nombre", texto: "Escribes la lista y cada llavero se corta con el contorno de su nombre.", claves: "llavero nombre contorno letras lote mochila escuela personalizado", maquinas: TODAS },
    { id: "llavero-pareja", nombre: "Llavero de pareja que embona", texto: "Corazón, círculo o rectángulo en dos mitades, cada una con su nombre.", claves: "llavero pareja rompecabezas corazon mitades amigos novios san valentin aniversario", maquinas: TODAS },
    { id: "recuerdo-ciudad", nombre: "Recuerdo de tu ciudad con imán", texto: "Dos capas con montaña, pirámide, agave o tu figura; imán o llavero, en lote.", claves: "souvenir recuerdo iman refrigerador ciudad pueblo magico turista viaje negocio llavero", maquinas: TABLERO },
  ]),
  ...de("musica", [
    { id: "puas-guitarra", nombre: "Púas de guitarra con nombre en lote", texto: "Clásica, jazz, triangular o gota; una por renglón, con agujero para collar si quieres.", claves: "pua plumilla uña guitarra bajo nombre lote banda regalo musico collar llavero", maquinas: ["co2", "fibra"] },
    { id: "kalimba", nombre: "Caja de kalimba con nombre", texto: "La caja de resonancia con su boca, las marcas de las notas y tu nombre grabado.", claves: "kalimba piano de pulgar instrumento musica caja resonancia notas regalo escuela", maquinas: TABLERO },
    { id: "soporte-guitarra", nombre: "Soporte de pared para guitarra", texto: "Placa con tu nombre y horquilla a la medida del mástil, para guitarra, bajo o ukulele.", claves: "soporte colgador gancho pared guitarra bajo ukulele violin instrumento musico estudio", maquinas: TABLERO },
  ]),
  ...de("luz", [
    { id: "cruz-sombra", nombre: "Cruz con sombra de Jesús", texto: "Con una vela LED al centro, sus paredes proyectan la figura de Jesús, un ángel o la tuya.", claves: "cruz sombra jesus luz vela led proyecta navidad semana santa lampara angel religion", maquinas: TABLERO },
    { id: "sombra-figura", nombre: "Caja con la sombra de tu figura o logo", texto: "Prende la vela LED y en la mesa aparece tu figura, tu logo o el dibujo que elijas.", claves: "caja sombra luz vela led figura logo negocio proyecta lampara centro de mesa regalo", maquinas: TABLERO },
    { id: "sombra-mascota", nombre: "Luz con la sombra de tu mascota", texto: "Con su nombre grabado; sube su foto y la sombra sale con su silueta.", claves: "mascota perro gato sombra luz vela led recuerdo regalo foto lampara", maquinas: TABLERO },
    { id: "estrella-sombra", nombre: "Estrella de Navidad con sombra", texto: "Centro de mesa en forma de estrella: la luz dibuja un ángel, un pino o un pájaro.", claves: "navidad estrella sombra angel pino paloma pajaro centro de mesa vela led adorno posada", maquinas: TABLERO },
    { id: "corazon-sombra", nombre: "Corazón con sombra y nombres", texto: "Para San Valentín, bodas o aniversario, con los nombres grabados al frente.", claves: "corazon amor san valentin boda aniversario sombra vela led mariposa flor nombres regalo", maquinas: TABLERO },
    { id: "nombre-sombra", nombre: "Nombre escrito con sombra", texto: "Un letrero que, al prender la vela, escribe el nombre en la mesa.", claves: "nombre sombra letrero vela led luz escribe regalo xv boda bautizo negocio", maquinas: TABLERO },
    { id: "escena-sombra", nombre: "Escena de sombra para la pared", texto: "Un nacimiento, un bosque, un rancho o tu imagen, en grande sobre la pared.", claves: "nacimiento navidad bosque rancho sombra pared proyecta vela led escena teatro", maquinas: TABLERO },
  ]),
]
export const disenoPorId = (id: string) => DISENOS_2D.find((d) => d.id === id)
