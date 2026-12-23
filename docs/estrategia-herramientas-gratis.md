# Estrategia: más herramientas gratis de diseño, todo el año y para cada máquina

Fecha: 21 dic 2026. Complementa `estudio-ganchos-anual.md` (banners y cupón del mes) y
`investigacion-disenos-virales.md`.

**Qué es verificado y qué no.** La investigación web (Etsy, Mercado Libre, Atomm, xTool,
MakerCase, Think with Google) mostró *qué se vende y cuándo sube la búsqueda*, pero no dio
volúmenes de búsqueda verificables en México. Todo número de abajo marcado con «≈» es estimación.
Antes de invertir en una herramienta nueva, medir su demanda con Google Trends MX y con
Semrush (ya conectado, sin usar para esto).

## 1. Qué ya existe (~60 herramientas) y qué faltaba

Cubierto: cajas, letreros y toppers por fiesta, llaveros, esferas, copos, árbol de encastre, papel
picado, corona de Reyes, lámpara LED, separador de libro, regla con nombre, rompecabezas,
litofanía, celosías, Voronoi, desarrollo de lámina, modelos 3D, relojes, marcos, mapa topográfico.

Agregado en esta ronda (mesa y casa): **posavasos con nombre, cruz con nombre y base, laberinto,
soporte de celular**. Después: **imagen multicapa** (una foto o dibujo en 2 a 5 capas, con efecto
mandala), para las cinco máquinas. Y **calendario perpetuo** en tres modelos: cubos de escritorio
(CO₂ y router), ventana con el mes completo (CO₂, fibra y router) y fichas que cuelgan (las cinco
máquinas; en plasma y 3D con los números calados). Y **marcalugares**: placa de pie, nombre
calado, servilletero, marcacopas y números de mesa (lo que mejor sale en plasma), hasta 60 por archivo. Y **número de centro de mesa**: 15, XV, 18, 50…
de pie, en aro o con palitos para flores, con nombre y adorno. Y **servilleteros con imagen**: se sube la temática, se vectoriza sola, lleva el
nombre y ranuras al grueso del MDF (lo pidieron clientes del taller).

Con esto se cerró la lista que había quedado pendiente (motores en `lib/generador/casa.ts` y
`temporada.ts`; todas comparten la pantalla `GeneradorArmado` y sólo cambia su ficha en
`armados.ts`):

| Herramienta | Dirección | Temporada | Máquinas |
|-------------|-----------|-----------|----------|
| Número de casa (placa, silueta o dos capas) | `/disenar/numero-casa` | todo el año | las cinco; plasma por calibre |
| Maceta de lámina (doblada o soldada) | `/disenar/maceta-lamina` | feb–may | plasma y fibra, por calibre |
| Tabla de quesos con nombre | `/disenar/tabla-quesos` | nov–dic, bodas | router, CO₂ |
| Corazón con dos nombres (mitades, de pie, cruzado) | `/disenar/corazon-nombres` | ene–feb | las cinco |
| Caja para rosas o chocolates | `/disenar/caja-rosas` | ene–feb, may | CO₂, router |
| Portarretrato de pareja | `/disenar/portarretrato-pareja` | ene–feb | las cinco |
| Calavera / catrina de encastre | `/disenar/calavera-catrina` | ago–oct | las cinco |
| Altar de Muertos en miniatura | `/disenar/altar-muertos` | sep–oct | CO₂, router |
| Nacimiento (portal o figuras) | `/disenar/nacimiento` | oct–dic | las cinco |
| Calendario de adviento (24 cajoncitos o árbol) | `/disenar/calendario-adviento` | oct–nov | cajoncitos: CO₂; árbol: las cinco |

Para agregar otra: el motor devuelve `ResultadoArmado`, se escribe su ficha en `armados.ts`, sus
máquinas en `PROCESOS_DE`, y se registra en `disenar.ts`, `disenar-catalogo.ts`, `Herramienta.tsx`,
`herramienta-correo.ts`, el inglés y, si es de temporada, en `muse.ts` con su imagen de
`public/img/estudio`.

## 2. Matriz por máquina (qué se maneja en cada una)

La interfaz nueva (`GeneradorMesa`) elige máquina y ajusta el diseño. Reglas en
`lib/generador/procesoCorte.ts`.

| Máquina | Material | Grabado | Holgura de encastre | Detalle mínimo | Grueso |
|---------|----------|---------|--------------------|----------------|--------|
| Láser CO₂ | MDF, acrílico, cartón | sí | 0.10 mm | ½ del grueso (mín. 0.8 mm) | 3, 4, 6 mm |
| Láser de fibra | lámina de acero/aluminio | sí (marcado) | 0.05 mm | el grueso (mín. 0.3 mm) | lámina delgada |
| Router CNC | MDF, madera | sí | 0.15 mm | 3 mm (diámetro de fresa) | 3–18 mm |
| Plasma | acero | **no** | 0.8 mm (ancho de corte) | 1.5× el grueso (mín. 3 mm) | **por calibre** |
| Impresión 3D | PLA/PETG | no | 0.2 mm | 1.2 mm | se extruye en «SVG a STL» |

