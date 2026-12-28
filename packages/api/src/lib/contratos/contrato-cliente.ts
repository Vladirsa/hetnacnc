// Contrato para clientes (los "Términos y condiciones").
//
// FUENTE ÚNICA: de aquí salen la página pública /terminos-y-condiciones, el PDF
// que descarga el cliente y la huella (SHA-256) que se guarda al aceptar. Mismas
// reglas de versión que contrato-taller.ts.
//
// Muchos clientes son consumidores: nada de aquí renuncia ni limita lo que da la
// Ley Federal de Protección al Consumidor (arts. 1 y 90). Los límites de
// responsabilidad y el fuero de Apizaco sólo se pactan con clientes de negocio.
import { PLAZOS as P, PRESTADOR as H, type TextoContrato } from "./datos"

export const VERSION_CLIENTE = "2.0"
export const PUBLICADO_CLIENTE = "2026-12-24"

const CONTACTO = `${H.correo}, WhatsApp ${H.whatsapp} o el teléfono ${H.telefono}`
const CONTACT = `${H.correo}, WhatsApp ${H.whatsapp} or phone ${H.telefono}`

export const clienteEs: TextoContrato = {
  titulo: "Contrato de uso de la plataforma para clientes",
  resumen: "Las reglas para comprar, pedir cotizaciones y contratar trabajos en HETNA CNC. También se le llama «Términos y condiciones».",
  clausulas: [
    {
      id: "declaraciones",
      titulo: "Declaraciones",
      bloques: [
        `**I. HETNA declara:** que ${H.marca} (${H.sitio}) es una plataforma operada por ${H.nombre}, persona física con RFC ${H.rfc} y domicilio en ${H.domicilio} (en adelante, «HETNA»), donde talleres y vendedores independientes ofrecen productos, diseños y servicios de fabricación.`,
        "**II. Tú declaras** (en adelante, «tú» o «el Cliente»):",
        {
          lista: [
            "Que eres mayor de edad y puedes contratar o que, si actúas por una empresa, tienes facultades para obligarla.",
            "Que los datos que das son verdaderos.",
            "Que tuviste a la vista el texto completo de este contrato antes de aceptarlo, que pudiste leerlo y revisarlo por ti o con tu asesor, y que puedes descargarlo.",
          ],
        },
        "**III. Consumidor o negocio.** Si compras para tu uso personal o eres consumidor según la Ley Federal de Protección al Consumidor, ningún punto de este contrato te quita los derechos que esa ley te da. Las reglas marcadas «clientes de negocio» sólo aplican a quien compra o contrata para su actividad empresarial y no es consumidor según esa ley.",
      ],
    },
    {
      id: "marco-legal",
      titulo: "Marco legal aplicable",
      bloques: [
        {
          lista: [
            "Constitución Política de los Estados Unidos Mexicanos (arts. 5o., 16, 17 y 28).",
            "Ley Federal de Protección al Consumidor: información y publicidad (arts. 7 y 32), revocación (art. 56), compras por internet (art. 76 Bis), garantías (arts. 77 a 82), contratos de adhesión (arts. 85 a 90) y reembolsos (art. 92).",
            "Código de Comercio: contratos por medios electrónicos (art. 80), mensajes de datos y firma electrónica (arts. 89 a 97) y comisión mercantil (arts. 273 a 308).",
            "Código Civil Federal: consentimiento por medios electrónicos (art. 1803), incumplimiento (art. 1949), responsabilidad civil (arts. 1910, 2106 y 2117) y caso fortuito (art. 2111).",
            "Ley Federal del Derecho de Autor (arts. 114 Septies y 114 Octies) y Ley Federal de Protección a la Propiedad Industrial.",
            "Ley Federal de Protección de Datos Personales en Posesión de los Particulares (2025).",
            "Código Fiscal de la Federación (arts. 29 y 29-A), sobre comprobantes fiscales.",
          ],
        },
        "Si una de estas leyes se reforma, aplica la vigente. Los artículos son indicativos y no limitan los derechos de ninguna de las partes.",
      ],
    },
    {
      id: "c1",
      titulo: "1. Objeto",
      bloques: [
        "HETNA te da permiso de usar la plataforma en forma personal, no exclusiva y sin costo para buscar, comprar, pedir cotizaciones, contratar trabajos y usar las herramientas del sitio.",
        "Al comprar o contratar se forma un contrato entre tú y el vendedor o taller. Este documento regula tu relación con HETNA y las reglas comunes de esas operaciones. Se suma a la [Política de devoluciones](/devoluciones), a [Reclamaciones y mediación](/reclamaciones), a las [Licencias de diseños digitales](/licencias-disenos) y al [Aviso de privacidad](/aviso-de-privacidad). Si algo se contradice y eres consumidor, vale lo que más te proteja.",
      ],
    },
    {
      id: "c2",
      titulo: "2. Quién te vende y qué hace HETNA",
      bloques: [
        {
          lista: [
            "Cada producto o trabajo lo vende o fabrica el vendedor o taller que aparece en su ficha o en su propuesta. Es quien responde por la descripción, la calidad, el tiempo de entrega, la garantía y la factura.",
            "Cuando la ficha diga que vende HETNA, HETNA es el vendedor y responde como tal.",
            "HETNA opera la plataforma, recibe pagos por cuenta de los vendedores, ayuda con envíos y atiende reclamos. No fabrica, inspecciona ni almacena lo que venden otros.",
            "La insignia «Taller verificado» indica que HETNA revisó ciertos documentos del taller en una fecha. Ayuda a decidir, pero no garantiza cada trabajo.",
          ],
        },
      ],
    },
    {
      id: "c3",
      titulo: "3. Tu cuenta y vigencia",
      bloques: [
        {
          lista: [
            "Cuida tu contraseña: eres responsable de lo que se haga con tu cuenta mientras no avises de un uso no autorizado.",
            "Este contrato dura mientras uses la plataforma. Puedes [eliminar tu cuenta](/eliminar-cuenta) cuando quieras y sin costo. Los pedidos en curso se terminan conforme a estas reglas.",
            "Si algún día contratas un servicio con cobro periódico, antes verás el precio y cada cuándo se cobra, y podrás cancelarlo cuando quieras sin penalización.",
          ],
        },
      ],
    },
    {
      id: "c4",
      titulo: "4. Compras en la tienda, precios y factura",
      bloques: [
        {
          lista: [
            "Los precios están en pesos mexicanos con impuestos incluidos, salvo que se indique otra cosa. El costo del envío y el total se muestran antes de pagar.",
            "Tu compra queda firme cuando el pago se confirma. Si el producto ya no está disponible o hubo un error evidente de precio, se te avisa y se te devuelve lo que pagaste.",
            "Se paga sólo por los medios electrónicos que muestra la plataforma (tarjeta con Stripe, Mercado Pago, PayPal u otros). HETNA no guarda los números de tu tarjeta.",
            "Si pagas a meses o a crédito, los cargos los fija tu banco o la plataforma de pago y corren por tu cuenta. Los ves antes de confirmar.",
            "**Toda compra se puede facturar.** La factura (CFDI) de cada producto o trabajo la emite quien te lo vendió; la pides desde tu pedido con tus datos fiscales, y HETNA le pasa tu solicitud.",
            "En la compra de productos de la tienda y de la Academia no se permite cerrar el trato fuera de la plataforma.",
          ],
        },
      ],
    },
    {
      id: "c5",
      titulo: "5. Cotizaciones y trabajos a la medida",
      bloques: [
        {
          lista: [
            "Pedir cotizaciones es gratis y no te obliga a contratar. Cada propuesta indica precio, tiempo de entrega, condiciones y vigencia.",
            "El trabajo comienza cuando aceptas la propuesta y se recibe el pago o anticipo indicado.",
            "**Tú respondes de que tus archivos, medidas, material y cantidades sean correctos,** y de decirle al taller para qué se usará la pieza y qué normas debe cumplir. El taller fabrica con lo que apruebas.",
            "Si la pieza es crítica (carga cuerpos, trabaja a presión, va en un vehículo, en un equipo médico o su falla puede lastimar a alguien), debes tener el diseño y las pruebas validados por un profesional. HETNA no hace ese cálculo ni esa validación.",
            "Antes de elegir taller, la comunicación va por HETNA y los datos de contacto se ocultan. Al elegir, tú decides si compartes tu contacto.",
            "Pueden firmar un acuerdo HETNA SafeDeal: es opcional, sin costo adicional de HETNA, y deja por escrito qué se fabrica, el precio, los plazos y los entregables.",
          ],
        },
      ],
    },
    {
      id: "c6",
      titulo: "6. Pagos y protección",
      bloques: [
        "**Pagos protegidos.** Sólo lo que pagas dentro de HETNA tiene su protección: queda registrado, se le aplica la Política de devoluciones y, si le pagas a HETNA, el dinero se libera al vendedor hasta que se cumplen las reglas de esta cláusula. HETNA recibe ese dinero por cuenta del vendedor, así que lo que pagas a HETNA cuenta como pagado a él.",
        {
          lista: [
            `**Productos de la tienda.** El pago se libera cuando tocas «Todo bien, liberar pago» o, si no haces nada, ${P.liberacionTienda} días después de la entrega. Los archivos digitales se liberan al confirmarse el pago.`,
            "**Anticipos.** Cada propuesta indica si pide anticipo y de cuánto. Si pagas a HETNA, HETNA retiene el anticipo y los pagos siguientes hasta que el trabajo termina.",
            "**Pago directo al taller.** Si pagas a la cuenta del taller conectada a HETNA, el dinero le llega en el momento. HETNA no lo retiene: el reembolso que corresponda lo hace el taller, y HETNA puede suspender al que no cumpla. En este caso aplica la tarifa del medio de pago.",
            "**Cancelación de un trabajo.** Si cancelas antes de que el taller reporte avance, recuperas el 100 % de lo que pagaste. Después aplica tu acuerdo SafeDeal o, si no hay, lo que decida HETNA según el avance y los materiales comprados.",
            `**Retrasos.** Si pasan ${P.retrasoFabricacion} días de la fecha prometida sin entrega, puedes cancelar con reembolso.`,
            `**Trabajos a la medida.** El pago retenido se libera cuando confirmas que recibiste o, si no confirmas ni reportas un problema, ${P.cierreFabricacion} días después de que el taller marca el pedido como entregado. Por eso, revisa tu pieza al recibirla.`,
            `**Problemas.** Los reportas desde tu pedido o desde la liga de tu solicitud. HETNA retiene lo que haya cobrado y no haya entregado, pide evidencia a las dos partes y busca decidir en ${P.decisionDisputa} días hábiles (es un objetivo: un caso complejo puede tardar más y se te avisa): liberar el pago, reembolso parcial o reembolso total.`,
          ],
        },
        "**Fuera de la plataforma.** En una solicitud de fabricación pueden acordar el pago o la entrega por fuera. Ese trato es directo entre ustedes: HETNA no retiene ese dinero ni responde por pagos, entregas o calidad acordados por fuera. Sí recibe reportes de fraude o mala conducta.",
        "La decisión de HETNA define qué pasa con el dinero que tiene retenido. No es un juicio ni un arbitraje: conservas tu derecho de acudir a la PROFECO o a los tribunales.",
      ],
    },
    {
      id: "c7",
      titulo: "7. Envíos, devoluciones y garantías",
      bloques: [
        {
          lista: [
            "Los envíos los hacen paqueterías externas, con [Envíos HETNA](/servicios/envios-hetna) o por cuenta del vendedor. Los tiempos son estimados. Si el paquete no llega o llega dañado, repórtalo y aplica la Política de devoluciones.",
            `En productos físicos nuevos comprados en línea puedes arrepentirte dentro de los ${P.devolucion} días naturales siguientes a la entrega o en el plazo mayor que te dé la ley. Lo hecho a tu medida y los archivos digitales ya descargados no se devuelven por arrepentimiento, pero sí si tienen un defecto o no son lo que se ofreció.`,
            "Si llegó dañado, incompleto, distinto o con defecto, la guía de regreso la paga el vendedor. Si te arrepentiste, la pagas tú.",
            `Los reembolsos se hacen por el mismo medio de pago en un máximo de ${P.reembolso} días naturales después de aprobarse.`,
            "Cada vendedor da la garantía que indica su ficha o propuesta, además de la que marca la ley.",
          ],
        },
        "Los detalles están en la [Política de devoluciones](/devoluciones).",
      ],
    },
    {
      id: "c8",
      titulo: "8. Uso correcto",
      bloques: [
        "No puedes usar la plataforma para:",
        {
          lista: [
            "Pedir armas, sus partes o accesorios, explosivos, piezas para cometer un delito, ni placas, sellos, credenciales, billetes o documentos oficiales sin autorización.",
            "Pedir copias de productos, marcas o diseños protegidos sin permiso de su titular.",
            "Dar datos falsos, usar medios de pago ajenos o reclamar cargos que sabes que son correctos.",
            "Publicar reseñas falsas, insultar o acosar, mandar spam o programas dañinos.",
            "Entrar a cuentas o datos ajenos, extraer datos en forma masiva o copiar el software.",
            "Usar las cotizaciones o los datos de un taller para algo distinto a tu proyecto.",
          ],
        },
        "Si compras para tu negocio, los permisos y las normas de lo que haces con el producto o la pieza son responsabilidad tuya.",
      ],
    },
    {
      id: "c9",
      titulo: "9. Qué cobra HETNA",
      bloques: [
        "HETNA no te cobra por usar la plataforma ni por pedir cotizaciones. Gana una comisión que paga el vendedor o el taller, según la [lista de precios para vendedores](/terminos-vendedores#tarifas): en las ventas de la tienda, los servicios publicados con precio y la Academia, y en los trabajos de una solicitud de fabricación que se pagan dentro de la plataforma. Si un taller te cobra en línea con la app Cotizador, también paga la comisión de esa lista.",
        "Los servicios que HETNA vende directamente (por ejemplo, créditos o guías de envío) muestran su precio antes de pagar, y HETNA los factura.",
      ],
    },
    {
      id: "c10",
      titulo: "10. Datos personales",
      bloques: [
        "HETNA trata tus datos como explica el [Aviso de privacidad](/aviso-de-privacidad). No los vende. Al vendedor o taller le comparte sólo lo necesario para tu pedido (por ejemplo, nombre, dirección de entrega y teléfono), y él responde del uso que les dé.",
        "Puedes pedir acceso, rectificación, cancelación u oposición por los medios que indica el Aviso.",
      ],
    },
    {
      id: "c11",
      titulo: "11. Tus archivos: confidencialidad, respaldo y eliminación",
      bloques: [
        {
          lista: [
            "Tus planos, modelos y fotos son tuyos. Se guardan en servidores y nube contratados por HETNA, sólo para darte el servicio.",
            "Quien los recibe en una solicitud está obligado por contrato a guardar confidencialidad y a usarlos sólo para cotizar y fabricar tu trabajo. Puedes ver quién los descargó y cuándo. Si subes información muy delicada, protégela también con tu propio acuerdo o marca tu solicitud como privada.",
            `Se borran hasta ${P.conservacionArchivos} días después de que la solicitud se cierra o se cancela. Guarda siempre tu propia copia: los respaldos de HETNA son para recuperar la plataforma completa, no archivos sueltos.`,
            `Aunque borres tu cuenta se conserva lo que exija la ley, los registros de pedidos y reclamos, y la evidencia de aceptación de este contrato, por un mínimo de ${P.conservacionFirma} años (Código de Comercio, art. 49).`,
          ],
        },
      ],
    },
    {
      id: "c12",
      titulo: "12. Propiedad intelectual y avisos de infracción",
      bloques: [
        {
          lista: [
            "Declaras que tienes derecho a usar los archivos, marcas y diseños que subes o mandas fabricar, y nos autorizas a mostrarlos a los talleres sólo para cotizar y fabricar.",
            "Cada diseño digital se compra con una licencia (personal, comercial limitada o comercial ampliada) que se indica en su ficha y se explica en [Licencias de diseños digitales](/licencias-disenos). Con ninguna puedes revender ni compartir los archivos.",
            "El software, los textos y la marca de la plataforma son de HETNA o de quien le dio licencia.",
          ],
        },
        `**Aviso de infracción.** Quien crea que un contenido infringe sus derechos escribe a ${H.correo} con su nombre o el de su representante, un medio de contacto, qué contenido es, el derecho que tiene y la liga exacta. HETNA retirará o bloqueará el contenido con prontitud y avisará a quien lo publicó, que podrá presentar un contra-aviso. Las cuentas que infrinjan de forma repetida se cancelan.`,
      ],
    },
    {
      id: "c13",
      titulo: "13. Herramientas gratis y disponibilidad",
      bloques: [
        "Las calculadoras, estimados, generadores de diseños, programas G-code, simulaciones y respuestas de inteligencia artificial son una ayuda para orientarte. Pueden tener errores: revisa medidas, material y seguridad, y haz una prueba antes de cortar, imprimir o comprar material. El precio final es el de la propuesta que aceptas.",
        "HETNA trabaja para que el sitio esté disponible, pero puede haber mantenimiento o fallas de terceros. Si una falla afecta un pedido pagado, se resuelve con las reglas de las cláusulas 6 y 7.",
      ],
    },
    {
      id: "c14",
      titulo: "14. Sin relación laboral ni sociedad",
      bloques: [
        "Los talleres son negocios independientes: ni ellos ni su personal son empleados de HETNA. Contratar un trabajo no crea relación laboral ni sociedad entre tú, el taller y HETNA.",
      ],
    },
    {
      id: "c15",
      titulo: "15. Daños que causes a otros",
      bloques: [
        "Respondes de los daños que causes a HETNA o a otras personas por dar datos falsos, por usar archivos, marcas o diseños sin derecho, o por pedir algo prohibido.",
        "**Clientes de negocio:** además, te obligas a sacar en paz y a salvo a HETNA y a reembolsarle lo que pague, incluidos honorarios razonables de abogados, por reclamaciones de terceros que nazcan de tus archivos y especificaciones, del uso que des a los productos o piezas, o de tu incumplimiento. No respondes por la parte del daño que haya causado HETNA o el taller.",
      ],
    },
    {
      id: "c16",
      titulo: "16. Suspensión",
      bloques: [
        "HETNA puede suspender una cuenta o una operación si hay indicios razonables de fraude o de un ilícito, un pedido prohibido, orden de autoridad o riesgo para la seguridad. Te dirá el motivo, salvo que una autoridad lo prohíba, y podrás responder. La suspensión no te quita el derecho a recibir lo que pagaste o tu reembolso.",
      ],
    },
    {
      id: "c17",
      titulo: "17. Autoridades y valor de los registros",
      bloques: [
        "HETNA coopera con las autoridades y entrega la información que le pidan conforme a la ley.",
        "Los registros electrónicos de la plataforma (pedidos, pagos, mensajes, avances, descargas, entregas, reclamos y aceptaciones, con su fecha y dirección IP) sirven como prueba de lo que pasó conforme a los artículos 89 a 97 del Código de Comercio. Siempre puedes presentar prueba en contrario.",
      ],
    },
    {
      id: "c18",
      titulo: "18. Responsabilidad de HETNA",
      bloques: [
        {
          lista: [
            "HETNA responde de su propio servicio: operar la plataforma con cuidado, custodiar los registros, aplicar estas reglas y entregar o devolver el dinero que recibe.",
            "De los productos, trabajos y entregas responde el vendedor o taller, salvo cuando HETNA es el vendedor.",
            "HETNA no responde de lo que acuerdes o pagues fuera de la plataforma, ni de los errores en los archivos o medidas que tú diste.",
          ],
        },
        "**Si eres consumidor,** esta cláusula sólo explica quién responde de qué: no limita la responsabilidad que la ley le asigne a HETNA.",
        "**Clientes de negocio:** HETNA no debe ganancias esperadas, paro de producción ni daños indirectos, y su responsabilidad total, por cualquier causa, no pasa de lo que haya ganado en comisiones por tus operaciones en los 3 meses anteriores al hecho. Este límite no aplica al dinero retenido que te corresponda, ni cuando HETNA es el vendedor, ni si hay dolo, mala fe o negligencia grave de HETNA, ni en lo que la ley no permita limitar.",
      ],
    },
    {
      id: "c19",
      titulo: "19. Caso fortuito y fuerza mayor",
      bloques: [
        "Nadie responde por retrasos o incumplimientos causados por hechos fuera de su control que no pudo prever o evitar (desastres naturales, actos de autoridad, fallas generales de energía, internet o nube, huelgas de terceros). Si por eso no se te puede entregar, tienes derecho a tu reembolso.",
      ],
    },
    {
      id: "c20",
      titulo: "20. Cambios al contrato",
      bloques: [
        "HETNA puede publicar una versión nueva. Sólo aplica a lo que hagas después de aceptarla: tus pedidos y solicitudes anteriores siguen con la versión que aceptaste. Siguen vigentes, aunque borres tu cuenta, las cláusulas que por su naturaleza deben seguir (pagos, garantías, archivos, propiedad intelectual, responsabilidad y tribunales).",
      ],
    },
    {
      id: "c21",
      titulo: "21. Aceptación electrónica y evidencia",
      bloques: [
        "Aceptas este contrato al crear tu cuenta, al pagar una compra o al mandar una solicitud, después de tener su liga a la vista. Esa acción vale como tu firma electrónica.",
        "HETNA guarda como evidencia: folio, versión, huella digital del texto (SHA-256), nombre y correo, fecha y hora, dirección IP, navegador y la operación en la que aceptaste. Puedes descargar tu constancia en PDF en tu cuenta, en «Datos y contraseña», o pedirla si compraste sin cuenta.",
      ],
    },
    {
      id: "c22",
      titulo: "22. Avisos y acuerdo completo",
      bloques: [
        `Los avisos se te mandan al correo o WhatsApp que registraste o a tu cuenta. A HETNA le escribes a ${CONTACTO}, o a su domicilio. Las quejas tienen su propia página: [Reclamaciones y mediación](/reclamaciones).`,
        "Este contrato y las políticas que menciona son el acuerdo completo sobre el uso de la plataforma. Si un tribunal anula una cláusula, las demás siguen vigentes. El texto en español es el que obliga; cualquier traducción es sólo de apoyo.",
      ],
    },
    {
      id: "c23",
      titulo: "23. Ley aplicable, PROFECO y tribunales",
      bloques: [
        "Este contrato se rige por las leyes federales de los Estados Unidos Mexicanos. Antes de demandar, te pedimos que nos escribas para buscar un arreglo; hacerlo no te quita ningún derecho ni plazo.",
        "**Si eres consumidor,** la PROFECO es competente en la vía administrativa para resolver cualquier controversia sobre la interpretación o el cumplimiento de este contrato, y puedes demandar ante los tribunales de tu domicilio o los del domicilio de HETNA, a tu elección.",
        "**Clientes de negocio:** ambas partes se someten expresamente a los tribunales competentes de Apizaco, Tlaxcala, domicilio de HETNA, y renuncian clara y terminantemente a cualquier otro fuero que les corresponda por su domicilio presente o futuro.",
      ],
    },
  ],
}

