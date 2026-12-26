// El catálogo de diseños 2D (2D Studio › Diseños): qué hay y cómo se llama. Es sólo texto, para que
// la lista, el buscador y el mapa del sitio no carguen los motores; cada familia vive en su archivo
// y se baja cuando se abre uno de sus diseños (cargar.ts).
import type { ProcesoCorte } from "../procesoCorte"

export type Familia = "negocios" | "senales" | "herreria"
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
]
const TODAS: ProcesoCorte[] = ["co2", "fibra", "router", "plasma", "3d"]
const GRABA: ProcesoCorte[] = ["co2", "fibra", "router"]
const TABLERO: ProcesoCorte[] = ["co2", "router"]

const PLACA: ProcesoCorte[] = ["plasma", "fibra", "router"]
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
]
export const disenoPorId = (id: string) => DISENOS_2D.find((d) => d.id === id)