Calibres de acero que ofrece el selector: 22 (0.76 mm), 20 (0.91), 18 (1.21), 16 (1.52), 14 (1.90),
12 (2.65), 11 (3.04), 10 (3.42), 3/16" (4.76), 1/4" (6.35). Las cifras son de referencia de taller
(Manufacturers' Standard Gauge); el ancho de corte real depende de la máquina y la antorcha, por
eso el diseño sale sin compensar. Con plasma el selector manda al Cotizador el calibre
(«Lámina delgada / gruesa / Placa») para el precio en vivo.

Cada nueva herramienta debe declarar en `PROCESOS_DE` qué máquinas soporta y, si graba, indicar
qué pasa en plasma (el plasma no graba: se quita el grabado y se avisa).

## 3. Calendario de lanzamiento (México)

Regla: lanzar **6–8 semanas antes** de la fecha, porque quien fabrica necesita tiempo y Google
tarda en indexar. Navidad empieza a buscarse en octubre (Think with Google).

| Lanzar en | Para | Herramientas |
|-----------|------|--------------|
| ene 2027 | San Valentín (14 feb), Día del Niño | corazón con dos nombres, caja para rosas y portarretrato de pareja (ya), calendario perpetuo (ya), posavasos y marcalugares con corazón (ya) |
| feb | Día de las Madres, graduaciones | placa de casa, macetas de lámina, tabla de quesos |
| mar–abr | Día del Padre, regreso a clases | regla con nombre (ya), laberinto, soporte de celular |
| may–jun | Fiestas Patrias, vacaciones | papel picado (ya), maceta, letreros |
| jul | Día de Muertos | calavera/catrina, altar en miniatura, papel picado |
| ago | Halloween, Navidad temprana | calabazas, siluetas de plasma |
| sep | Navidad | calendario de adviento, esferas (ya), nacimiento |
| oct–nov | Navidad, fin de año, Reyes | cruz, posavasos para regalo de empresa, corona de Reyes (ya) |

Cada lanzamiento = (1) la herramienta, (2) banner del mes (`banners-mes.ts`), (3) 3–4 piezas de
redes, (4) correo a quien ya descargó una herramienta parecida, (5) entrada en la sección de la
guía `/mx/cnc/...`.

## 4. Redes: formatos y ganchos

Hipótesis a probar (no hay dato propio todavía); medir 4 semanas y dejar lo que funcione:

- **Reel/TikTok de 15 s «antes/después»:** escribes un nombre en la herramienta → el láser/plasma
  corta la pieza. Gancho: «Escribe tu nombre y sale listo para cortar».
- **Carrusel «5 formas de…»:** posavasos, llaveros, etc., con el link a la herramienta.
- **Plasma por calibre:** «¿Calibre 14 o 11? Así cambia el corte».
- **Pinterest:** un pin por herramienta y variante (vende el archivo, enlaza a la herramienta).
- **WhatsApp de talleres:** aviso de la herramienta nueva a los talleres afiliados para que la usen
  con sus clientes.
- Publicar con UTM: `utm_source=<red>&utm_medium=social&utm_campaign=<herramienta>`.

## 5. Medición

- Eventos existentes: descargas por herramienta (`ContarUsoHerramienta`), `herramienta-correo`
  (archivo por correo), clic a Fabrícamelo y al Cotizador.
- Indicador por herramienta: sesiones → descargas → clic a «Fabrícamelo»/Cotizador → pedido.
- Google Search Console: impresiones/clics por página `/disenar/<slug>` a 4 y 8 semanas. Si a las
  8 semanas no hay impresiones, mejorar título/descripción antes de hacer otra herramienta.
- Google Trends MX y Semrush: comparar «posavasos personalizados», «cruz de madera con nombre»,
  «laberinto láser», «soporte celular láser» antes de priorizar las siguientes.

## 6. Qué sigue (en orden)

1. Revisar en producción las herramientas nuevas (móvil, plasma con calibre) y hacer un corte de prueba
   de las que encastran o se doblan (servilletero, calavera, maceta).
2. Medir 4 semanas y decidir las siguientes con datos.

Hecho: la lista de motores completa, y el selector de máquina y calibre en las herramientas de Fiestas y
Navidad que sólo salían para láser (letrero, papel picado, separador, regla, adornos con apellido,
esferas, copo, esfera de discos y árbol). Lo que cambia por máquina está en
`lib/generador/ajusteMaquina.ts`. La corona de Reyes (cartulina) y la lámpara LED (acrílico) siguen con
su material fijo.
