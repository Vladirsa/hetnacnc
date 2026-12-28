"use client"

// Carga sólo la herramienta que se abre. Si las 15 se nombraran en la página
// del servidor, Next las metería todas en el paquete del navegador (506 kB).
import dynamic from "next/dynamic"

import type { ModoArchivos } from "@/components/hetna/generador/GeneradorArchivos"
import type { ModoDecoracion } from "@/components/hetna/generador/GeneradorDecoracion"
import type { ModoNavidad } from "@/components/hetna/generador/GeneradorNavidad"
import type { ModoFiestas } from "@/components/hetna/generador/GeneradorFiestas"
import type { ModoMesa } from "@/components/hetna/generador/GeneradorMesa"
import type { ModoImagen } from "@/components/hetna/generador/GeneradorImagen"
import type { ModoLetrero } from "@/components/hetna/generador/GeneradorLetrerosPlacas"
import type { ModoLlaveroPlaca } from "@/components/hetna/generador/GeneradorLlaverosPlacas"

const GeneradorCaja = dynamic(() => import("@/components/hetna/generador/GeneradorCaja").then((m) => m.GeneradorCaja))
const GeneradorEmpaques = dynamic(() => import("@/components/hetna/generador/GeneradorEmpaques").then((m) => m.GeneradorEmpaques))
// letreros, esténcil y código QR: una sola herramienta con modos
const GeneradorLetrerosPlacas = dynamic(() => import("@/components/hetna/generador/GeneradorLetrerosPlacas").then((m) => m.GeneradorLetrerosPlacas))
// Imagen (vectorizador + grabado + relieve) y Archivos (convertidor + anidado + rebanado + SVG a STL)
const GeneradorImagen = dynamic(() => import("@/components/hetna/generador/GeneradorImagen").then((m) => m.GeneradorImagen))
const GeneradorArchivos = dynamic(() => import("@/components/hetna/generador/GeneradorArchivos").then((m) => m.GeneradorArchivos))
const MODO_IMAGEN: Record<string, ModoImagen> = { vectorizador: "vectorizar", "imagen-multicapa": "multicapa", "grabado-foto": "grabado", "litofania-relieve": "relieve", "organizador-herramientas": "organizador" }
const MODO_ARCHIVOS: Record<string, ModoArchivos> = { convertidor: "convertir", "anidado-piezas": "anidar", "rebanado-capas": "rebanar", "svg-a-stl": "extruir", "pruebas-maquina": "pruebas", "desarrollo-lamina": "lamina" }
// relojes, marcos y lámparas: Decoración
const GeneradorDecoracion = dynamic(() => import("@/components/hetna/generador/GeneradorDecoracion").then((m) => m.GeneradorDecoracion))
const MODO_DECORACION: Record<string, ModoDecoracion> = { relojes: "reloj", "marcos-portarretratos": "marco", "lamparas-capas": "lampara", "reloj-palabras": "palabras", "mapa-topografico": "mapa" }
// Navidad: esfera con nombre, copo de nieve, esfera de discos y árbol de encastre
const GeneradorNavidad = dynamic(() => import("@/components/hetna/generador/GeneradorNavidad").then((m) => m.GeneradorNavidad))
const MODO_NAVIDAD: Record<string, ModoNavidad> = { "adornos-apellido": "apellido", "esferas-navidad": "esfera", "copos-nieve": "copo", "esfera-discos": "discos", "arbol-encastre": "arbol", nacimiento: "nacimiento", "calendario-adviento": "adviento" }
// Fiestas: letreros y toppers calados de cada temporada, corona de Reyes, lámpara LED con nombres, separadores de libro, papel picado, reglas, calavera, altar de Muertos y San Valentín (corazón, caja para rosas y portarretrato)
const GeneradorFiestas = dynamic(() => import("@/components/hetna/generador/GeneradorFiestas").then((m) => m.GeneradorFiestas))
const MODO_FIESTAS: Record<string, ModoFiestas> = { "letreros-fiesta": "letrero", "corona-reyes": "corona", "lampara-led": "lampara", "separador-libro": "separador", "papel-picado": "picado", "regla-nombre": "regla", "calavera-catrina": "calavera", "altar-muertos": "altar", "corazon-nombres": "corazon-nombres", "caja-rosas": "caja-rosas", "portarretrato-pareja": "portarretrato-pareja" }
// Mesa y casa: posavasos, cruz con nombre, laberinto, soporte de celular, calendario perpetuo, marcalugares, servilleteros, número de centro de mesa, número de casa, maceta de lámina y tabla de quesos (láser, fibra, router, plasma por calibre o 3D)
const GeneradorMesa = dynamic(() => import("@/components/hetna/generador/GeneradorMesa").then((m) => m.GeneradorMesa))
const MODO_MESA: Record<string, ModoMesa> = { "posavasos-nombre": "posavasos", "cruz-nombre": "cruz", laberinto: "laberinto", "soporte-celular": "soporte", "calendario-perpetuo": "calendario", marcalugares: "marcalugar", servilleteros: "servilletero", "numero-centro-mesa": "numero", "numero-casa": "placa-casa", "maceta-lamina": "maceta-lamina", "tabla-quesos": "tabla-quesos" }
// Navidad en el 3D Studio: los modelos navideños de Modelos a tu medida
const GeneradorNavidad3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Navidad3D = () => <m.GeneradorModelos3D inicial="esfera-espiral" titulo="Adornos navideños para imprimir en 3D" descripcion="Esferas, árboles, estrella para la punta y casitas para vela LED. Elige uno, ajusta las medidas y descarga el STL, sin soportes." />
    return Navidad3D
  }),
)
// Piezas para dron: el mismo catálogo, abierto en su categoría
const GeneradorDron3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Dron3D = () => <m.GeneradorModelos3D inicial="chasis-dron" titulo="Piezas para dron para imprimir en 3D" descripcion="Chasis, guarda-hélices, patas, monturas de cámara y antena, adaptadores y organizador de baterías. Mide tu dron, ajusta y descarga el STL, o pide que un taller te lo imprima." />
    return Dron3D
  }),
)
// Armazones de lentes y utensilios de cocina: el mismo catálogo, cada uno en su categoría
const GeneradorLentes3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Lentes3D = () => <m.GeneradorModelos3D inicial="armazon-clasico" titulo="Armazones de lentes para imprimir en 3D" descripcion="Elige la forma y pon las medidas que traen grabadas tus lentes. Salen el frente y las dos varillas que se doblan, listos para imprimir, o pide que un taller te los imprima." />
    return Lentes3D
  }),
)
const GeneradorCocina3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Cocina3D = () => <m.GeneradorModelos3D inicial="taza-medidora" titulo="Utensilios de cocina para imprimir en 3D" descripcion="Medidores, embudo, abridor, organizadores y más. Ajusta las medidas a tus frascos, tapas y cajones, y descarga el STL, o pide que un taller te lo imprima." />
    return Cocina3D
  }),
)
const GeneradorMascotas3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Mascotas3D = () => <m.GeneradorModelos3D inicial="base-plato-mascota" titulo="Cosas para tu mascota para imprimir en 3D" descripcion="Base para su plato, pala de croquetas, porta bolsas, perchero, casita y más. Ponle su nombre y un dibujo, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima." />
    return Mascotas3D
  }),
)
// Medalleros, cajas y trofeos
const GeneradorTrofeos3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Trofeos3D = () => <m.GeneradorModelos3D inicial="trofeo-copa" titulo="Trofeos y medalleros para imprimir en 3D" descripcion="Copas, trofeos de lugar, medalla que gira, medallero, caja y soporte. Escribe el nombre, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima." />
    return Trofeos3D
  }),
)
// Escritorio, religiosos y llaveros (27 dic 2026)
const GeneradorEscritorio3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Escritorio3D = () => <m.GeneradorModelos3D inicial="porta-celular-nombre" titulo="Cosas de escritorio para imprimir en 3D" descripcion="Porta celular, lapicero, organizador, placa con tu puesto, soporte para audífonos, base para control, ordenador de cables y base vertical para laptop. Ponles tu nombre o un dibujo, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima." />
    return Escritorio3D
  }),
)
const GeneradorReligiosos3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Religiosos3D = () => <m.GeneradorModelos3D inicial="cruz-rosario" titulo="Cruces y recuerdos religiosos para imprimir en 3D" descripcion="Cruces para rosario, denario, cruz de mesa, caja para rosario y medallas con figura. Escribe el nombre, elige el estilo y descarga el STL, o pide que un taller te lo imprima." />
    return Religiosos3D
  }),
)
const GeneradorLlaveros3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Llaveros3D = () => <m.GeneradorModelos3D inicial="llavero-nombre" titulo="Llaveros y recuerdos para imprimir en 3D" descripcion="Llavero con tu nombre, con figura, de pareja y con moneda para el carrito, imán de recuerdo de tu ciudad, etiqueta de mochila y tirador de cierre. Escribe el nombre, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima." />
    return Llaveros3D
  }),
)
// juegos, auto, baño y refacciones, y regalos con nombre (27 dic 2026)
const GeneradorJuegos3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Juegos3D = () => <m.GeneradorModelos3D inicial="torre-dados" titulo="Juegos de mesa y videojuegos para imprimir en 3D" descripcion="Torre y bandeja de dados, porta barajas, atril para cartas, caja para mazo con contador, bases para miniaturas, losetas de terreno, spinner, llavero giratorio, soporte para consola portátil, repisa para cajas de juegos y gancho para el control. Escribe el nombre, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima." />
    return Juegos3D
  }),
)
const GeneradorAuto3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Auto3D = () => <m.GeneradorModelos3D inicial="adaptador-portavasos" titulo="Accesorios para el auto para imprimir en 3D" descripcion="Adaptador de portavasos para tu termo, gancho para la cabecera, soporte de celular para la rejilla del aire y clip de lentes para la visera. Mide tu coche, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima." />
    return Auto3D
  }),
)
const GeneradorHogar3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const Hogar3D = () => <m.GeneradorModelos3D inicial="jabonera-drenaje" titulo="Casa en 3D: baño, macetas, ayudas y refacciones" descripcion="Jabonera con drenaje, porta cepillos, macetas con autorriego o de pared, pastillero semanal, abridor de frascos, engrosador de mango, asa para bolsas, engrane, perilla, tapón o regatón y nivelador de mueble. Pon tus medidas y descarga el STL, o pide que un taller te lo imprima." />
    return Hogar3D
  }),
)
const GeneradorRegalosNombre3D = dynamic(() =>
  import("@/components/hetna/generador/GeneradorModelos3D").then((m) => {
    const RegalosNombre3D = () => <m.GeneradorModelos3D inicial="dos-nombres" titulo="Regalos con nombre para imprimir en 3D" descripcion="Dos nombres en uno, base de exhibición con placa, luz de noche, anillo, dije con inicial, serpiente articulada y silbato con nombre. Escribe el nombre, ajusta las medidas y descarga el STL, o pide que un taller te lo imprima." />
    return RegalosNombre3D
  }),
)
const GeneradorFundas = dynamic(() => import("@/components/hetna/generador/GeneradorFundas").then((m) => m.GeneradorFundas))
// rompecabezas y engranes: Juegos y mecanismos
const GeneradorJuegos = dynamic(() => import("@/components/hetna/generador/GeneradorJuegos").then((m) => m.GeneradorJuegos))
const MODO_JUEGOS: Record<string, "rompecabezas" | "engranes"> = { rompecabezas: "rompecabezas", engranes: "engranes" }
const MODO_LETRERO: Record<string, ModoLetrero> = { letreros: "letrero", "estencil-letras": "estencil", "codigo-qr": "qr", "placa-redonda": "redonda", incrustaciones: "incrustacion" }
const GeneradorLetras3D = dynamic(() => import("@/components/hetna/generador/GeneradorLetras3D").then((m) => m.GeneradorLetras3D))
const GeneradorCortadores = dynamic(() => import("@/components/hetna/generador/GeneradorCortadores").then((m) => m.GeneradorCortadores))
const GeneradorFerulas = dynamic(() => import("@/components/hetna/generador/GeneradorFerulas").then((m) => m.GeneradorFerulas))
const GeneradorParametrico = dynamic(() => import("@/components/hetna/generador/GeneradorParametrico").then((m) => m.GeneradorParametrico))
const GeneradorTexturizador = dynamic(() => import("@/components/hetna/generador/GeneradorTexturizador").then((m) => m.GeneradorTexturizador))
// llaveros, etiquetas en braille y etiquetas para cajas: Llaveros y placas
const GeneradorLlaverosPlacas = dynamic(() => import("@/components/hetna/generador/GeneradorLlaverosPlacas").then((m) => m.GeneradorLlaverosPlacas))
const MODO_LLAVERO: Record<string, ModoLlaveroPlaca> = { llaveros: "llavero", "etiquetas-braille": "braille", "etiquetas-cajas": "etiqueta" }
const GeneradorModelos3D = dynamic(() => import("@/components/hetna/generador/GeneradorModelos3D").then((m) => m.GeneradorModelos3D))
const GeneradorPartir3D = dynamic(() => import("@/components/hetna/generador/GeneradorPartir3D").then((m) => m.GeneradorPartir3D))
const GeneradorBloques3D = dynamic(() => import("@/components/hetna/generador/GeneradorBloques3D").then((m) => m.GeneradorBloques3D))
const GeneradorMoldes = dynamic(() => import("@/components/hetna/generador/GeneradorMoldes").then((m) => m.GeneradorMoldes))
// Patrones de corte (desde imagen, celosía, Voronoi, radial, bisagra): una sola herramienta con modos
const GeneradorPatronesCorte = dynamic(() => import("@/components/hetna/generador/GeneradorPatronesCorte").then((m) => m.GeneradorPatronesCorte))
const MODO_PATRON: Record<string, "imagen" | "celosia" | "voronoi" | "radial" | "bisagra"> = { "celosia-desde-imagen": "imagen", celosias: "celosia", "patron-voronoi": "voronoi", "patrones-radiales": "radial", "bisagra-viva": "bisagra" }
// el organizador de cajón ahora es un tipo de caja (separadores)
const GeneradorOrganizador = dynamic(() => import("@/components/hetna/generador/GeneradorCaja").then((m) => m.GeneradorOrganizadorCaja))

