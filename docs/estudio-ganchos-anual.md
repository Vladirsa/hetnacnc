# Estudio: ganchos de HETNA para todo el año

Para qué sirve: decidir qué se anuncia cada mes en los 2 banners del inicio, en
las ventanas emergentes, en redes y en los correos. Hay tres públicos:
- **Clientes:** compran productos o piden piezas a la medida.
- **Talleres:** se afilian, venden y usan el Cotizador.
- **Productos:** herramientas, insumos y diseños.

El calendario vive en el código y cambia solo cada mes:
- `apps/storefront/src/lib/hetna/banners-mes.ts`: los 2 banners del inicio.
- `apps/storefront/src/lib/hetna/ofertas-temporada.ts`: fechas por país para las ventanas emergentes.
- `packages/api/src/lib/fabrica/calendario.ts`: videos y publicaciones de temporada.

## Reglas que salen de la investigación

1. **Un banner grande arriba y lo demás repartido.** Los carruseles que giran solos, sobre todo en celular, hacen que casi nadie vea los últimos. Por eso son 2 banners fijos por mes y carruseles de productos que la persona desliza a mano. Fuentes: [Baymard](https://baymard.com/blog/ecommerce-homepage-ux), [Instant](https://instant.so/blog/7-ecommerce-homepage-design-best-practices-for-2026).
2. **Página según el público.** Las tiendas grandes separan al que ya va a comprar (precio y producto) del que busca ideas (temas y temporadas). En HETNA el banner 1 es para quien compra o pide piezas y el banner 2 para talleres. Fuente: [Practical Ecommerce](https://www.practicalecommerce.com/merchandising-lessons-from-top-marketplaces).
3. **Solo ofertas reales.** Prometer un descuento que la tienda no cobra es publicidad engañosa ante PROFECO. Las ofertas que existen hoy:
   - cupón **BIENVENIDA** de $100 en la primera compra de $800 o más;
   - **Recomienda y gana:** $100;
   - Cotizador **14 días gratis**;
   - **Fundadores:** 3 meses de Pro y después el plan Taller a $299;
   - **3D Studio:** 1 gratis al mes;
   - **cotizar gratis**;
   - envío gratis que pone cada taller;
   - productos rebajados por el taller.
   
   Una promoción nueva (por ejemplo 10% en fresas) primero se crea como cupón en la tienda y después se anuncia.
4. **Probar y medir.** Las ventanas emergentes ya mandan los eventos `oferta_vista` y `oferta_clic`. Conviene comparar qué banner da más clics cada mes y repetir lo que funciona.

## Cupón del mes

Cada mes hay un cupón real que paga HETNA, igual que BIENVENIDA:
- **Códigos:** ANIONUEVO, AMOR, PRIMAVERA, NINOS, MAMA, PAPA, VERANO, ESCUELA, PATRIA, MUERTOS, FINDEANIO y NAVIDAD, más los dos dígitos del año (por ejemplo NAVIDAD26).
- **Condiciones:** $100 en compras de $800 o más en productos. Solo durante su mes, uno por cuenta y un cupón de HETNA por compra.
- **Cupo:** 30 usos al mes (`CUPON_MES_CUPO`), así que el costo máximo es de $3,000 al mes. `CUPON_MES=off` lo apaga.
- **Dónde se anuncia:** el banner 1 del mes lo muestra con sus condiciones, su vigencia y su cupo, como pide la Ley Federal de Protección al Consumidor (artículos 46 a 49).

## Calendario mes por mes (México)

| Mes | Banner 1: clientes y productos | Banner 2: talleres y herramientas | Por qué |
|---|---|---|---|
| Enero | Arranca el año con tu proyecto: letreros y placas, cotiza gratis | Cotizador 14 días gratis | Propósitos de año nuevo; los talleres ordenan sus precios para el año |
| Febrero | San Valentín: regalos personalizados | Fundadores: 3 meses de Pro | Fecha de regalo fuerte; febrero es tranquilo para los talleres |
| Marzo | Primavera: ordena tu taller o tu casa (organizadores) | ¿Necesitas fresas o brocas? Los proveedores te cotizan | Mes sin fecha fuerte: buen momento para captar compradores nuevos |
| Abril | Día del Niño: juguetes de madera | 3D Studio: de foto a modelo 3D | 30 de abril |
| Mayo | 10 de mayo: regalos para mamá | Talleres: reciban trabajos de su zona | Fecha más fuerte del año en regalos; FABTECH México del 4 al 6 de mayo de 2027 en Monterrey ([FABTECH](https://mexico.fabtechexpo.com/)) |
| Junio | Día del Padre: llaveros y regalos grabados | ¿Necesitas fresas o brocas? Los proveedores te cotizan | Tercer domingo de junio |
| Julio | Vacaciones: diseños DXF/STL listos para cortar | Cotizador 14 días gratis | La gente hace proyectos en casa |
| Agosto | Regreso a clases: maquetas y proyectos escolares | Fundadores | Corte láser e impresión 3D para escuelas |
| Septiembre | Mes patrio: letreros y decoración a la medida | ¿Necesitas fresas o brocas? Los proveedores te cotizan | 15 y 16 de septiembre |
| Octubre | Día de Muertos: piezas para el altar | Cotizador 14 días gratis | 1 y 2 de noviembre; se anuncia desde mediados de octubre |
| Noviembre | Regalos corporativos de fin de año | Fundadores | Empresas compran placas y reconocimientos; Buen Fin |
| Diciembre | Navidad: regalos hechos en CNC | Recomienda y gana | Temporada de regalos; los clientes invitan amigos |

Las ventanas emergentes de temporada usan las fechas de cada país: Estados Unidos, España, Colombia, Argentina, Chile y Perú tienen las suyas.

## Fechas que se confirman cada año

- **Buen Fin 2027:** sin fecha oficial. La más citada es del 12 al 15 de noviembre ([Promomundo](https://www.promomundo.mx/blog/buen-fin-2027), [Calendarena](https://calendarena.com/mexico/buen-fin/)). Se configura en el panel (`fabrica/buen-fin.ts`) cuando la publique el CCE / CONCANACO. Antes de usar el nombre «El Buen Fin» en anuncios, hay que revisar si HETNA debe registrarse como participante.
- **Hot Sale:** no apareció la fecha de 2027. La publica la AMVO. Mismo cuidado con el nombre.

## Cómo promocionar a cada público todo el año

- **Talleres que se afilian:**
  - carrusel «Talleres en HETNA» en el inicio, con fundadores y verificados primero;
  - banner 2 de cada mes;
  - correo mensual «Así vamos creciendo»;
  - promociones por WhatsApp del Cotizador.
- **Clientes:**
  - banner 1 de cada mes;
  - fila de temporada en el inicio;
  - ventanas emergentes de temporada;
  - seguimiento de carrito y de solicitudes por WhatsApp.
- **Productos:**
  - filas de 2 hileras;
  - fila «Ofertas», que solo muestra productos con precio rebajado de verdad;
  - fila «Más vendidos»;
  - banners con foto de producto real.