export const clienteEn: TextoContrato = {
  titulo: "Platform use agreement for customers",
  resumen: "The rules for buying, requesting quotes and hiring jobs on HETNA CNC. Also called the «Terms and conditions». Courtesy translation: the Spanish text is the binding one.",
  clausulas: [
    {
      id: "declaraciones",
      titulo: "Statements",
      bloques: [
        `**I. HETNA states:** that ${H.marca} (${H.sitio}) is a platform operated by ${H.nombre}, an individual with Mexican tax ID (RFC) ${H.rfc} and address at ${H.domicilio} (hereinafter, «HETNA»), where independent shops and sellers offer products, designs and manufacturing services.`,
        "**II. You state** (hereinafter, «you» or «the Customer»):",
        {
          lista: [
            "That you are of legal age and able to contract or, if you act for a company, that you have authority to bind it.",
            "That the information you give is true.",
            "That you had the full text of this agreement in view before accepting it, that you were able to read and review it on your own or with your adviser, and that you can download it.",
          ],
        },
        "**III. Consumer or business.** If you buy for personal use or are a consumer under Mexico's Federal Consumer Protection Law, nothing in this agreement takes away the rights that law gives you. Rules marked «business customers» only apply to those who buy or contract for their business activity and are not consumers under that law.",
      ],
    },
    {
      id: "marco-legal",
      titulo: "Applicable legal framework",
      bloques: [
        {
          lista: [
            "Political Constitution of the United Mexican States (arts. 5, 16, 17 and 28).",
            "Federal Consumer Protection Law: information and advertising (arts. 7 and 32), withdrawal (art. 56), internet purchases (art. 76 Bis), warranties (arts. 77 to 82), standard-form contracts (arts. 85 to 90) and refunds (art. 92).",
            "Commercial Code: contracts by electronic means (art. 80), data messages and electronic signature (arts. 89 to 97) and commercial agency (arts. 273 to 308).",
            "Federal Civil Code: consent by electronic means (art. 1803), breach (art. 1949), civil liability (arts. 1910, 2106 and 2117) and acts of God (art. 2111).",
            "Federal Copyright Law (arts. 114 Septies and 114 Octies) and Federal Law for the Protection of Industrial Property.",
            "Federal Law on Protection of Personal Data Held by Private Parties (2025).",
            "Federal Tax Code (arts. 29 and 29-A), on tax invoices.",
          ],
        },
        "If any of these laws is amended, the one in force applies. The articles are indicative and do not limit either party's rights.",
      ],
    },
    {
      id: "c1",
      titulo: "1. Purpose",
      bloques: [
        "HETNA gives you permission to use the platform personally, non-exclusively and at no cost to search, buy, request quotes, hire jobs and use the site's tools.",
        "When you buy or hire, a contract is formed between you and the seller or shop. This document governs your relationship with HETNA and the common rules of those transactions. It adds to the [Returns policy](/devoluciones), [Claims and mediation](/reclamaciones), the [Digital design licenses](/licencias-disenos) and the [Privacy notice](/aviso-de-privacidad). If anything conflicts and you are a consumer, whatever protects you most applies.",
      ],
    },
    {
      id: "c2",
      titulo: "2. Who sells to you and what HETNA does",
      bloques: [
        {
          lista: [
            "Each product or job is sold or made by the seller or shop shown on its page or proposal. They answer for the description, quality, lead time, warranty and invoice.",
            "When the page says HETNA sells it, HETNA is the seller and answers as such.",
            "HETNA operates the platform, receives payments on behalf of sellers, helps with shipping and handles claims. It doesn't manufacture, inspect or store what others sell.",
            "The «Verified shop» badge means HETNA reviewed certain documents of the shop on a date. It helps you decide but doesn't guarantee each job.",
          ],
        },
      ],
    },
    {
      id: "c3",
      titulo: "3. Your account and term",
      bloques: [
        {
          lista: [
            "Take care of your password: you are responsible for what is done with your account until you report unauthorized use.",
            "This agreement lasts while you use the platform. You can [delete your account](/eliminar-cuenta) anytime at no cost. Ongoing orders are finished under these rules.",
            "If you ever subscribe to a service with recurring charges, you will first see the price and how often it is charged, and you can cancel anytime with no penalty.",
          ],
        },
      ],
    },
    {
      id: "c4",
      titulo: "4. Store purchases, prices and invoices",
      bloques: [
        {
          lista: [
            "Prices are in Mexican pesos with taxes included, unless stated otherwise. Shipping cost and the total are shown before paying.",
            "Your purchase is final when payment is confirmed. If the product is no longer available or there was an obvious pricing error, you are told and your money is returned.",
            "You pay only through the electronic methods the platform shows (card with Stripe, Mercado Pago, PayPal or others). HETNA doesn't store your card numbers.",
            "If you pay in installments or on credit, the charges are set by your bank or the payment platform and are borne by you. You see them before confirming.",
            "**Every purchase can be invoiced.** The tax invoice (CFDI) for each product or job is issued by whoever sold it to you; you request it from your order with your tax details, and HETNA passes on your request.",
            "For store and Academy products, closing the deal outside the platform is not allowed.",
          ],
        },
      ],
    },
    {
      id: "c5",
      titulo: "5. Quotes and custom jobs",
      bloques: [
        {
          lista: [
            "Requesting quotes is free and doesn't oblige you to hire. Each proposal states price, lead time, conditions and validity.",
            "Work starts when you accept the proposal and the stated payment or deposit is received.",
            "**You answer for your files, dimensions, material and quantities being correct,** and for telling the shop what the part is for and which standards it must meet. The shop makes what you approve.",
            "If the part is critical (it bears people's weight, works under pressure, goes in a vehicle or medical device, or its failure may hurt someone), you must have the design and tests validated by a professional. HETNA doesn't do that calculation or validation.",
            "Before you choose a shop, communication goes through HETNA and contact details are hidden. When you choose, you decide whether to share your contact.",
            "You may both sign a HETNA SafeDeal agreement: it is optional, has no additional HETNA cost, and puts in writing what is made, the price, deadlines and deliverables.",
          ],
        },
      ],
    },
    {
      id: "c6",
      titulo: "6. Payments and protection",
      bloques: [
        "**Protected payments.** Only what you pay inside HETNA has its protection: it is recorded, the Returns policy applies and, if you pay HETNA, the money is released to the seller only when the rules of this clause are met. HETNA receives that money on the seller's behalf, so what you pay HETNA counts as paid to them.",
        {
          lista: [
            `**Store products.** The payment is released when you tap «All good, release payment» or, if you do nothing, ${P.liberacionTienda} days after delivery. Digital files are released when payment is confirmed.`,
            "**Deposits.** Each proposal states whether it asks for a deposit and how much. If you pay HETNA, HETNA holds the deposit and later payments until the job is finished.",
            "**Direct payment to the shop.** If you pay into the shop's account connected to HETNA, the money reaches it right away. HETNA doesn't hold it: any refund due is made by the shop, and HETNA may suspend one that doesn't comply. In this case the payment method's fee applies.",
            "**Cancelling a job.** If you cancel before the shop reports progress, you get back 100% of what you paid. After that your SafeDeal agreement applies or, if there is none, what HETNA decides based on progress and materials bought.",
            `**Delays.** If ${P.retrasoFabricacion} days pass from the promised date without delivery, you can cancel with a refund.`,
            `**Custom jobs.** The held payment is released when you confirm receipt or, if you neither confirm nor report a problem, ${P.cierreFabricacion} days after the shop marks the order as delivered. So check your part when you receive it.`,
            `**Problems.** You report them from your order or your request's link. HETNA holds what it has collected and not yet handed over, asks both sides for evidence and aims to decide in ${P.decisionDisputa} business days (this is a target: a complex case may take longer and you will be told): release the payment, partial refund or full refund.`,
          ],
        },
        "**Outside the platform.** In a manufacturing request you may agree on payment or delivery outside. That deal is directly between you: HETNA doesn't hold that money or answer for payments, deliveries or quality agreed outside. It does receive reports of fraud or misconduct.",
        "HETNA's decision defines what happens to the money it is holding. It is not a trial or arbitration: you keep your right to go to PROFECO or the courts.",
      ],
    },
    {
      id: "c7",
      titulo: "7. Shipping, returns and warranties",
      bloques: [
        {
          lista: [
            "Shipping is done by external carriers, with [Envíos HETNA](/servicios/envios-hetna) or arranged by the seller. Times are estimates. If the package doesn't arrive or arrives damaged, report it and the Returns policy applies.",
            `For new physical products bought online you can change your mind within ${P.devolucion} calendar days after delivery or within any longer period the law gives you. Custom-made items and digital files already downloaded can't be returned for a change of mind, but they can if they are defective or not what was offered.`,
            "If it arrived damaged, incomplete, different or defective, the seller pays the return label. If you changed your mind, you pay it.",
            `Refunds are made through the same payment method within at most ${P.reembolso} calendar days after approval.`,
            "Each seller gives the warranty stated on its page or proposal, in addition to the one the law sets.",
          ],
        },
        "Details are in the [Returns policy](/devoluciones).",
      ],
    },
    {
      id: "c8",
      titulo: "8. Proper use",
      bloques: [
        "You may not use the platform to:",
        {
          lista: [
            "Request weapons, their parts or accessories, explosives, parts to commit a crime, or license plates, seals, IDs, banknotes or official documents without authorization.",
            "Request copies of protected products, trademarks or designs without the owner's permission.",
            "Give false information, use other people's payment methods or dispute charges you know are correct.",
            "Post fake reviews, insult or harass, send spam or malware.",
            "Access other people's accounts or data, extract data in bulk or copy the software.",
            "Use a shop's quotes or data for anything other than your project.",
          ],
        },
        "If you buy for your business, the permits and standards for what you do with the product or part are your responsibility.",
      ],
    },
    {
      id: "c9",
      titulo: "9. What HETNA charges",
      bloques: [
        "HETNA doesn't charge you for using the platform or requesting quotes. It earns a commission paid by the seller or shop, per the [seller price list](/terminos-vendedores#tarifas): on store sales, services listed with a price and the Academy, and on jobs from a manufacturing request paid inside the platform. If a shop charges you online with the Cotizador app, it also pays the commission on that list.",
        "Services HETNA sells directly (for example, credits or shipping labels) show their price before paying, and HETNA invoices them.",
      ],
    },
    {
      id: "c10",
      titulo: "10. Personal data",
      bloques: [
        "HETNA handles your data as the [Privacy notice](/aviso-de-privacidad) explains. It doesn't sell it. It shares with the seller or shop only what is needed for your order (for example, name, delivery address and phone), and they answer for how they use it.",
        "You can request access, rectification, cancellation or objection through the means stated in the Notice.",
      ],
    },
    {
      id: "c11",
      titulo: "11. Your files: confidentiality, backup and deletion",
      bloques: [
        {
          lista: [
            "Your drawings, models and photos are yours. They are stored on servers and cloud contracted by HETNA, only to provide you the service.",
            "Whoever receives them in a request is bound by contract to keep them confidential and use them only to quote and make your job. You can see who downloaded them and when. If you upload very sensitive information, also protect it with your own agreement or mark your request as private.",
            `They are deleted up to ${P.conservacionArchivos} days after the request is closed or cancelled. Always keep your own copy: HETNA's backups are for recovering the whole platform, not single files.`,
            `Even if you delete your account, what the law requires, order and claim records, and the evidence of acceptance of this agreement are kept for at least ${P.conservacionFirma} years (Commercial Code, art. 49).`,
          ],
        },
      ],
    },
    {
      id: "c12",
      titulo: "12. Intellectual property and infringement notices",
      bloques: [
        {
          lista: [
            "You state that you have the right to use the files, trademarks and designs you upload or have made, and you authorize us to show them to shops only to quote and manufacture.",
            "Each digital design is bought with a license (personal, limited commercial or extended commercial) stated on its page and explained in [Digital design licenses](/licencias-disenos). None allows you to resell or share the files.",
            "The platform's software, texts and brand belong to HETNA or its licensors.",
          ],
        },
        `**Infringement notice.** Anyone who believes content infringes their rights writes to ${H.correo} with their name or their representative's, a contact method, which content it is, the right they hold and the exact link. HETNA will promptly remove or block the content and notify whoever published it, who may file a counter-notice. Accounts that infringe repeatedly are cancelled.`,
      ],
    },
    {
      id: "c13",
      titulo: "13. Free tools and availability",
      bloques: [
        "Calculators, estimates, design generators, G-code programs, simulations and artificial intelligence answers are an aid to guide you. They may contain errors: check dimensions, material and safety, and run a test before cutting, printing or buying material. The final price is the one in the proposal you accept.",
        "HETNA works to keep the site available, but there may be maintenance or third-party failures. If a failure affects a paid order, it is resolved under the rules of clauses 6 and 7.",
      ],
    },
    {
      id: "c14",
      titulo: "14. No employment or partnership",
      bloques: [
        "Shops are independent businesses: neither they nor their staff are HETNA employees. Hiring a job creates no employment or partnership between you, the shop and HETNA.",
      ],
    },
    {
      id: "c15",
      titulo: "15. Damage you cause to others",
      bloques: [
        "You answer for damage you cause to HETNA or others by giving false information, by using files, trademarks or designs without the right to, or by requesting something forbidden.",
        "**Business customers:** you also undertake to hold HETNA harmless and reimburse what it pays, including reasonable lawyers' fees, for third-party claims arising from your files and specifications, the use you give the products or parts, or your breach. You don't answer for the part of the damage caused by HETNA or the shop.",
      ],
    },
    {
      id: "c16",
      titulo: "16. Suspension",
      bloques: [
        "HETNA may suspend an account or a transaction if there are reasonable signs of fraud or an unlawful act, a forbidden order, an order from an authority or a security risk. It will tell you why, unless an authority forbids it, and you may respond. Suspension doesn't take away your right to receive what you paid for or your refund.",
      ],
    },
    {
      id: "c17",
      titulo: "17. Authorities and value of the records",
      bloques: [
        "HETNA cooperates with authorities and hands over the information they request under the law.",
        "The platform's electronic records (orders, payments, messages, progress, downloads, deliveries, claims and acceptances, with their date and IP address) serve as evidence of what happened under articles 89 to 97 of the Commercial Code. You can always present evidence to the contrary.",
      ],
    },
    {
      id: "c18",
      titulo: "18. HETNA's liability",
      bloques: [
        {
          lista: [
            "HETNA answers for its own service: operating the platform with care, keeping the records, applying these rules and handing over or returning the money it receives.",
            "The seller or shop answers for products, jobs and deliveries, except when HETNA is the seller.",
            "HETNA doesn't answer for what you agree or pay outside the platform, or for errors in the files or dimensions you gave.",
          ],
        },
        "**If you are a consumer,** this clause only explains who answers for what: it doesn't limit the liability the law assigns to HETNA.",
        "**Business customers:** HETNA doesn't owe expected profits, production stoppage or indirect damages, and its total liability, for any cause, doesn't exceed what it earned in commissions on your transactions in the 3 months before the event. This limit doesn't apply to held money that is due to you, nor when HETNA is the seller, nor if there is willful misconduct, bad faith or gross negligence by HETNA, nor where the law doesn't allow limiting it.",
      ],
    },
    {
      id: "c19",
      titulo: "19. Acts of God and force majeure",
      bloques: [
        "Nobody answers for delays or breaches caused by events beyond their control that they couldn't foresee or avoid (natural disasters, acts of authority, general power, internet or cloud outages, third-party strikes). If that prevents delivery to you, you are entitled to your refund.",
      ],
    },
    {
      id: "c20",
      titulo: "20. Changes to the agreement",
      bloques: [
        "HETNA may publish a new version. It only applies to what you do after accepting it: your earlier orders and requests keep the version you accepted. Clauses that by their nature must continue remain in force even if you delete your account (payments, warranties, files, intellectual property, liability and courts).",
      ],
    },
    {
      id: "c21",
      titulo: "21. Electronic acceptance and evidence",
      bloques: [
        "You accept this agreement when you create your account, pay for a purchase or send a request, after having its link in view. That action counts as your electronic signature.",
        "HETNA keeps as evidence: reference number, version, digital fingerprint of the text (SHA-256), name and email, date and time, IP address, browser and the transaction in which you accepted. You can download your PDF certificate in your account, under «Details and password», or request it if you bought without an account.",
      ],
    },
    {
      id: "c22",
      titulo: "22. Notices and entire agreement",
      bloques: [
        `Notices are sent to the email or WhatsApp you registered or to your account. You write to HETNA at ${CONTACT}, or at its address. Complaints have their own page: [Claims and mediation](/reclamaciones).`,
        "This agreement and the policies it mentions are the entire agreement on the use of the platform. If a court annuls a clause, the rest remain in force. The Spanish text is the binding one; any translation is only for support.",
      ],
    },
    {
      id: "c23",
      titulo: "23. Governing law, PROFECO and courts",
      bloques: [
        "This agreement is governed by the federal laws of the United Mexican States. Before suing, we ask you to write to us to seek a settlement; doing so doesn't take away any right or deadline.",
        "**If you are a consumer,** PROFECO is competent in the administrative route to resolve any dispute about the interpretation or performance of this agreement, and you may sue in the courts of your domicile or those of HETNA's domicile, at your choice.",
        "**Business customers:** both parties expressly submit to the competent courts of Apizaco, Tlaxcala, HETNA's domicile, and clearly and definitively waive any other venue to which they may be entitled by their present or future domicile.",
      ],
    },
  ],
}
