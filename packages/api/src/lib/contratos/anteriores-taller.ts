// Textos anteriores de los Términos para vendedores, para que quien los aceptó
// pueda seguir descargando lo que aceptó. Sacados del historial de git de la página
// (961bdb0a7 y 80b5b324b): entonces todavía no se guardaba el texto ni su huella.
// La 1.9 tuvo dos textos: el 19 dic 2026 se agregó el cargo del procesador de pago.
// NO se editan.
import type { TextoContrato } from "./datos"

/** Desde este momento la página mostró el segundo texto de la 1.9. */
export const CAMBIO_19 = "2026-12-19T18:10:35Z"

export const taller19a: TextoContrato = {
  "titulo": "Términos para vendedores",
  "resumen": "Las reglas para vender productos y servicios en HETNA CNC.",
  "clausulas": [
    {
      "id": "a1",
      "titulo": "1. Quiénes somos y qué acuerdan estos términos",
      "bloques": [
        "HETNA CNC (hetnacnc.com) es una plataforma operada por Roberto Rivera Sánchez, persona física que opera HETNA CNC, con domicilio en Francisco I. Madero 1000, Col. Centro, Apizaco, Tlax., C.P. 90300 (en adelante, «HETNA»). En HETNA, talleres, fabricantes y comercios (cada uno, el «Vendedor») publican y venden productos, diseños y servicios de CNC a clientes.",
        "Estos términos son el contrato entre HETNA y el Vendedor. Se suman a los [Términos y condiciones](/terminos-y-condiciones) generales y al [Aviso de privacidad](/aviso-de-privacidad). Si algo se contradice, para el Vendedor mandan estos términos.",
        "HETNA actúa como intermediario: pone la plataforma, cobra al cliente por cuenta del Vendedor y le entrega su pago. La venta de cada producto o servicio la hace el Vendedor, que es responsable frente al cliente por lo que vende."
      ]
    },
    {
      "id": "a2",
      "titulo": "2. Aceptación",
      "bloques": [
        "Aceptas estos términos al marcar la casilla «He leído y acepto» en la entrada de tu panel de vendedor o en «Activa tu cuenta». HETNA guarda la versión que aceptaste, la fecha y la dirección IP. Cuando publiquemos una versión nueva te la pediremos de nuevo antes de publicar o cotizar. Si no estás de acuerdo, no uses la cuenta."
      ]
    },
    {
      "id": "a3",
      "titulo": "3. Quién puede vender",
      "bloques": [
        {
          "lista": [
            "Personas mayores de edad con capacidad legal para contratar, o empresas legalmente constituidas, representadas por alguien con facultades.",
            "Debes dar datos verdaderos y mantenerlos al día: nombre o razón social, contacto, domicilio del taller y, para recibir pagos y aplicar retenciones, tu RFC y tus datos bancarios.",
            "Eres responsable de lo que se haga con tu cuenta y de mantener segura tu contraseña. Si invitas a otras personas a tu cuenta, respondes por ellas.",
            "Para publicar productos, cursos o libros y para cotizar solicitudes debes tener sesión iniciada y verificar una tarjeta de débito o crédito a tu nombre o de tu negocio. La verificación es sin costo: la hace Stripe consultando a tu banco, sin cobrarte nada, y sólo sirve para comprobar que la cuenta es real. Si Stripe no estuviera disponible, se puede verificar con Mercado Pago o PayPal con un cargo de $10 MXN que se devuelve. HETNA no ve ni guarda el número de la tarjeta y no la usa para otros cobros."
          ]
        }
      ]
    },
    {
      "id": "a4",
      "titulo": "4. Verificación del taller",
      "bloques": [
        {
          "lista": [
            "La verificación es voluntaria. Para obtener la insignia «Taller verificado» subes tu identificación oficial y fotos de tu taller desde tu panel (Verificación).",
            "Tus documentos son privados y se tratan solo para verificarte, como explica el Aviso de privacidad. Se borran automáticamente en los plazos que ahí se indican.",
            "HETNA puede negar o retirar la insignia si los documentos no coinciden, son falsos o el taller deja de cumplir estos términos. La insignia confirma que el taller existe; no es una garantía de cada trabajo."
          ]
        }
      ]
    },
    {
      "id": "a5",
      "titulo": "5. Publicaciones",
      "bloques": [
        {
          "lista": [
            "Tus productos y cambios se publican de inmediato, sin revisión previa de HETNA. Por eso eres el único responsable de que cada publicación sea verdadera, completa y legal.",
            "Describe con precisión: material, medidas, estado (nuevo o usado), tiempo de entrega, existencias, garantía y lo que incluye. Las fotos deben ser del producto real, con fondo blanco.",
            "Los precios se publican en pesos mexicanos y deben incluir los impuestos aplicables. El precio publicado es el que pagará el cliente; no puedes cobrar cargos adicionales fuera de la plataforma.",
            "HETNA puede ocultar o retirar, sin aviso previo, publicaciones que incumplan estos términos o la ley, y te avisará el motivo."
          ]
        }
      ]
    },
    {
      "id": "a6",
      "titulo": "6. Productos y servicios prohibidos",
      "bloques": [
        "No puedes publicar ni vender, entre otros:",
        {
          "lista": [
            "Armas, partes o accesorios de armas, y archivos o servicios para fabricarlos.",
            "Productos ilegales, robados, falsificados o que infrinjan marcas, patentes o derechos de autor (incluidos diseños DXF, SVG o STL de otras personas sin permiso).",
            "Productos que deban cumplir una Norma Oficial Mexicana o un permiso y no lo cumplan.",
            "Bases de datos o datos personales de terceros.",
            "Cualquier cosa cuya venta prohíba la ley o que ponga en riesgo la salud o la seguridad de las personas."
          ]
        }
      ]
    },
    {
      "id": "a7",
      "titulo": "7. Propiedad intelectual",
      "bloques": [
        {
          "lista": [
            "Declaras que tienes derecho a vender lo que publicas y a usar las fotos, textos, marcas y diseños de tus publicaciones.",
            "Das a HETNA permiso gratuito, no exclusivo y mientras dure tu cuenta, para mostrar ese contenido en el sitio, en sus redes sociales y en su publicidad, con el fin de promover tus productos y la plataforma.",
            "Videos y fotos de tus trabajos: si los subes en \"Promociona tu taller\" y marcas la casilla de autorización, das a HETNA permiso gratuito y no exclusivo para publicarlos en el sitio, en sus redes sociales y en su publicidad, siempre con el nombre de tu taller y la liga a tu perfil. Puedes retirarlos cuando quieras desde tu panel: HETNA deja de usarlos y quita en un plazo razonable lo que ya haya publicado. Al subirlos declaras que son tuyos, que no incluyen música, marcas ni imágenes de terceros sin permiso y que tienes permiso de tu cliente para mostrar la pieza, o que en ellos no se reconoce su diseño ni información confidencial.",
            "Si alguien reclama que una publicación infringe sus derechos, HETNA puede retirarla mientras se aclara, y te pedirá tu respuesta. Los reclamos se envían por el correo contacto@hetnacnc.com, WhatsApp +52 221 707 6014 o el teléfono +52 221 707 6014."
          ]
        }
      ]
    },
    {
      "id": "a8",
      "titulo": "8. Ventas, comisiones y pagos",
      "bloques": [
        {
          "lista": [
            "El cliente paga dentro de la plataforma (PayPal, Mercado Pago u otros medios que indique HETNA). HETNA recibe el pago por tu cuenta.",
            "HETNA te paga el importe de cada venta menos la comisión vigente y, en su caso, las retenciones de impuestos (cláusula 9) y los costos de envío que correspondan. La comisión depende del tipo de producto y está en la lista de precios de esta misma cláusula (abajo) y en tu panel, en Mi tablero. Publicar es gratis: sólo se cobra cuando vendes.",
            "Cuándo se libera tu pago: los diseños y archivos digitales, en cuanto se confirma el pago del cliente; los productos físicos, en cuanto el cliente toca «Todo bien, liberar pago» en su compra o, si no hace nada, 3 días después de que el pedido se entrega (lo marca el rastreo de la guía). Si el cliente toca «Tengo un problema», el pago se congela hasta que HETNA decide. Ves tu saldo pendiente, disponible y pagado en tu panel, en Mi saldo.",
            "El cliente puede reportar un problema hasta 7 días naturales después de la entrega. Si el reclamo procede cuando tu pago ya se liberó o ya se te pagó, el reembolso (y la guía de regreso, cuando la culpa es tuya) se descuenta de tus siguientes ventas. Lo mismo aplica a una devolución o un contracargo procedente. HETNA puede retener pagos relacionados con una devolución, un contracargo, un reclamo o una sospecha de fraude, mientras se resuelve.",
            "Cursos, libros y PDF de la Academia HETNA: publicarlos es gratis. Si los cobras, HETNA cobra la comisión que indica la lista de precios (abajo) sobre el precio de cada venta y el resto se abona a tu saldo en cuanto se confirma el pago. Lo que publicas gratis no paga comisión.",
            "Artículos en el blog: si eres instructor y escribes artículos propios en el blog de HETNA (desde tu panel, sección Blog), cada artículo que HETNA aprueba baja la comisión de tus cursos como indica la lista de precios, durante el tiempo que ahí se señala. Aplica a ventas nuevas. HETNA puede rechazar o retirar artículos copiados, publicitarios o que no aporten, y entonces dejan de contar.",
            "Al publicar un libro, PDF o curso declaras que el contenido es tuyo o que tienes permiso para venderlo. HETNA puede retirar el que infrinja derechos de terceros (cláusula 7).",
            "Los cambios de comisión o de plan se avisan con al menos 15 días de anticipación y no afectan pedidos ya pagados.",
            "Ventas de la tienda y de la Academia: está prohibido cerrarlas fuera de la plataforma o pedir al cliente que pague por otro medio. Hacerlo puede causar la suspensión de la cuenta.",
            "Solicitudes de fabricación (licitaciones): a partir del 13 de diciembre de 2026, HETNA cobra una comisión por usar la plataforma sobre lo que el cliente paga dentro de ella: 1% tus primeros 3 meses (6 si eres taller fundador) y después 5%, y la comisión del procesador de pago (Mercado Pago, PayPal o Stripe) siempre corre por tu cuenta: si cobras directo, tu cuenta te la descuenta; si cobra HETNA, se descuenta al liberarte el pago. Además pagas tus planes de suscripción (lista de precios, abajo). Antes de que el cliente te elija, la comunicación va por HETNA y no puedes pedir ni dar datos de contacto. Si te elige y comparte su contacto, pueden acordar el pago dentro o fuera de la plataforma. Sólo el pago hecho dentro de HETNA (directo a tu Mercado Pago o PayPal conectado, o a HETNA como respaldo, que te lo libera cuando el cliente confirma que recibió) queda registrado y protegido; lo acordado por fuera es directamente entre tú y el cliente.",
            "Protección en solicitudes de fabricación pagadas dentro de HETNA: si el cliente cancela antes de que reportes avance de fabricación en tu panel, se le devuelve el 100 % de lo que pagó. Si pasan 7 días de la fecha de entrega que prometiste sin entregar, el cliente puede cancelar con reembolso. Si el cliente reporta un problema (pieza defectuosa, distinta a lo acordado u otro), HETNA retiene lo que haya cobrado, te pide tu versión y tu evidencia, y decide en un máximo de 5 días hábiles: liberarte el pago, reembolso parcial o total. Lo que retiene HETNA se te libera cuando el cliente confirma que recibió o 10 días después de que marcas el pedido como entregado, si no hay un problema abierto. Si te pagó directo a tu cuenta conectada, respondes tú del reembolso que decida HETNA; no hacerlo puede causar la suspensión de la cuenta."
          ]
        },
        "**Lista de precios y comisiones**",
        "Lo que cuesta cada servicio de HETNA. La misma lista aparece en la portada de tu panel de vendedor.",
        "(La lista de precios y comisiones se mostraba aquí.)"
      ]
    },
    {
      "id": "a9",
      "titulo": "9. Impuestos",
      "bloques": [
        {
          "lista": [
            "Cada Vendedor cumple sus propias obligaciones fiscales y emite los comprobantes (CFDI) que le correspondan por sus ventas.",
            "Cuando la ley obligue a HETNA, como plataforma digital de intermediación, a retener impuestos (ISR e IVA) de los pagos que te hace, HETNA los retendrá, los enterará al SAT y te entregará el comprobante de retenciones. Si no proporcionas tu RFC, la ley puede obligar a retenciones mayores."
          ]
        }
      ]
    },
    {
      "id": "a10",
      "titulo": "10. Envíos y entregas",
      "bloques": [
        {
          "lista": [
            "Debes preparar y entregar cada pedido en el tiempo publicado, bien empacado para que llegue en buen estado.",
            "Si usas Envíos HETNA, la guía se genera desde tu panel; si entregas por tu cuenta, debes registrar el número de rastreo.",
            "Si usas Envíos HETNA, la guía se cotiza con el peso y las medidas de tus productos. Antes de comprarla confirmas que la caja ya embalada mide y pesa eso o menos. Si la paquetería reporta más (sobrepeso), ese cobro es tuyo: puedes pagarlo con la liga que te mandamos o se descuenta de tu siguiente pago de ventas. Mientras tengas un sobrepeso por pagar no podrás generar nuevas guías.",
            "Con la etiqueta pegada y antes de entregar la caja, sube en tu panel (Guías) 4 fotos con la guía visible: alto, largo y ancho con cinta métrica y la caja en la báscula. Son la prueba para disputar un sobrepeso. Si pasan 24 horas sin subirlas, no podrás generar otra guía hasta que lo hagas, y sin ellas el sobrepeso se cobra completo.",
            "Si no puedes cumplir un pedido, avisa al cliente y a HETNA de inmediato; el cliente podrá cancelar y recibir su reembolso."
          ]
        }
      ]
    },
    {
      "id": "a11",
      "titulo": "11. Devoluciones, garantías y atención al cliente",
      "bloques": [
        {
          "lista": [
            "Debes respetar la [Política de devoluciones](/devoluciones) de HETNA y las garantías que ofreces en tus publicaciones, así como la Ley Federal de Protección al Consumidor.",
            "Debes responder las preguntas y reclamos de los clientes dentro de la plataforma, en un plazo máximo de 3 días hábiles. Los reclamos de compras los respondes en tu panel, en Reclamos, con tu versión y tu evidencia (fotos del producto antes de enviarlo, del empaque, la guía). Si no respondes a tiempo, el reclamo se resuelve a favor del cliente.",
            "En una devolución, la guía de regreso la pagas tú si el producto llegó dañado, incompleto, distinto, con defecto o no llegó; la paga el cliente si se arrepintió de la compra.",
            "Si una devolución o reembolso procede por causa tuya, el importe se descuenta de tus pagos."
          ]
        }
      ]
    },
    {
      "id": "a12",
      "titulo": "12. Datos personales de los clientes",
      "bloques": [
        {
          "lista": [
            "Para cumplir un pedido recibes algunos datos del cliente (nombre, dirección de entrega, teléfono). Los recibes como responsable independiente: debes usarlos solo para fabricar, enviar y dar garantía de ese pedido, y cumplir la ley de protección de datos que te aplique.",
            "No puedes usarlos para enviar publicidad sin el consentimiento del cliente, venderlos, compartirlos ni contactar al cliente para hacer tratos fuera de HETNA. En las solicitudes de fabricación, el contacto que el cliente decide compartirte al elegirte sólo puedes usarlo para ese trabajo.",
            "Debes protegerlos y borrarlos cuando ya no los necesites. Si sufres una pérdida o robo de esos datos, avisa a HETNA de inmediato.",
            "Tus propios datos como Vendedor (incluidos los bancarios y los de verificación) se tratan como explica el Aviso de privacidad."
          ]
        }
      ]
    },
    {
      "id": "a13",
      "titulo": "13. Conducta",
      "bloques": [
        {
          "lista": [
            "Trato respetuoso con clientes, otros vendedores y el equipo de HETNA.",
            "No manipular reseñas, calificaciones ni posiciones en el sitio (por ejemplo, con compras o reseñas falsas).",
            "No usar la plataforma para enviar spam, malware o intentar acceder a cuentas o datos ajenos."
          ]
        }
      ]
    },
    {
      "id": "a14",
      "titulo": "14. Suspensión y baja",
      "bloques": [
        {
          "lista": [
            "HETNA puede suspender o dar de baja una cuenta que incumpla estos términos o la ley. Salvo en casos graves (fraude, productos prohibidos, riesgo para personas), primero te avisará el motivo y te dará la oportunidad de corregirlo.",
            "Puedes darte de baja cuando quieras desde tu panel o escribiendo por el correo contacto@hetnacnc.com, WhatsApp +52 221 707 6014 o el teléfono +52 221 707 6014. Debes terminar los pedidos que ya estén pagados.",
            "Al terminar la relación, HETNA te pagará los saldos pendientes una vez concluidos los plazos de devolución y los reclamos abiertos."
          ]
        }
      ]
    },
    {
      "id": "a15",
      "titulo": "15. Responsabilidad",
      "bloques": [
        {
          "lista": [
            "Respondes por tus productos, servicios, publicaciones y por el cumplimiento de tus obligaciones legales y fiscales.",
            "Te comprometes a sacar en paz y a salvo a HETNA, y a reembolsarle los gastos razonables, frente a reclamaciones de clientes, autoridades o terceros causadas por tus productos, tus publicaciones o tu incumplimiento de estos términos.",
            "HETNA hace lo razonable para que la plataforma funcione, pero no responde por interrupciones, fallas de terceros (bancos, procesadores de pago, paqueterías) ni por ventas que no se concreten. Nada de esto limita los derechos que la ley da a los consumidores."
          ]
        }
      ]
    },
    {
      "id": "a16",
      "titulo": "16. Relación entre las partes",
      "bloques": [
        "HETNA y el Vendedor son independientes. Estos términos no crean una sociedad, relación laboral, de agencia ni de franquicia."
      ]
    },
    {
      "id": "a17",
      "titulo": "17. Cambios a estos términos",
      "bloques": [
        "HETNA puede actualizar estos términos. Te avisará por correo o en tu panel con al menos 15 días de anticipación. Si sigues vendiendo después de esa fecha, aceptas los nuevos términos; si no estás de acuerdo, puedes darte de baja."
      ]
    },
    {
      "id": "a18",
      "titulo": "18. Ley aplicable y tribunales",
      "bloques": [
        "Estos términos se rigen por las leyes federales de los Estados Unidos Mexicanos. Para cualquier controversia, las partes se someten a los tribunales competentes de Apizaco, Tlaxcala, y renuncian a cualquier otro fuero que pudiera corresponderles por su domicilio presente o futuro."
      ]
    },
    {
      "id": "a19",
      "titulo": "19. Contacto",
      "bloques": [
        "Para dudas sobre estos términos escríbenos por el correo contacto@hetnacnc.com, WhatsApp +52 221 707 6014 o el teléfono +52 221 707 6014."
      ]
    }
  ]
}