const GENERADORES: Record<string, React.ComponentType> = {
  "caja-con-juntas": GeneradorCaja,
  "letras-3d": GeneradorLetras3D,
  texturizador: GeneradorTexturizador,
  "cortadores-galletas": GeneradorCortadores,
  "ferulas-3d": GeneradorFerulas,
  "patrones-3d": GeneradorParametrico,
  "plantillas-empaque": GeneradorEmpaques,
  "organizador-cajon": GeneradorOrganizador,
  "partir-3d": GeneradorPartir3D,
  "stl-a-bloques": GeneradorBloques3D,
  "moldes-3d": GeneradorMoldes,
  "modelos-3d": GeneradorModelos3D,
  "navidad-3d": GeneradorNavidad3D,
  "fundas-celular": GeneradorFundas,
  "piezas-dron": GeneradorDron3D,
  "armazones-lentes": GeneradorLentes3D,
  "utensilios-cocina": GeneradorCocina3D,
  "mascotas-3d": GeneradorMascotas3D,
  "trofeos-3d": GeneradorTrofeos3D,
  "escritorio-3d": GeneradorEscritorio3D,
  "religiosos-3d": GeneradorReligiosos3D,
  "llaveros-3d": GeneradorLlaveros3D,
  "juegos-3d": GeneradorJuegos3D,
  "auto-3d": GeneradorAuto3D,
  "hogar-3d": GeneradorHogar3D,
  "regalos-nombre-3d": GeneradorRegalosNombre3D,
}

