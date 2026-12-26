// El catálogo de diseños 2D (2D Studio › Diseños): qué hay y cómo se llama. Es sólo texto, para que
// la lista, el buscador y el mapa del sitio no carguen los motores; cada familia vive en su archivo
// y se baja cuando se abre uno de sus diseños (cargar.ts).
import type { ProcesoCorte } from "../procesoCorte"

export type Familia = "negocios"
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
]
const TODAS: ProcesoCorte[] = ["co2", "fibra", "router", "plasma", "3d"]
const GRABA: ProcesoCorte[] = ["co2", "fibra", "router"]
const TABLERO: ProcesoCorte[] = ["co2", "router"]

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
]
export const disenoPorId = (id: string) => DISENOS_2D.find((d) => d.id === id)