export const taller19b: TextoContrato = {
  "titulo": "Términos para vendedores",
  "resumen": "Las reglas para vender productos y servicios en HETNA CNC.",
  "clausulas": [
    {
      "id": "a1",
      "titulo": "1. Quiénes somos y qué acuerdan estos términos",
      "bloques": [
        "HETNA CNC (hetnacnc.com) es una plataforma operada por Roberto Rivera Sánchez, persona física que opera HETNA CNC, con domicilio en Francisco I. Madero 1000, Col. Centro, Apizaco, Tlax., C.P. 90300 (en adelante, «HETNA»). En HETNA, talleres, fabricantes y comercios (cada uno, el «Vendedor») publican y venden productos, diseños y servicios de CNC a clientes.",
        "Estos términos son el contrato entre HETNA y el Vendedor. Se suman a los [Términos y condiciones](/terminos-y-condiciones) generales y al [Aviso de privacidad](/aviso-de-privacidad). Si algo se contradice, para el Vendedor mandan estos términos.",
        "HETNA actúa como intermediario: pone la plataforma, cobra al cliente por cuenta del Vendedor y le entrega su pago. La venta de cada producto o servicio la hace el Vendedor, que es responsable frente al cliente por lo que vende."
      ]
    },
    {
      "id": "a2",
      "titulo": "2. Aceptación",
      "bloques": [
        "Aceptas estos términos al marcar la casilla «He leído y acepto» en la entrada de tu panel de vendedor o en «Activa tu cuenta». HETNA guarda la versión que aceptaste, la fecha y la dirección IP. Cuando publiquemos una versión nueva te la pediremos de nuevo antes de publicar o cotizar. Si no estás de acuerdo, no uses la cuenta."
      ]
    },
    {
      "id": "a3",
      "titulo": "3. Quién puede vender",
      "bloques": [
        {
          "lista": [
            "Personas mayores de edad con capacidad legal para contratar, o empresas legalmente constituidas, representadas por alguien con facultades.",
            "Debes dar datos verdaderos y mantenerlos al día: nombre o razón social, contacto, domicilio del taller y, para recibir pagos y aplicar retenciones, tu RFC y tus datos bancarios.",
            "Eres responsable de lo que se haga con tu cuenta y de mantener segura tu contraseña. Si invitas a otras personas a tu cuenta, respondes por ellas.",
            "Para publicar productos, cursos o libros y para cotizar solicitudes debes tener sesión iniciada y verificar una tarjeta de débito o crédito a tu nombre o de tu negocio. La verificación es sin costo: la hace Stripe consultando a tu banco, sin cobrarte nada, y sólo sirve para comprobar que la cuenta es real. Si Stripe no estuviera disponible, se puede verificar con Mercado Pago o PayPal con un cargo de $10 MXN que se devuelve. HETNA no ve ni guarda el número de la tarjeta y no la usa para otros cobros."
          ]
        }
      ]
    },
    {
      "id": "a4",
      "titulo": "4. Verificación del taller",
      "bloques": [
        {
          "lista": [
            "La verificación es voluntaria. Para obtener la insignia «Taller verificado» subes tu identificación oficial y fotos de tu taller desde tu panel (Verificación).",
            "Tus documentos son privados y se tratan solo para verificarte, como explica el Aviso de privacidad. Se borran automáticamente en los plazos que ahí se indican.",
            "HETNA puede negar o retirar la insignia si los documentos no coinciden, son falsos o el taller deja de cumplir estos términos. La insignia confirma que el taller existe; no es una garantía de cada trabajo."
          ]
        }
      ]
    },
    {
      "id": "a5",
      "titulo": "5. Publicaciones",
      "bloques": [
        {
          "lista": [
            "Tus productos y cambios se publican de inmediato, sin revisión previa de HETNA. Por eso eres el único responsable de que cada publicación sea verdadera, completa y legal.",
            "Describe con precisión: material, medidas, estado (nuevo o usado), tiempo de entrega, existencias, garantía y lo que incluye. Las fotos deben ser del producto real, con fondo blanco.",
            "Los precios se publican en pesos mexicanos y deben incluir los impuestos aplicables. El precio publicado es el que pagará el cliente; no puedes cobrar cargos adicionales fuera de la plataforma.",
            "HETNA puede ocultar o retirar, sin aviso previo, publicaciones que incumplan estos términos o la ley, y te avisará el motivo."
          ]
        }
      ]
    },
    {
      "id": "a6",
      "titulo": "6. Productos y servicios prohibidos",
      "bloques": [
        "No puedes publicar ni vender, entre otros:",
        {
          "lista": [
            "Armas, partes o accesorios de armas, y archivos o servicios para fabricarlos.",
            "Productos ilegales, robados, falsificados o que infrinjan marcas, patentes o derechos de autor (incluidos diseños DXF, SVG o STL de otras personas sin permiso).",
            "Productos que deban cumplir una Norma Oficial Mexicana o un permiso y no lo cumplan.",
            "Bases de datos o datos personales de terceros.",
            "Cualquier cosa cuya venta prohíba la ley o que ponga en riesgo la salud o la seguridad de las personas."
          ]
        }
      ]
    },
    {
      "id": "a7",
      "titulo": "7. Propiedad intelectual",
      "bloques": [
        {
          "lista": [
            "Declaras que tienes derecho a vender lo que publicas y a usar las fotos, textos, marcas y diseños de tus publicaciones.",
            "Das a HETNA permiso gratuito, no exclusivo y mientras dure tu cuenta, para mostrar ese contenido en el sitio, en sus redes sociales y en su publicidad, con el fin de promover tus productos y la plataforma.",
            "Videos y fotos de tus trabajos: si los subes en \"Promociona tu taller\" y marcas la casilla de autorización, das a HETNA permiso gratuito y no exclusivo para publicarlos en el sitio, en sus redes sociales y en su publicidad, siempre con el nombre de tu taller y la liga a tu perfil. Puedes retirarlos cuando quieras desde tu panel: HETNA deja de usarlos y quita en un plazo razonable lo que ya haya publicado. Al subirlos declaras que son tuyos, que no incluyen música, marcas ni imágenes de terceros sin permiso y que tienes permiso de tu cliente para mostrar la pieza, o que en ellos no se reconoce su diseño ni información confidencial.",
            "Si alguien reclama que una publicación infringe sus derechos, HETNA puede retirarla mientras se aclara, y te pedirá tu respuesta. Los reclamos se envían por el correo contacto@hetnacnc.com, WhatsApp +52 221 707 6014 o el teléfono +52 221 707 6014."
          ]
        }
      ]
    },
    {
      "id": "a8",
      "titulo": "8. Ventas, comisiones y pagos",
      "bloques": [
        {
          "lista": [
            "El cliente paga dentro de la plataforma (PayPal, Mercado Pago u otros medios que indique HETNA). HETNA recibe el pago por tu cuenta.",
            "HETNA te paga el importe de cada venta menos la comisión vigente y, en su caso, las retenciones de impuestos (cláusula 9) y los costos de envío que correspondan. La comisión depende del tipo de producto y está en la lista de precios de esta misma cláusula (abajo) y en tu panel, en Mi tablero. Publicar es gratis: sólo se cobra cuando vendes.",
            "Cargo del procesador de pago: en las ventas de la tienda, a partir del 19 de diciembre de 2026, el cargo que cobra el procesador (Stripe o Mercado Pago: un porcentaje más una cuota fija por cobro, con IVA) corre por tu cuenta y se descuenta de tu saldo en cada venta. Lo ves en tu panel, en Mi saldo, en la columna «Cargo de pago». No aplica a ventas anteriores a esa fecha.",
            "Cuándo se libera tu pago: los diseños y archivos digitales, en cuanto se confirma el pago del cliente; los productos físicos, en cuanto el cliente toca «Todo bien, liberar pago» en su compra o, si no hace nada, 3 días después de que el pedido se entrega (lo marca el rastreo de la guía). Si el cliente toca «Tengo un problema», el pago se congela hasta que HETNA decide. Ves tu saldo pendiente, disponible y pagado en tu panel, en Mi saldo. Los pagos con tarjeta (Stripe) tardan de 3 a 4 días en llegar a HETNA y los de Mercado Pago llegan al instante: HETNA te transfiere cuando el dinero ya está en su cuenta.",
            "El cliente puede reportar un problema hasta 7 días naturales después de la entrega. Si el reclamo procede cuando tu pago ya se liberó o ya se te pagó, el reembolso (y la guía de regreso, cuando la culpa es tuya) se descuenta de tus siguientes ventas. Lo mismo aplica a una devolución o un contracargo procedente. HETNA puede retener pagos relacionados con una devolución, un contracargo, un reclamo o una sospecha de fraude, mientras se resuelve.",
            "Cursos, libros y PDF de la Academia HETNA: publicarlos es gratis. Si los cobras, HETNA cobra la comisión que indica la lista de precios (abajo) sobre el precio de cada venta y el resto se abona a tu saldo en cuanto se confirma el pago. Lo que publicas gratis no paga comisión.",
            "Artículos en el blog: si eres instructor y escribes artículos propios en el blog de HETNA (desde tu panel, sección Blog), cada artículo que HETNA aprueba baja la comisión de tus cursos como indica la lista de precios, durante el tiempo que ahí se señala. Aplica a ventas nuevas. HETNA puede rechazar o retirar artículos copiados, publicitarios o que no aporten, y entonces dejan de contar.",
            "Al publicar un libro, PDF o curso declaras que el contenido es tuyo o que tienes permiso para venderlo. HETNA puede retirar el que infrinja derechos de terceros (cláusula 7).",
            "Los cambios de comisión o de plan se avisan con al menos 15 días de anticipación y no afectan pedidos ya pagados.",
            "Ventas de la tienda y de la Academia: está prohibido cerrarlas fuera de la plataforma o pedir al cliente que pague por otro medio. Hacerlo puede causar la suspensión de la cuenta.",
            "Solicitudes de fabricación (licitaciones): a partir del 13 de diciembre de 2026, HETNA cobra una comisión por usar la plataforma sobre lo que el cliente paga dentro de ella: 1% tus primeros 3 meses (6 si eres taller fundador) y después 5%, y la comisión del procesador de pago (Mercado Pago, PayPal o Stripe) siempre corre por tu cuenta: si cobras directo, tu cuenta te la descuenta; si cobra HETNA, se descuenta al liberarte el pago. Además pagas tus planes de suscripción (lista de precios, abajo). Antes de que el cliente te elija, la comunicación va por HETNA y no puedes pedir ni dar datos de contacto. Si te elige y comparte su contacto, pueden acordar el pago dentro o fuera de la plataforma. Sólo el pago hecho dentro de HETNA (directo a tu Mercado Pago o PayPal conectado, o a HETNA como respaldo, que te lo libera cuando el cliente confirma que recibió) queda registrado y protegido; lo acordado por fuera es directamente entre tú y el cliente.",
            "Protección en solicitudes de fabricación pagadas dentro de HETNA: si el cliente cancela antes de que reportes avance de fabricación en tu panel, se le devuelve el 100 % de lo que pagó. Si pasan 7 días de la fecha de entrega que prometiste sin entregar, el cliente puede cancelar con reembolso. Si el cliente reporta un problema (pieza defectuosa, distinta a lo acordado u otro), HETNA retiene lo que haya cobrado, te pide tu versión y tu evidencia, y decide en un máximo de 5 días hábiles: liberarte el pago, reembolso parcial o total. Lo que retiene HETNA se te libera cuando el cliente confirma que recibió o 10 días después de que marcas el pedido como entregado, si no hay un problema abierto. Si te pagó directo a tu cuenta conectada, respondes tú del reembolso que decida HETNA; no hacerlo puede causar la suspensión de la cuenta."
          ]
        },
        "**Lista de precios y comisiones**",
        "Lo que cuesta cada servicio de HETNA. La misma lista aparece en la portada de tu panel de vendedor.",
        "(La lista de precios y comisiones se mostraba aquí.)"
      ]
    },
    {
      "id": "a9",
      "titulo": "9. Impuestos",
      "bloques": [
        {
          "lista": [
            "Cada Vendedor cumple sus propias obligaciones fiscales y emite los comprobantes (CFDI) que le correspondan por sus ventas.",
            "Cuando la ley obligue a HETNA, como plataforma digital de intermediación, a retener impuestos (ISR e IVA) de los pagos que te hace, HETNA los retendrá, los enterará al SAT y te entregará el comprobante de retenciones. Si no proporcionas tu RFC, la ley puede obligar a retenciones mayores."
          ]
        }
      ]
    },
    {
      "id": "a10",
      "titulo": "10. Envíos y entregas",
      "bloques": [
        {
          "lista": [
            "Debes preparar y entregar cada pedido en el tiempo publicado, bien empacado para que llegue en buen estado.",
            "Si usas Envíos HETNA, la guía se genera desde tu panel; si entregas por tu cuenta, debes registrar el número de rastreo.",
            "Si usas Envíos HETNA, la guía se cotiza con el peso y las medidas de tus productos. Antes de comprarla confirmas que la caja ya embalada mide y pesa eso o menos. Si la paquetería reporta más (sobrepeso), ese cobro es tuyo: puedes pagarlo con la liga que te mandamos o se descuenta de tu siguiente pago de ventas. Mientras tengas un sobrepeso por pagar no podrás generar nuevas guías.",
            "Con la etiqueta pegada y antes de entregar la caja, sube en tu panel (Guías) 4 fotos con la guía visible: alto, largo y ancho con cinta métrica y la caja en la báscula. Son la prueba para disputar un sobrepeso. Si pasan 24 horas sin subirlas, no podrás generar otra guía hasta que lo hagas, y sin ellas el sobrepeso se cobra completo.",
            "Si no puedes cumplir un pedido, avisa al cliente y a HETNA de inmediato; el cliente podrá cancelar y recibir su reembolso."
          ]
        }
      ]
    },
    {
      "id": "a11",
      "titulo": "11. Devoluciones, garantías y atención al cliente",
      "bloques": [
        {
          "lista": [
            "Debes respetar la [Política de devoluciones](/devoluciones) de HETNA y las garantías que ofreces en tus publicaciones, así como la Ley Federal de Protección al Consumidor.",
            "Debes responder las preguntas y reclamos de los clientes dentro de la plataforma, en un plazo máximo de 3 días hábiles. Los reclamos de compras los respondes en tu panel, en Reclamos, con tu versión y tu evidencia (fotos del producto antes de enviarlo, del empaque, la guía). Si no respondes a tiempo, el reclamo se resuelve a favor del cliente.",
            "En una devolución, la guía de regreso la pagas tú si el producto llegó dañado, incompleto, distinto, con defecto o no llegó; la paga el cliente si se arrepintió de la compra.",
            "Si una devolución o reembolso procede por causa tuya, el importe se descuenta de tus pagos."
          ]
        }
      ]
    },
    {
      "id": "a12",
      "titulo": "12. Datos personales de los clientes",
      "bloques": [
        {
          "lista": [
            "Para cumplir un pedido recibes algunos datos del cliente (nombre, dirección de entrega, teléfono). Los recibes como responsable independiente: debes usarlos solo para fabricar, enviar y dar garantía de ese pedido, y cumplir la ley de protección de datos que te aplique.",
            "No puedes usarlos para enviar publicidad sin el consentimiento del cliente, venderlos, compartirlos ni contactar al cliente para hacer tratos fuera de HETNA. En las solicitudes de fabricación, el contacto que el cliente decide compartirte al elegirte sólo puedes usarlo para ese trabajo.",
            "Debes protegerlos y borrarlos cuando ya no los necesites. Si sufres una pérdida o robo de esos datos, avisa a HETNA de inmediato.",
            "Tus propios datos como Vendedor (incluidos los bancarios y los de verificación) se tratan como explica el Aviso de privacidad."
          ]
        }
      ]
    },
    {
      "id": "a13",
      "titulo": "13. Conducta",
      "bloques": [
        {
          "lista": [
            "Trato respetuoso con clientes, otros vendedores y el equipo de HETNA.",
            "No manipular reseñas, calificaciones ni posiciones en el sitio (por ejemplo, con compras o reseñas falsas).",
            "No usar la plataforma para enviar spam, malware o intentar acceder a cuentas o datos ajenos."
          ]
        }
      ]
    },
    {
      "id": "a14",
      "titulo": "14. Suspensión y baja",
      "bloques": [
        {
          "lista": [
            "HETNA puede suspender o dar de baja una cuenta que incumpla estos términos o la ley. Salvo en casos graves (fraude, productos prohibidos, riesgo para personas), primero te avisará el motivo y te dará la oportunidad de corregirlo.",
            "Puedes darte de baja cuando quieras desde tu panel o escribiendo por el correo contacto@hetnacnc.com, WhatsApp +52 221 707 6014 o el teléfono +52 221 707 6014. Debes terminar los pedidos que ya estén pagados.",
            "Al terminar la relación, HETNA te pagará los saldos pendientes una vez concluidos los plazos de devolución y los reclamos abiertos."
          ]
        }
      ]
    },
    {
      "id": "a15",
      "titulo": "15. Responsabilidad",
      "bloques": [
        {
          "lista": [
            "Respondes por tus productos, servicios, publicaciones y por el cumplimiento de tus obligaciones legales y fiscales.",
            "Te comprometes a sacar en paz y a salvo a HETNA, y a reembolsarle los gastos razonables, frente a reclamaciones de clientes, autoridades o terceros causadas por tus productos, tus publicaciones o tu incumplimiento de estos términos.",
            "HETNA hace lo razonable para que la plataforma funcione, pero no responde por interrupciones, fallas de terceros (bancos, procesadores de pago, paqueterías) ni por ventas que no se concreten. Nada de esto limita los derechos que la ley da a los consumidores."
          ]
        }
      ]
    },
    {
      "id": "a16",
      "titulo": "16. Relación entre las partes",
      "bloques": [
        "HETNA y el Vendedor son independientes. Estos términos no crean una sociedad, relación laboral, de agencia ni de franquicia."
      ]
    },
    {
      "id": "a17",
      "titulo": "17. Cambios a estos términos",
      "bloques": [
        "HETNA puede actualizar estos términos. Te avisará por correo o en tu panel con al menos 15 días de anticipación. Si sigues vendiendo después de esa fecha, aceptas los nuevos términos; si no estás de acuerdo, puedes darte de baja."
      ]
    },
    {
      "id": "a18",
      "titulo": "18. Ley aplicable y tribunales",
      "bloques": [
        "Estos términos se rigen por las leyes federales de los Estados Unidos Mexicanos. Para cualquier controversia, las partes se someten a los tribunales competentes de Apizaco, Tlaxcala, y renuncian a cualquier otro fuero que pudiera corresponderles por su domicilio presente o futuro."
      ]
    },
    {
      "id": "a19",
      "titulo": "19. Contacto",
      "bloques": [
        "Para dudas sobre estos términos escríbenos por el correo contacto@hetnacnc.com, WhatsApp +52 221 707 6014 o el teléfono +52 221 707 6014."
      ]
    }
  ]
}