export const HAY_HERRAMIENTA = new Set([...Object.keys(GENERADORES), ...Object.keys(MODO_NAVIDAD), ...Object.keys(MODO_FIESTAS), ...Object.keys(MODO_MESA), ...Object.keys(MODO_PATRON), ...Object.keys(MODO_LETRERO), ...Object.keys(MODO_IMAGEN), ...Object.keys(MODO_ARCHIVOS), ...Object.keys(MODO_DECORACION), ...Object.keys(MODO_JUEGOS), ...Object.keys(MODO_LLAVERO)])

export function Herramienta({ slug }: { slug: string }) {
  if (MODO_PATRON[slug]) return <GeneradorPatronesCorte modoInicial={MODO_PATRON[slug]} />
  if (MODO_LETRERO[slug]) return <GeneradorLetrerosPlacas modoInicial={MODO_LETRERO[slug]} />
  if (MODO_IMAGEN[slug]) return <GeneradorImagen modoInicial={MODO_IMAGEN[slug]} />
  if (MODO_ARCHIVOS[slug]) return <GeneradorArchivos modoInicial={MODO_ARCHIVOS[slug]} />
  if (MODO_FIESTAS[slug]) return <GeneradorFiestas modoInicial={MODO_FIESTAS[slug]} />
  if (MODO_MESA[slug]) return <GeneradorMesa modoInicial={MODO_MESA[slug]} />
  if (MODO_NAVIDAD[slug]) return <GeneradorNavidad modoInicial={MODO_NAVIDAD[slug]} />
  if (MODO_DECORACION[slug]) return <GeneradorDecoracion modoInicial={MODO_DECORACION[slug]} />
  if (MODO_JUEGOS[slug]) return <GeneradorJuegos modoInicial={MODO_JUEGOS[slug]} />
  if (MODO_LLAVERO[slug]) return <GeneradorLlaverosPlacas modoInicial={MODO_LLAVERO[slug]} />
  const G = GENERADORES[slug]
  return G ? <G /> : null
}
