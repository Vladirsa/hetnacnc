// Contrato para talleres y vendedores (los "Términos para vendedores").
//
// FUENTE ÚNICA: de aquí salen la página pública /terminos-vendedores, el PDF que
// descarga el taller y la huella (SHA-256) que se guarda al aceptar.
//
// Al cambiar el texto: sube VERSION_TALLER, pon EXIGIBLE_TALLER al menos 15 días
// después de publicarlo (cláusula 21) y agrega la versión anterior a
// anteriores-taller.ts. El texto de cada versión aceptada queda
// guardado en la base, así quien firmó una anterior sigue descargando la suya.
//
// [texto](/ruta) es una liga y **texto** va en negritas. El español es el que
// obliga; el inglés es una traducción de cortesía.
//
// Artículos cotejados el 24 dic 2026 contra los textos vigentes de
// www.diputados.gob.mx/LeyesBiblio (ver docs/legal/informe-contratos-2026-12.md).
import { PLAZOS as P, PRESTADOR as H, type TextoContrato } from "./datos"

export const VERSION_TALLER = "3.0"
export const PUBLICADO_TALLER = "2026-12-24"
/** Desde este día se le pide la versión nueva a quien aceptó la anterior (hora del centro de México). */
export const EXIGIBLE_TALLER = "2027-01-18"

const CONTACTO = `${H.correo}, WhatsApp ${H.whatsapp} o el teléfono ${H.telefono}`
const CONTACT = `${H.correo}, WhatsApp ${H.whatsapp} or phone ${H.telefono}`

export const tallerEs: TextoContrato = {
  titulo: "Contrato de licencia de uso de la plataforma, intermediación y servicios tecnológicos para talleres y vendedores",
  resumen: "Las reglas para vender productos y servicios y para usar las herramientas de HETNA CNC. También se le llama «Términos para vendedores».",
  clausulas: [
    {
      id: "declaraciones",
      titulo: "Declaraciones",
      bloques: [
        `**I. HETNA declara:** que ${H.marca} (${H.sitio}) es una plataforma operada por ${H.nombre}, persona física con RFC ${H.rfc} y domicilio en ${H.domicilio} (en adelante, «HETNA»); que pone la tecnología para que talleres y clientes se encuentren, coticen, contraten y paguen, y que cobra por ese servicio; y que no es parte de la compraventa ni de la fabricación que el Taller acuerda con cada cliente. Cuando la ficha de un producto diga que lo vende HETNA, en esa venta HETNA es el vendedor y responde como tal.`,
        "**II. Tú declaras** (la persona o empresa titular de la cuenta, en adelante «tú» o «el Taller»):",
        {
          lista: [
            "Que eres mayor de edad y puedes contratar o, si la cuenta es de una empresa, que existe legalmente y que quien acepta tiene facultades para obligarla.",
            "Que usas la plataforma para tu actividad empresarial o profesional, con tus propias máquinas, herramientas, personal y clientes.",
            "Que conoces las leyes, normas, permisos e impuestos de tu giro y que tienes, o puedes tener, tus propios asesores.",
            "Que tus datos son verdaderos y que los mantendrás al día.",
            "**Que leíste y revisaste el texto completo de este contrato, por ti o con tu asesor, antes de aceptarlo, y que pudiste descargarlo y preguntar tus dudas.**",
          ],
        },
        "**III. Ambos declaran** que aceptan contratar por medios electrónicos y que no hay error, engaño, mala fe ni violencia que afecte su voluntad.",
      ],
    },
    {
      id: "marco-legal",
      titulo: "Marco legal aplicable",
      bloques: [
        "Este contrato se apoya, de lo general a lo particular, en:",
        {
          lista: [
            "Constitución Política de los Estados Unidos Mexicanos: libertad de trabajo y comercio (art. 5o.), protección de datos personales (art. 16) y acceso a la justicia (art. 17).",
            "Código de Comercio: actos de comercio (art. 75), libertad para obligarse (art. 78), contratos por medios electrónicos (art. 80), mensajes de datos y firma electrónica (arts. 89 a 97), comisión mercantil (arts. 273 a 308), conservación de documentos (art. 49), sometimiento a tribunales (arts. 1092 y 1093) y aplicación supletoria del derecho común (art. 2o.).",
            "Código Civil Federal: existencia y perfección del contrato (arts. 1794 y 1796), consentimiento por medios electrónicos (art. 1803), solidaridad (arts. 1987 y 1988), incumplimiento (art. 1949), responsabilidad civil y su regulación por convenio (arts. 2106, 2107 y 2117) y caso fortuito (art. 2111).",
            "Ley Federal del Derecho de Autor: programas de cómputo (arts. 101 a 114) y avisos de contenido en línea (arts. 114 Septies y 114 Octies). Ley Federal de Protección a la Propiedad Industrial.",
            "Ley Federal de Protección de Datos Personales en Posesión de los Particulares (2025).",
            "Ley Federal de Protección al Consumidor, en lo que tú, como proveedor, le debes a tus clientes (arts. 7, 32, 76 Bis, 79, 82 y 92).",
            "Código Fiscal de la Federación: comprobantes fiscales (arts. 29 y 29-A) e información de plataformas digitales (art. 30-B). Ley del Impuesto sobre la Renta (arts. 113-A a 113-C) y Ley del Impuesto al Valor Agregado (arts. 1o.-A Bis, 18-B y 18-J).",
            "Ley Federal del Trabajo: qué es una relación de trabajo (art. 20) y el trabajo en plataformas digitales (arts. 291-A a 291-C).",
            "La legislación local del estado de Tlaxcala, en lo que corresponda.",
          ],
        },
        "Si una de estas leyes se reforma, aplica la vigente. Los artículos son indicativos y no limitan los derechos de HETNA ni los tuyos.",
      ],
    },
    {
      id: "c1",
      titulo: "1. Objeto y naturaleza",
      bloques: [
        "HETNA te da una licencia de uso temporal, no exclusiva, revocable en los casos de este contrato e intransferible para usar la plataforma: tu panel, tu perfil y tus publicaciones, la recepción de solicitudes de fabricación, las herramientas de diseño y CAM y, si la contratas, la app Cotizador.",
        "Además, HETNA te presta un servicio de intermediación: muestra lo que ofreces, te acerca clientes, gestiona cobros en los casos de la cláusula 4 y atiende reclamos. HETNA cobra sólo por esos servicios, con la lista de precios del Anexo A.",
        "Este contrato se suma a los [Términos y condiciones](/terminos-y-condiciones) de los clientes, a la [Política de devoluciones](/devoluciones), a [Reclamaciones y mediación](/reclamaciones) y al [Aviso de privacidad](/aviso-de-privacidad). Si algo se contradice, entre HETNA y tú manda este contrato, y frente a un cliente consumidor manda lo que más lo proteja.",
      ],
    },
    {
      id: "c2",
      titulo: "2. Lo que HETNA hace y lo que no hace",
      bloques: [
        "**HETNA sí:** opera la plataforma, recibe por tu cuenta los pagos que se hacen a HETNA, los guarda registrados hasta que se liberan, pide evidencia y decide qué pasa con el dinero que tiene retenido cuando hay un reclamo, y puede retirar publicaciones o suspender cuentas.",
        "**HETNA no:**",
        {
          lista: [
            "Fabrica, inspecciona, almacena ni entrega lo que tú vendes, ni supervisa cómo trabajas.",
            "Fija tus precios ni tus tiempos, ni negocia a tu nombre. Los aceptas tú.",
            "Te garantiza un número de ventas, solicitudes, visitas o posiciones en el sitio, ni la solvencia o la conducta de los clientes.",
            "Vende ni renta los datos de tus clientes ni la información de tu negocio. Para sí misma sólo usa estadística agregada que no te identifica, además de lo que explica el Aviso de privacidad.",
            "Sustituye a tu contador, abogado, ingeniero o responsable de seguridad.",
          ],
        },
        "Las insignias (por ejemplo, «Taller verificado») confirman que revisamos ciertos documentos en una fecha. No son un aval ni una garantía de cada trabajo. La verificación es voluntaria, y HETNA puede negar o retirar una insignia si los documentos no coinciden, son falsos o dejas de cumplir este contrato.",
      ],
    },
    {
      id: "c3",
      titulo: "3. Vigencia, suscripciones y renovación",
      bloques: [
        "El contrato empieza cuando lo aceptas y dura mientras tengas cuenta. Puedes terminarlo cuando quieras (cláusula 21).",
        "**Suscripciones** (planes de la app Cotizador y otros planes de pago):",
        {
          lista: [
            "Son opcionales. Antes de contratar ves el precio, qué incluye y si se cobra cada mes o cada año.",
            "**Se renuevan y se cobran solas al terminar cada periodo**, por el medio de pago que registraste, hasta que las canceles.",
            "Puedes cancelar cuando quieras desde la app o escribiendo a HETNA, sin penalización. Conservas el plan hasta el final del periodo que ya pagaste y después tu cuenta pasa al plan Gratis.",
            "No hay reembolso proporcional por cancelar a medio periodo, salvo cobros duplicados o indebidos, falla de HETNA que te haya impedido usar el servicio, o cuando la ley lo ordene.",
            "Si contratas otro plan, el nuevo sustituye al anterior desde que se activa. Al cambiar a medio periodo no se hace ajuste proporcional.",
            `Un cambio de precio se te avisa con al menos ${P.aviso} días naturales y sólo aplica a renovaciones posteriores.`,
          ],
        },
      ],
    },
    {
      id: "c4",
      titulo: "4. Ventas, comisiones, pagos y facturación",
      bloques: [
        "**Encargo de cobro.** Al aceptar este contrato nombras a HETNA tu comisionista mercantil para recibir, en tu nombre y por tu cuenta, los pagos que los clientes hagan a HETNA por tus ventas, para aplicar comisiones, cargos, retenciones y reembolsos conforme a este contrato, y para entregarte el saldo. Lo que el cliente paga a HETNA cuenta como pagado a ti. HETNA te rinde cuentas en tu panel, en Mi saldo.",
        "**Medios de pago.** Sólo electrónicos: Mercado Pago, Stripe, PayPal u otros que indique la plataforma, incluidos los pagos en efectivo o transferencia que esos procesadores reciban. Si alguien paga a meses, los cargos de financiamiento los fija la plataforma de pago o el banco y los cubre quien eligió esa forma de pago.",
        "**Ventas de la tienda y de la Academia**",
        {
          lista: [
            "Publicar es gratis. Cuando vendes, HETNA te paga el importe menos la comisión vigente, el cargo del procesador de pago, las retenciones de impuestos que ordene la ley y los costos de envío que te correspondan. Todo está en el Anexo A y en tu panel.",
            "El cargo del procesador (Stripe o Mercado Pago: un porcentaje más una cuota fija por cobro, con IVA) corre por tu cuenta en las ventas hechas desde el 19 de diciembre de 2026. Se calcula con la tarifa publicada del procesador y lo ves en la columna «Cargo de pago».",
            `Tu pago se libera así: los archivos digitales, cursos y libros, al confirmarse el pago; los productos físicos, cuando el cliente toca «Todo bien, liberar pago» o, si no hace nada, ${P.liberacionTienda} días después de la entrega que marca el rastreo. HETNA te transfiere cuando el dinero ya está en su cuenta.`,
            `El cliente puede reportar un problema hasta ${P.devolucion} días naturales después de la entrega. Mientras se resuelve, el pago queda congelado. Si el reclamo, la devolución o el contracargo procede cuando ya se te pagó, el importe (y la guía de regreso, si la culpa fue tuya) se descuenta de tus siguientes ventas o lo devuelves a HETNA.`,
            "Está prohibido cerrar estas ventas fuera de la plataforma o pedir al cliente que pague por otro medio.",
            "Artículos en el blog: si eres instructor, cada artículo propio que HETNA aprueba baja la comisión de tus cursos como indica el Anexo A. Los artículos copiados, publicitarios o sin aporte pueden rechazarse o retirarse y dejan de contar.",
          ],
        },
        "**Solicitudes de fabricación**",
        {
          lista: [
            "Desde el 13 de diciembre de 2026 HETNA cobra una comisión sobre lo que el cliente paga dentro de la plataforma: 1 % tus primeros 3 meses (6 si eres taller fundador) y después 5 %, más la comisión del procesador de pago.",
            "Si cobras directo en tu cuenta conectada, el dinero te llega a ti y tú respondes de los reembolsos. Si cobra HETNA, el dinero se te libera cuando el cliente confirma que recibió o " + P.cierreFabricacion + " días después de que marcas el pedido como entregado, si no hay un problema abierto.",
            "Antes de que el cliente te elija, la comunicación va por HETNA y no puedes pedir ni dar datos de contacto. Si te elige y comparte su contacto, pueden acordar el pago dentro o fuera de la plataforma. Lo acordado por fuera es directamente entre tú y el cliente.",
            `Si el cliente cancela antes de que reportes avance de fabricación, se le devuelve el 100 %. Si pasan ${P.retrasoFabricacion} días de la fecha que prometiste sin entregar, puede cancelar con reembolso.`,
            `Si el cliente reporta un problema, HETNA retiene lo que haya cobrado, te pide tu versión y tu evidencia, y busca decidir en ${P.decisionDisputa} días hábiles (es un objetivo: un caso complejo puede tardar más y se te avisa).`,
          ],
        },
        "**Reglas comunes.** HETNA puede retener un pago relacionado con una devolución, un contracargo, un reclamo o indicios razonables de fraude, sólo por el monto que esté en disputa y mientras se resuelve. Lo que debas a HETNA (reembolsos, sobrepesos, cargos) puede compensarse con tu saldo; si no alcanza, lo pagas en los 10 días naturales siguientes al requerimiento. Por el retraso se cobra el interés legal mercantil.",
        `**Facturación.** HETNA emite comprobante fiscal (CFDI) por todo lo que te cobra: comisiones, suscripciones y demás servicios. Captura tus datos fiscales para recibirlo a tu nombre; si no los das, el cobro se incluye en una factura global. Si te falta una factura, pídela a ${CONTACTO}. No se hacen cobros «sin factura».`,
        `Los cambios de comisión, cargo o plan se avisan con al menos ${P.aviso} días naturales y no afectan pedidos ya pagados.`,
      ],
    },
    {
      id: "c5",
      titulo: "5. Tus obligaciones legales y fiscales",
      bloques: [
        {
          lista: [
            "Las leyes de tu giro las cumples tú: permisos y uso de suelo, seguridad y salud en el trabajo, protección civil, residuos, normas oficiales mexicanas (NOM), etiquetado, garantías e información al consumidor.",
            "Emites el CFDI de tus ventas al cliente que lo pida y cumples tus obligaciones ante el SAT. HETNA no factura tus ventas por ti.",
            "Cuando la ley obligue a HETNA, como plataforma de intermediación, a retener ISR e IVA de los pagos que recibe por tu cuenta, HETNA los retendrá, los enterará y te dará el comprobante. Sin tu RFC la ley puede obligar a retener más.",
            "Las autoridades fiscales pueden pedir a las plataformas información de las operaciones de sus usuarios, y HETNA la entregará cuando la ley lo ordene.",
          ],
        },
      ],
    },
    {
      id: "c6",
      titulo: "6. Tu cuenta, tus publicaciones y lo que está prohibido",
      bloques: [
        "**Tu cuenta**",
        {
          lista: [
            "Eres responsable de tu contraseña y de lo que hagan las personas que invites a tu cuenta.",
            "Para publicar y para mandar tu primera propuesta basta con aceptar este contrato. Para seguir cotizando y para cobrar tus ventas debes verificar una tarjeta a tu nombre o de tu negocio. La verificación es sin costo con Stripe; si no estuviera disponible, se hace con un cargo de $10 MXN que se devuelve. HETNA no ve ni guarda el número de la tarjeta.",
          ],
        },
        "**Tus publicaciones y propuestas**",
        {
          lista: [
            "Se publican sin revisión previa de HETNA. Tú respondes de que sean verdaderas, completas y legales: material, medidas, estado, existencias, tiempo de entrega, garantía y lo que incluye, con fotos del producto real.",
            "Los precios van en pesos mexicanos con impuestos incluidos y son los que paga el cliente. No puedes cobrarle cargos adicionales por fuera.",
            "Tu propuesta aceptada te obliga: precio, plazo, material, tolerancias y garantía.",
          ],
        },
        "**No puedes** publicar, vender, fabricar ni ofrecer por medio de HETNA:",
        {
          lista: [
            "Armas, sus partes o accesorios, explosivos, ni archivos o servicios para fabricarlos.",
            "Productos ilegales, robados, falsificados o que infrinjan marcas, patentes, diseños o derechos de autor, incluidos archivos DXF, SVG, STL o G-code de otras personas sin permiso.",
            "Productos que deban cumplir una NOM o tener un permiso y no lo cumplan.",
            "Bases de datos o datos personales de terceros.",
            "Placas, sellos, credenciales, billetes o documentos oficiales sin autorización, y cualquier cosa que prohíba la ley o ponga en riesgo la salud o la seguridad.",
          ],
        },
        "**Tampoco puedes** manipular reseñas o calificaciones, mandar spam o programas dañinos, intentar entrar a cuentas o datos ajenos, extraer datos de la plataforma en forma masiva, copiar o descompilar el software, revender el acceso, ni usar los datos de los clientes para tratos fuera de lo que permite este contrato.",
      ],
    },
    {
      id: "c7",
      titulo: "7. Entregas, devoluciones, garantías y seguridad de lo que vendes",
      bloques: [
        "La venta o la fabricación es un contrato entre tú y el cliente. Frente a él, tú eres el proveedor.",
        {
          lista: [
            "Preparas y entregas en el tiempo ofrecido, bien empacado. Si no puedes cumplir, avisas de inmediato y el cliente puede cancelar con reembolso.",
            "Con Envíos HETNA, la guía se cotiza con el peso y las medidas que declaras. Antes de entregar la caja subes 4 fotos con la guía visible (alto, largo, ancho y báscula). Si la paquetería cobra sobrepeso, ese cobro es tuyo; sin las fotos no se puede disputar. Con un sobrepeso por pagar, o si pasan 24 horas sin subir las fotos, no podrás generar otra guía.",
            "Si entregas por tu cuenta, registras el número de rastreo o la evidencia de la entrega.",
            "Respetas la [Política de devoluciones](/devoluciones), la garantía que ofreces y los derechos del consumidor, que no se pueden renunciar.",
            `Respondes los reclamos en tu panel en un máximo de ${P.respuestaReclamo} días hábiles, con tu versión y tu evidencia. Si no respondes, el reclamo se resuelve a favor del cliente.`,
            "La guía de regreso la pagas tú si el producto llegó dañado, incompleto, distinto, con defecto o no llegó; la paga el cliente si se arrepintió.",
            "Si ves un error evidente en los archivos o las medidas del cliente, o que la pieza puede ser peligrosa para el uso que te dijo, se lo avisas por escrito en la plataforma antes de fabricar.",
            "Respondes de los daños que causen los defectos de tus productos y trabajos. Se recomienda contar con un seguro de responsabilidad civil.",
          ],
        },
        "La decisión de HETNA en un reclamo define qué pasa con el dinero que HETNA tiene retenido y con tu cuenta. No es un juicio ni un arbitraje: tú y el cliente conservan su derecho de acudir a la PROFECO o a los tribunales.",
      ],
    },
    {
      id: "c8",
      titulo: "8. Confidencialidad de los planos y archivos del cliente",
      bloques: [
        "Los planos, modelos, fotos, medidas y demás información que recibes en una solicitud son confidenciales, aunque no te lo digan ni firmes un acuerdo aparte. Te obligas a:",
        {
          lista: [
            "Usarlos sólo para cotizar y fabricar ese trabajo.",
            "No publicarlos, venderlos, registrarlos a tu nombre ni fabricar con ellos para ti o para otras personas.",
            "Compartirlos sólo con tu personal o con quien subcontrates, si es indispensable y si se obligan igual; respondes por ellos.",
            "Borrarlos cuando termine el trabajo o cuando no te elijan, salvo lo que la ley te obligue a guardar.",
          ],
        },
        "Esta obligación sigue vigente después de terminar el contrato, mientras la información no se haga pública por causa legítima. Las descargas quedan registradas con nombre, fecha y dirección IP, y el cliente puede verlas. Si además aceptas un acuerdo de confidencialidad en la solicitud, se suma a esta cláusula.",
      ],
    },
    {
      id: "c9",
      titulo: "9. Datos personales",
      bloques: [
        {
          lista: [
            "**Clientes que te llegan por HETNA:** recibes sólo lo necesario para atender el pedido y eres responsable independiente de esos datos. Los usas sólo para fabricar, entregar, facturar y dar garantía; no los vendes, no los compartes y no mandas publicidad sin consentimiento.",
            "**Clientes que tú capturas en la app Cotizador o en tu nube:** tú eres el Responsable y HETNA es la persona encargada, que trata esos datos sólo para darte el servicio y siguiendo tus instrucciones. A ti te toca dar tu propio aviso de privacidad, tener el consentimiento cuando haga falta y atender las solicitudes de acceso, rectificación, cancelación y oposición. HETNA te ayuda a cumplirlas.",
            "Autorizas a HETNA a usar proveedores de nube, correo, pagos y mensajería para operar. Están en el [Aviso de privacidad](/aviso-de-privacidad) y sólo reciben lo necesario.",
            "HETNA aplica medidas de seguridad: conexión cifrada, contraseñas cifradas, archivos privados, control de accesos y respaldos cifrados. Ninguna medida elimina todo riesgo.",
            "Si alguno sufre una vulneración que afecte datos del otro o de los clientes, le avisa sin demora con lo que sepa, para poder informar a los afectados.",
            "No subas datos sensibles (salud, religión, biométricos) que el servicio no te pida.",
          ],
        },
        "Tus propios datos, incluidos los bancarios, los de verificación y los de esta aceptación, se tratan como explica el Aviso de privacidad.",
      ],
    },
    {
      id: "c10",
      titulo: "10. Alojamiento, respaldos y eliminación",
      bloques: [
        {
          lista: [
            "La información se guarda en servidores y servicios de nube contratados por HETNA, sólo para operar la plataforma.",
            "HETNA hace respaldos periódicos y cifrados para recuperar la plataforma completa ante una falla. No son un servicio para restaurar lo que tú borres o cambies.",
            "**Te toca guardar tu propia copia al menos una vez al mes.** La app Cotizador permite exportar la información de tu taller (sin llaves ni contraseñas).",
            `Al terminar el contrato tienes ${P.exportar} días naturales para descargar tu información. Después HETNA puede borrarla. Las copias que queden en los respaldos se borran cuando los respaldos se renuevan.`,
            `Los archivos de las solicitudes de fabricación se borran hasta ${P.conservacionArchivos} días después de que la solicitud se cierra o se cancela.`,
            `Se conservan, aunque borres la cuenta: lo que exijan las leyes fiscales y mercantiles, los registros de operaciones y reclamos, y la evidencia de aceptación de este contrato, por un mínimo de ${P.conservacionFirma} años (Código de Comercio, art. 49).`,
          ],
        },
      ],
    },
    {
      id: "c11",
      titulo: "11. Sin relación laboral ni sociedad",
      bloques: [
        "HETNA y el Taller son negocios independientes. Tú decides si cotizas, a qué precio, con qué personal, en qué horario y con qué método; HETNA no te da órdenes ni te paga un salario. Este contrato no crea relación de trabajo, sociedad, franquicia ni agencia; el único encargo es el de cobro de la cláusula 4.",
        "Eres el único patrón de tu personal y respondes de sus salarios, seguridad social, riesgos de trabajo y reclamaciones. Si una persona de tu equipo demanda a HETNA por su trabajo contigo, aplica la cláusula 12.",
      ],
    },
    {
      id: "c12",
      titulo: "12. Indemnización: sacar en paz y a salvo a HETNA",
      bloques: [
        "Te obligas a defender y sacar en paz y a salvo a HETNA, a quien la opera y a su equipo, y a reembolsarles lo que paguen (condenas, convenios razonables, multas, gastos y honorarios razonables de abogados), frente a reclamaciones de clientes, autoridades, trabajadores o terceros que nazcan de:",
        {
          lista: [
            "Tus productos, trabajos, publicaciones, propuestas o entregas, incluidos daños a personas o bienes por defectos.",
            "La infracción de marcas, patentes, diseños, derechos de autor o confidencialidad por lo que publicas o fabricas.",
            "Tus obligaciones laborales, fiscales, sanitarias, de seguridad o de datos personales.",
            "Tu incumplimiento de este contrato o de la ley.",
          ],
        },
        "HETNA te avisará del reclamo sin demora, te dejará participar en la defensa y no aceptará un convenio a tu cargo sin escucharte. No respondes por la parte del daño que haya causado HETNA.",
      ],
    },
    {
      id: "c13",
      titulo: "13. Obligado solidario",
      bloques: [
        "**Si la cuenta es de una empresa, la persona que acepta este contrato lo hace en nombre de la empresa y también por sí misma, como obligada solidaria:** responde en lo personal, junto con la empresa, de los reembolsos y saldos que se le deban a HETNA y de la indemnización de la cláusula 12.",
        "Quien acepte sin tener facultades para obligar a la empresa responde de los daños que cause.",
      ],
    },
    {
      id: "c14",
      titulo: "14. Suspensión",
      bloques: [
        "HETNA puede suspender de inmediato una publicación, un pago o la cuenta si hay indicios razonables de fraude o de un ilícito, productos prohibidos, riesgo para personas, orden de autoridad, reclamo de propiedad intelectual o riesgo para la seguridad de la plataforma. Te dirá el motivo, salvo que una autoridad lo prohíba, y podrás responder con evidencia.",
        `En otros incumplimientos primero te avisa y te da un plazo razonable para corregir.`,
        "Durante la suspensión debes terminar o reembolsar los pedidos pagados. Si la suspensión fue por causa tuya, no se devuelve la suscripción del periodo en curso. Tu saldo de ventas legítimas sigue siendo tuyo: se te paga después de descontar lo que corresponda.",
      ],
    },
    {
      id: "c15",
      titulo: "15. Autoridades y valor de los registros",
      bloques: [
        "HETNA coopera con las autoridades y entrega la información que le pidan conforme a la ley. Cuando la ley lo permita, te avisará.",
        "Ambos aceptan que los registros electrónicos de la plataforma (accesos, publicaciones, propuestas, mensajes, avances, descargas, pagos, entregas, reclamos y aceptaciones, con su fecha y dirección IP) son prueba de lo que pasó, salvo prueba en contrario, conforme a los artículos 89 a 97 del Código de Comercio.",
      ],
    },
    {
      id: "c16",
      titulo: "16. Límite de responsabilidad",
      bloques: [
        {
          lista: [
            "HETNA responde de que sus servicios se presten conforme a este contrato. No responde de lo que hagan o dejen de hacer los clientes, otros talleres, bancos, procesadores de pago, paqueterías, el SAT u otros terceros.",
            "HETNA no te debe ganancias esperadas, clientes perdidos, paro de producción ni daños indirectos.",
            "**La responsabilidad total de HETNA contigo, por cualquier causa, no pasa de lo que le pagaste por comisiones y suscripciones en los 3 meses anteriores al hecho.**",
            "Este límite no aplica a tu saldo de ventas (ese dinero es tuyo), ni cuando haya dolo, mala fe o negligencia grave de HETNA, ni en lo que la ley no permita limitar.",
          ],
        },
        "Nada de esta cláusula reduce los derechos de los consumidores.",
      ],
    },
    {
      id: "c17",
      titulo: "17. Disponibilidad y uso de las herramientas",
      bloques: [
        "HETNA trabaja para que la plataforma funcione bien, pero no garantiza operación continua ni sin errores: puede haber mantenimiento, actualizaciones o fallas de terceros. Puede cambiar o retirar funciones; si retira una función esencial de un plan pagado, puedes cancelar y se te devuelve lo no usado del periodo.",
        "**Las calculadoras, plantillas, estimados, diseños generados, programas G-code, simulaciones y respuestas de inteligencia artificial son una ayuda, no una instrucción.** Antes de cortar revisas medidas, material, herramienta, velocidades, sujeción y trayectorias, simulas o haces una prueba, y usas equipo de protección. Tú decides y supervisas la operación de tus máquinas.",
      ],
    },
    {
      id: "c18",
      titulo: "18. Propiedad y avisos de infracción",
      bloques: [
        {
          lista: [
            "Tu información, tus diseños y tus clientes son tuyos. El software, los textos, las marcas y el diseño de la plataforma son de HETNA o de quien le dio licencia.",
            "Declaras que tienes derecho a vender lo que publicas y a usar tus fotos, textos, marcas y diseños.",
            "Das a HETNA permiso gratuito y no exclusivo, mientras dure tu cuenta, para mostrar ese contenido en el sitio, en sus redes y en su publicidad con el fin de promover tus productos y la plataforma.",
            "Videos y fotos de trabajos que subas en «Promociona tu taller» con la casilla de autorización: HETNA puede publicarlos con el nombre de tu taller. Puedes retirarlos cuando quieras. Declaras que son tuyos, sin música, marcas ni imágenes de terceros sin permiso, y que tu cliente autorizó mostrar la pieza o que en ellos no se reconoce su diseño.",
          ],
        },
        `**Aviso de infracción.** Quien crea que un contenido infringe sus derechos escribe a ${H.correo} con: su nombre o el de su representante y un medio de contacto; qué contenido es; el derecho que tiene; y la liga exacta. HETNA retirará o bloqueará el contenido con prontitud y le avisará a quien lo publicó.`,
        "**Contra-aviso.** Si crees que fue un error, responde demostrando que eres titular, que tienes autorización o que la ley permite ese uso. HETNA se lo hará saber a quien presentó el aviso y restablecerá el contenido, salvo que esa persona inicie un procedimiento en los 15 días hábiles siguientes.",
        "**Reincidencia.** HETNA cancela las cuentas de quienes infrinjan de forma repetida derechos de propiedad intelectual, después de avisarles.",
      ],
    },
    {
      id: "c19",
      titulo: "19. Neutralidad y confidencialidad de HETNA",
      bloques: [
        "Sabes y aceptas que HETNA atiende a otros talleres que compiten contigo, vende productos propios y opera un taller propio. HETNA mantiene separada la información de cada taller y no entrega a otros talleres tus precios internos, tus clientes ni tus archivos.",
        "HETNA guarda reserva de la información no pública de tu negocio y sólo la usa para prestarte el servicio, atender reclamos y cumplir la ley. No es confidencial lo que tú publicas ni lo que ya era público.",
      ],
    },
    {
      id: "c20",
      titulo: "20. Caso fortuito y fuerza mayor",
      bloques: [
        "Nadie responde por incumplir a causa de hechos fuera de su control que no pudo prever o evitar: desastres naturales, actos de autoridad, fallas generales de energía, internet o nube, ataques informáticos pese a tener medidas razonables, huelgas de terceros o emergencias sanitarias. Quien lo sufra avisa pronto y cumple en cuanto pueda. Esto no te libera de devolver el dinero de lo que no entregues.",
      ],
    },
    {
      id: "c21",
      titulo: "21. Cambios, terminación y lo que sigue vigente",
      bloques: [
        {
          lista: [
            `**Cambios.** HETNA puede proponer una versión nueva y te avisa por correo o en tu panel con al menos ${P.aviso} días naturales. Desde la fecha en que entra en vigor, la plataforma te pide aceptarla para seguir publicando y cotizando. Si no estás de acuerdo, puedes darte de baja. Los pedidos y propuestas anteriores siguen con la versión que tenías.`,
            "**Baja.** Puedes darte de baja cuando quieras desde tu panel o escribiendo a HETNA. Terminas o reembolsas los pedidos ya pagados.",
            `**Terminación por HETNA.** Con aviso de ${P.aviso} días naturales sin causa, o de inmediato en los casos graves de la cláusula 14.`,
            "**Saldos.** HETNA te paga lo pendiente una vez que vencen los plazos de devolución y se cierran los reclamos abiertos.",
            "**Siguen vigentes** después de terminar: 4 (saldos y reembolsos), 5, 7 (garantías), 8, 9, 10, 11, 12, 13, 15, 16, 18, 19, 22, 23, 24 y 25.",
          ],
        },
      ],
    },
    {
      id: "c22",
      titulo: "22. Aceptación y firma electrónica",
      bloques: [
        "Aceptas este contrato al marcar «He leído y acepto» en el registro, en la entrada de tu panel, en «Activa tu cuenta» o en la app Cotizador. Esa acción es tu firma electrónica y vale igual que tu firma en papel.",
        "HETNA guarda como evidencia: folio, versión, huella digital del texto (SHA-256), nombre y correo de la cuenta que acepta, taller, fecha y hora, dirección IP y navegador. Te manda por correo tu constancia en PDF y puedes descargarla en tu panel, en «Activa tu cuenta». Si aceptas una versión nueva, la constancia de la anterior se conserva.",
        "La huella es un código calculado con todo el texto: si alguien cambia una sola letra, el código cambia.",
      ],
    },
    {
      id: "c23",
      titulo: "23. Notificaciones",
      bloques: [
        `Los avisos se hacen por correo, por WhatsApp o en tu panel, con los datos que tengas registrados; mantenlos al día. A HETNA le escribes a ${CONTACTO}. Un aviso cuenta como recibido el siguiente día hábil después de enviarse, salvo que conste que no llegó. Las notificaciones judiciales se hacen como diga la ley.`,
      ],
    },
    {
      id: "c24",
      titulo: "24. Acuerdo completo",
      bloques: [
        "Este contrato, su Anexo A y las políticas que menciona son el acuerdo completo sobre la plataforma y sustituyen a las versiones anteriores para lo que ocurra desde que aceptas ésta. Si un tribunal anula una cláusula, las demás siguen vigentes. Si HETNA no exige algo una vez, no pierde el derecho de exigirlo después.",
        "No puedes ceder tu cuenta sin permiso de HETNA. HETNA puede ceder este contrato a la empresa que continúe la operación de la plataforma, con aviso previo y respetando tus derechos.",
        "El texto en español es el que obliga; cualquier traducción es sólo de apoyo.",
      ],
    },
    {
      id: "c25",
      titulo: "25. Ley aplicable y tribunales",
      bloques: [
        "Este contrato es mercantil y se rige por las leyes federales de los Estados Unidos Mexicanos. Antes de demandar, ambos procurarán arreglarse de buena fe durante 15 días naturales a partir del aviso del problema, salvo medidas urgentes.",
        "**Para cualquier controversia, ambos se someten expresamente a los tribunales competentes de Apizaco, Tlaxcala, domicilio de HETNA, y renuncian clara y terminantemente a cualquier otro fuero que les corresponda por su domicilio presente o futuro.**",
      ],
    },
  ],
}

export const tallerEn: TextoContrato = {
  titulo: "Platform license, intermediation and technology services agreement for shops and sellers",
  resumen: "The rules for selling products and services and for using HETNA CNC's tools. Also called the «Seller terms». Courtesy translation: the Spanish text is the binding one.",
  clausulas: [
    {
      id: "declaraciones",
      titulo: "Statements",
      bloques: [
        `**I. HETNA states:** that ${H.marca} (${H.sitio}) is a platform operated by ${H.nombre}, an individual with Mexican tax ID (RFC) ${H.rfc} and address at ${H.domicilio} (hereinafter, «HETNA»); that it provides the technology for shops and customers to meet, quote, contract and pay, and charges for that service; and that it is not a party to the sale or manufacturing the Shop agrees with each customer. When a product page says HETNA sells it, HETNA is the seller in that sale and answers as such.`,
        "**II. You state** (the person or company that owns the account, hereinafter «you» or «the Shop»):",
        {
          lista: [
            "That you are of legal age and able to contract or, if the account belongs to a company, that it legally exists and that whoever accepts has authority to bind it.",
            "That you use the platform for your business or professional activity, with your own machines, tools, staff and customers.",
            "That you know the laws, standards, permits and taxes of your trade and that you have, or can have, your own advisers.",
            "That your information is true and that you will keep it up to date.",
            "**That you read and reviewed the full text of this agreement, on your own or with your adviser, before accepting it, and that you were able to download it and ask your questions.**",
          ],
        },
        "**III. Both state** that they agree to contract by electronic means and that no error, deceit, bad faith or violence affects their will.",
      ],
    },
    {
      id: "marco-legal",
      titulo: "Applicable legal framework",
      bloques: [
        "This agreement rests, from the general to the specific, on:",
        {
          lista: [
            "Political Constitution of the United Mexican States: freedom of work and trade (art. 5), protection of personal data (art. 16) and access to justice (art. 17).",
            "Commercial Code: acts of commerce (art. 75), freedom to be bound (art. 78), contracts by electronic means (art. 80), data messages and electronic signature (arts. 89 to 97), commercial agency (arts. 273 to 308), record keeping (art. 49), submission to courts (arts. 1092 and 1093) and supplementary application of general law (art. 2).",
            "Federal Civil Code: existence and formation of the contract (arts. 1794 and 1796), consent by electronic means (art. 1803), joint liability (arts. 1987 and 1988), breach (art. 1949), civil liability and its regulation by agreement (arts. 2106, 2107 and 2117) and acts of God (art. 2111).",
            "Federal Copyright Law: computer programs (arts. 101 to 114) and notices about online content (arts. 114 Septies and 114 Octies). Federal Law for the Protection of Industrial Property.",
            "Federal Law on Protection of Personal Data Held by Private Parties (2025).",
            "Federal Consumer Protection Law, regarding what you, as a supplier, owe your customers (arts. 7, 32, 76 Bis, 79, 82 and 92).",
            "Federal Tax Code: tax invoices (arts. 29 and 29-A) and digital platform information (art. 30-B). Income Tax Law (arts. 113-A to 113-C) and Value Added Tax Law (arts. 1-A Bis, 18-B and 18-J).",
            "Federal Labor Law: what an employment relationship is (art. 20) and work on digital platforms (arts. 291-A to 291-C).",
            "The local law of the state of Tlaxcala, where applicable.",
          ],
        },
        "If any of these laws is amended, the one in force applies. The articles are indicative and do not limit HETNA's rights or yours.",
      ],
    },
    {
      id: "c1",
      titulo: "1. Purpose and nature",
      bloques: [
        "HETNA grants you a temporary, non-exclusive, non-transferable license, revocable in the cases set out here, to use the platform: your panel, your profile and listings, receiving manufacturing requests, the design and CAM tools and, if you subscribe, the Cotizador app.",
        "HETNA also provides an intermediation service: it shows what you offer, brings you customers, handles payments in the cases of clause 4 and deals with claims. HETNA charges only for those services, per the price list in Annex A.",
        "This agreement adds to the customers' [Terms and conditions](/terminos-y-condiciones), the [Returns policy](/devoluciones), [Claims and mediation](/reclamaciones) and the [Privacy notice](/aviso-de-privacidad). If anything conflicts, this agreement prevails between HETNA and you, and with a consumer the rule that protects them most prevails.",
      ],
    },
    {
      id: "c2",
      titulo: "2. What HETNA does and does not do",
      bloques: [
        "**HETNA does:** operate the platform, receive on your behalf the payments made to HETNA, keep them on record until released, ask for evidence and decide what happens to the money it is holding when there is a claim, and may remove listings or suspend accounts.",
        "**HETNA does not:**",
        {
          lista: [
            "Manufacture, inspect, store or deliver what you sell, or supervise how you work.",
            "Set your prices or lead times, or negotiate on your behalf. You accept them.",
            "Guarantee a number of sales, requests, visits or positions on the site, or the solvency or conduct of customers.",
            "Sell or rent your customers' data or your business information. For itself it only uses aggregated statistics that don't identify you, besides what the Privacy notice explains.",
            "Replace your accountant, lawyer, engineer or safety officer.",
          ],
        },
        "Badges (for example, «Verified shop») confirm that we reviewed certain documents on a date. They are not an endorsement or a guarantee of each job. Verification is voluntary, and HETNA may refuse or withdraw a badge if the documents don't match, are false or you stop complying with this agreement.",
      ],
    },
    {
      id: "c3",
      titulo: "3. Term, subscriptions and renewal",
      bloques: [
        "The agreement starts when you accept it and lasts while you have an account. You can end it whenever you want (clause 21).",
        "**Subscriptions** (Cotizador app plans and other paid plans):",
        {
          lista: [
            "They are optional. Before subscribing you see the price, what it includes and whether it is billed monthly or yearly.",
            "**They renew and are charged automatically at the end of each period**, through the payment method you registered, until you cancel them.",
            "You can cancel anytime from the app or by writing to HETNA, with no penalty. You keep the plan until the end of the period you already paid for, and then your account moves to the Free plan.",
            "There is no prorated refund for cancelling mid-period, except for duplicate or undue charges, a HETNA failure that prevented you from using the service, or when the law orders it.",
            "If you subscribe to another plan, the new one replaces the previous one from activation. Changing mid-period does not generate a prorated adjustment.",
            `Price changes are announced at least ${P.aviso} calendar days in advance and only apply to later renewals.`,
          ],
        },
      ],
    },
    {
      id: "c4",
      titulo: "4. Sales, commissions, payments and invoicing",
      bloques: [
        "**Collection mandate.** By accepting this agreement you appoint HETNA as your commercial agent to receive, in your name and on your behalf, the payments customers make to HETNA for your sales, to apply commissions, charges, withholdings and refunds under this agreement, and to hand you the balance. What the customer pays HETNA counts as paid to you. HETNA gives you an account of it in your panel, under My balance.",
        "**Payment methods.** Electronic only: Mercado Pago, Stripe, PayPal or others the platform indicates, including cash or transfer payments those processors receive. If someone pays in installments, the financing charges are set by the payment platform or the bank and are borne by whoever chose that payment method.",
        "**Store and Academy sales**",
        {
          lista: [
            "Listing is free. When you sell, HETNA pays you the amount less the current commission, the payment processor's fee, the tax withholdings the law orders and the shipping costs that are yours. Everything is in Annex A and in your panel.",
            "The processor's fee (Stripe or Mercado Pago: a percentage plus a fixed fee per charge, with VAT) is borne by you on sales made since December 19, 2026. It is calculated with the processor's published rate and you see it in the «Payment fee» column.",
            `Your payment is released as follows: digital files, courses and books, when payment is confirmed; physical products, when the customer taps «All good, release payment» or, if they do nothing, ${P.liberacionTienda} days after the delivery shown by the tracking. HETNA transfers to you once the money is in its account.`,
            `The customer can report a problem up to ${P.devolucion} calendar days after delivery. While it is resolved, the payment is frozen. If the claim, return or chargeback is upheld after you were paid, the amount (and the return label, if it was your fault) is deducted from your next sales or you return it to HETNA.`,
            "It is forbidden to close these sales outside the platform or to ask the customer to pay by other means.",
            "Blog articles: if you are an instructor, each article of your own that HETNA approves lowers the commission on your courses as shown in Annex A. Copied, promotional or worthless articles may be rejected or removed and stop counting.",
          ],
        },
        "**Manufacturing requests**",
        {
          lista: [
            "Since December 13, 2026 HETNA charges a commission on what the customer pays inside the platform: 1% for your first 3 months (6 if you are a founding shop) and 5% afterwards, plus the payment processor's fee.",
            "If you collect directly in your connected account, the money reaches you and you answer for refunds. If HETNA collects, the money is released to you when the customer confirms receipt or " + P.cierreFabricacion + " days after you mark the order as delivered, if there is no open problem.",
            "Before the customer chooses you, communication goes through HETNA and you may not ask for or give contact details. If they choose you and share their contact, you may agree on payment inside or outside the platform. What is agreed outside is directly between you and the customer.",
            `If the customer cancels before you report manufacturing progress, they get 100% back. If ${P.retrasoFabricacion} days pass from the date you promised without delivery, they can cancel with a refund.`,
            `If the customer reports a problem, HETNA holds what it has collected, asks for your version and evidence, and aims to decide in ${P.decisionDisputa} business days (this is a target: a complex case may take longer and you will be told).`,
          ],
        },
        "**Common rules.** HETNA may hold a payment related to a return, a chargeback, a claim or reasonable signs of fraud, only for the disputed amount and while it is resolved. What you owe HETNA (refunds, overweight charges, fees) may be offset against your balance; if it is not enough, you pay it within 10 calendar days of being asked. Late payment accrues the legal commercial interest rate.",
        `**Invoicing.** HETNA issues a tax invoice (CFDI) for everything it charges you: commissions, subscriptions and other services. Enter your tax details to receive it in your name; if you don't provide them, the charge is included in a global invoice. If an invoice is missing, request it at ${CONTACT}. There are no «uninvoiced» charges.`,
        `Changes in commission, fees or plans are announced at least ${P.aviso} calendar days in advance and do not affect orders already paid.`,
      ],
    },
    {
      id: "c5",
      titulo: "5. Your legal and tax obligations",
      bloques: [
        {
          lista: [
            "You comply with the laws of your trade: permits and land use, occupational safety and health, civil protection, waste, official Mexican standards (NOM), labeling, warranties and consumer information.",
            "You issue the CFDI for your sales to any customer who asks and meet your obligations with the Mexican tax authority (SAT). HETNA does not invoice your sales for you.",
            "When the law requires HETNA, as an intermediation platform, to withhold income tax and VAT from the payments it receives on your behalf, HETNA will withhold them, remit them and give you the receipt. Without your RFC the law may require higher withholding.",
            "Tax authorities may ask platforms for information on their users' transactions, and HETNA will hand it over when the law orders it.",
          ],
        },
      ],
    },
    {
      id: "c6",
      titulo: "6. Your account, your listings and what is forbidden",
      bloques: [
        "**Your account**",
        {
          lista: [
            "You are responsible for your password and for what the people you invite to your account do.",
            "To publish and to send your first proposal you only need to accept this agreement. To keep quoting and to get paid for your sales you must verify a card in your name or your business's. Verification is free with Stripe; if it were unavailable, it is done with a $10 MXN charge that is refunded. HETNA does not see or store the card number.",
          ],
        },
        "**Your listings and proposals**",
        {
          lista: [
            "They are published without prior review by HETNA. You answer for them being true, complete and legal: material, dimensions, condition, stock, lead time, warranty and what is included, with photos of the real product.",
            "Prices are in Mexican pesos with taxes included and are what the customer pays. You may not charge extra outside.",
            "Your accepted proposal binds you: price, deadline, material, tolerances and warranty.",
          ],
        },
        "**You may not** publish, sell, manufacture or offer through HETNA:",
        {
          lista: [
            "Weapons, their parts or accessories, explosives, or files or services to make them.",
            "Illegal, stolen or counterfeit products, or products that infringe trademarks, patents, designs or copyright, including other people's DXF, SVG, STL or G-code files without permission.",
            "Products that must meet a NOM or hold a permit and don't.",
            "Databases or third parties' personal data.",
            "License plates, seals, IDs, banknotes or official documents without authorization, and anything forbidden by law or that endangers health or safety.",
          ],
        },
        "**Nor may you** manipulate reviews or ratings, send spam or malware, try to access other people's accounts or data, extract platform data in bulk, copy or decompile the software, resell access, or use customers' data for dealings beyond what this agreement allows.",
      ],
    },
    {
      id: "c7",
      titulo: "7. Deliveries, returns, warranties and safety of what you sell",
      bloques: [
        "The sale or manufacturing is a contract between you and the customer. Towards them, you are the supplier.",
        {
          lista: [
            "You prepare and deliver within the time offered, well packed. If you can't, you say so immediately and the customer may cancel with a refund.",
            "With Envíos HETNA, the label is quoted with the weight and dimensions you declare. Before handing over the box you upload 4 photos with the label visible (height, length, width and scale). If the carrier charges overweight, that charge is yours; without the photos it can't be disputed. With an unpaid overweight charge, or if 24 hours pass without uploading the photos, you can't generate another label.",
            "If you deliver on your own, you record the tracking number or proof of delivery.",
            "You honor the [Returns policy](/devoluciones), the warranty you offer and consumer rights, which cannot be waived.",
            `You answer claims in your panel within ${P.respuestaReclamo} business days at most, with your version and evidence. If you don't, the claim is resolved in the customer's favor.`,
            "You pay the return label if the product arrived damaged, incomplete, different, defective or didn't arrive; the customer pays it if they changed their mind.",
            "If you see an obvious error in the customer's files or dimensions, or that the part may be dangerous for the use they told you, you tell them in writing on the platform before manufacturing.",
            "You answer for damage caused by defects in your products and work. Having civil liability insurance is recommended.",
          ],
        },
        "HETNA's decision on a claim defines what happens to the money HETNA is holding and to your account. It is not a trial or arbitration: you and the customer keep your right to go to PROFECO or the courts.",
      ],
    },
    {
      id: "c8",
      titulo: "8. Confidentiality of the customer's drawings and files",
      bloques: [
        "The drawings, models, photos, dimensions and other information you receive in a request are confidential, even if nobody tells you so and you sign no separate agreement. You undertake to:",
        {
          lista: [
            "Use them only to quote and make that job.",
            "Not publish them, sell them, register them in your name or manufacture with them for yourself or for others.",
            "Share them only with your staff or subcontractors, if essential and if they are equally bound; you answer for them.",
            "Delete them when the job ends or when you are not chosen, except what the law requires you to keep.",
          ],
        },
        "This obligation continues after the agreement ends, as long as the information doesn't legitimately become public. Downloads are logged with name, date and IP address, and the customer can see them. If you also accept a non-disclosure agreement in the request, it adds to this clause.",
      ],
    },
    {
      id: "c9",
      titulo: "9. Personal data",
      bloques: [
        {
          lista: [
            "**Customers who reach you through HETNA:** you receive only what is needed for the order and you are an independent controller of that data. You use it only to manufacture, deliver, invoice and honor the warranty; you don't sell it, share it or send advertising without consent.",
            "**Customers you enter in the Cotizador app or your cloud:** you are the Controller and HETNA is the processor, handling that data only to provide the service and following your instructions. It is up to you to give your own privacy notice, have consent when needed and answer access, rectification, cancellation and objection requests. HETNA helps you fulfil them.",
            "You authorize HETNA to use cloud, email, payment and messaging providers to operate. They are listed in the [Privacy notice](/aviso-de-privacidad) and receive only what is necessary.",
            "HETNA applies security measures: encrypted connection, encrypted passwords, private files, access control and encrypted backups. No measure removes all risk.",
            "If either suffers a breach affecting the other's or customers' data, it tells the other without delay what it knows, so those affected can be informed.",
            "Don't upload sensitive data (health, religion, biometrics) the service doesn't ask for.",
          ],
        },
        "Your own data, including bank, verification and acceptance data, is handled as the Privacy notice explains.",
      ],
    },
    {
      id: "c10",
      titulo: "10. Hosting, backups and deletion",
      bloques: [
        {
          lista: [
            "Information is stored on servers and cloud services contracted by HETNA, only to operate the platform.",
            "HETNA makes periodic encrypted backups to recover the whole platform after a failure. They are not a service to restore what you delete or change.",
            "**You must keep your own copy at least once a month.** The Cotizador app lets you export your shop's information (without keys or passwords).",
            `When the agreement ends you have ${P.exportar} calendar days to download your information. After that HETNA may delete it. Copies in the backups are deleted when the backups are rotated.`,
            `Files from manufacturing requests are deleted up to ${P.conservacionArchivos} days after the request is closed or cancelled.`,
            `Kept even if you delete the account: what tax and commercial laws require, records of transactions and claims, and the evidence of acceptance of this agreement, for at least ${P.conservacionFirma} years (Commercial Code, art. 49).`,
          ],
        },
      ],
    },
    {
      id: "c11",
      titulo: "11. No employment or partnership",
      bloques: [
        "HETNA and the Shop are independent businesses. You decide whether to quote, at what price, with what staff, hours and method; HETNA doesn't give you orders or pay you a salary. This agreement creates no employment, partnership, franchise or agency; the only mandate is the collection one in clause 4.",
        "You are the sole employer of your staff and answer for their wages, social security, occupational risks and claims. If someone on your team sues HETNA over their work with you, clause 12 applies.",
      ],
    },
    {
      id: "c12",
      titulo: "12. Indemnification: holding HETNA harmless",
      bloques: [
        "You undertake to defend and hold harmless HETNA, whoever operates it and its team, and to reimburse what they pay (judgments, reasonable settlements, fines, costs and reasonable lawyers' fees), against claims by customers, authorities, workers or third parties arising from:",
        {
          lista: [
            "Your products, work, listings, proposals or deliveries, including harm to people or property caused by defects.",
            "Infringement of trademarks, patents, designs, copyright or confidentiality by what you publish or make.",
            "Your labor, tax, health, safety or personal data obligations.",
            "Your breach of this agreement or the law.",
          ],
        },
        "HETNA will tell you of the claim without delay, let you take part in the defense and not accept a settlement at your expense without hearing you. You don't answer for the part of the damage caused by HETNA.",
      ],
    },
    {
      id: "c13",
      titulo: "13. Joint obligor",
      bloques: [
        "**If the account belongs to a company, the person who accepts this agreement does so on the company's behalf and also personally, as joint obligor:** they answer personally, together with the company, for refunds and balances owed to HETNA and for the indemnification in clause 12.",
        "Whoever accepts without authority to bind the company answers for the damage caused.",
      ],
    },
    {
      id: "c14",
      titulo: "14. Suspension",
      bloques: [
        "HETNA may immediately suspend a listing, a payment or the account if there are reasonable signs of fraud or an unlawful act, forbidden products, risk to people, an order from an authority, an intellectual property claim or a risk to the platform's security. It will tell you why, unless an authority forbids it, and you may respond with evidence.",
        "For other breaches it first notifies you and gives you a reasonable time to fix them.",
        "During the suspension you must finish or refund paid orders. If the suspension was caused by you, the subscription for the current period is not refunded. Your balance from legitimate sales is still yours: it is paid to you after deducting what applies.",
      ],
    },
    {
      id: "c15",
      titulo: "15. Authorities and value of the records",
      bloques: [
        "HETNA cooperates with authorities and hands over the information they request under the law. When the law allows it, it will let you know.",
        "Both agree that the platform's electronic records (logins, listings, proposals, messages, progress, downloads, payments, deliveries, claims and acceptances, with their date and IP address) are evidence of what happened, unless proven otherwise, under articles 89 to 97 of the Commercial Code.",
      ],
    },
    {
      id: "c16",
      titulo: "16. Limit of liability",
      bloques: [
        {
          lista: [
            "HETNA answers for its services being provided under this agreement. It doesn't answer for what customers, other shops, banks, payment processors, carriers, the SAT or other third parties do or fail to do.",
            "HETNA doesn't owe you expected profits, lost customers, production stoppage or indirect damages.",
            "**HETNA's total liability to you, for any cause, does not exceed what you paid it in commissions and subscriptions in the 3 months before the event.**",
            "This limit doesn't apply to your sales balance (that money is yours), nor when there is willful misconduct, bad faith or gross negligence by HETNA, nor where the law doesn't allow limiting it.",
          ],
        },
        "Nothing in this clause reduces consumers' rights.",
      ],
    },
    {
      id: "c17",
      titulo: "17. Availability and use of the tools",
      bloques: [
        "HETNA works to keep the platform running well but doesn't guarantee continuous or error-free operation: there may be maintenance, updates or third-party failures. It may change or remove features; if it removes an essential feature of a paid plan, you can cancel and get back the unused part of the period.",
        "**Calculators, templates, estimates, generated designs, G-code programs, simulations and artificial intelligence answers are an aid, not an instruction.** Before cutting you check dimensions, material, tool, speeds, workholding and toolpaths, simulate or run a test, and use protective equipment. You decide and supervise the operation of your machines.",
      ],
    },
    {
      id: "c18",
      titulo: "18. Ownership and infringement notices",
      bloques: [
        {
          lista: [
            "Your information, your designs and your customers are yours. The platform's software, texts, trademarks and design belong to HETNA or its licensors.",
            "You state that you have the right to sell what you publish and to use your photos, texts, trademarks and designs.",
            "You give HETNA free, non-exclusive permission, while your account lasts, to show that content on the site, its social networks and its advertising to promote your products and the platform.",
            "Videos and photos of jobs you upload in «Promote your shop» with the authorization box: HETNA may publish them with your shop's name. You can withdraw them whenever you want. You state they are yours, without third parties' music, trademarks or images without permission, and that your customer authorized showing the part or that their design can't be recognized.",
          ],
        },
        `**Infringement notice.** Anyone who believes content infringes their rights writes to ${H.correo} with: their name or their representative's and a contact method; which content it is; the right they hold; and the exact link. HETNA will promptly remove or block the content and notify whoever published it.`,
        "**Counter-notice.** If you think it was a mistake, reply showing that you own it, are authorized or that the law allows that use. HETNA will tell whoever filed the notice and restore the content, unless that person starts a proceeding within the next 15 business days.",
        "**Repeat infringement.** HETNA cancels the accounts of those who repeatedly infringe intellectual property rights, after notifying them.",
      ],
    },
    {
      id: "c19",
      titulo: "19. HETNA's neutrality and confidentiality",
      bloques: [
        "You know and accept that HETNA serves other shops that compete with you, sells its own products and operates its own shop. HETNA keeps each shop's information separate and doesn't give other shops your internal prices, your customers or your files.",
        "HETNA keeps your business's non-public information confidential and only uses it to serve you, handle claims and comply with the law. What you publish or was already public is not confidential.",
      ],
    },
    {
      id: "c20",
      titulo: "20. Acts of God and force majeure",
      bloques: [
        "Nobody answers for a breach caused by events beyond their control that they couldn't foresee or avoid: natural disasters, acts of authority, general power, internet or cloud outages, cyberattacks despite reasonable measures, third-party strikes or health emergencies. Whoever suffers it gives prompt notice and performs as soon as possible. This doesn't release you from returning the money for what you don't deliver.",
      ],
    },
    {
      id: "c21",
      titulo: "21. Changes, termination and what remains in force",
      bloques: [
        {
          lista: [
            `**Changes.** HETNA may propose a new version and notifies you by email or in your panel at least ${P.aviso} calendar days ahead. From its effective date, the platform asks you to accept it to keep publishing and quoting. If you disagree, you can close your account. Earlier orders and proposals keep the version you had.`,
            "**Closing your account.** You can do it anytime from your panel or by writing to HETNA. You finish or refund orders already paid.",
            `**Termination by HETNA.** With ${P.aviso} calendar days' notice without cause, or immediately in the serious cases of clause 14.`,
            "**Balances.** HETNA pays you what is pending once the return periods expire and open claims are closed.",
            "**Remaining in force** after termination: 4 (balances and refunds), 5, 7 (warranties), 8, 9, 10, 11, 12, 13, 15, 16, 18, 19, 22, 23, 24 and 25.",
          ],
        },
      ],
    },
    {
      id: "c22",
      titulo: "22. Acceptance and electronic signature",
      bloques: [
        "You accept this agreement by ticking «I have read and accept» at registration, at your panel's entrance, in «Activate your account» or in the Cotizador app. That action is your electronic signature and is worth the same as your signature on paper.",
        "HETNA keeps as evidence: reference number, version, digital fingerprint of the text (SHA-256), name and email of the accepting account, shop, date and time, IP address and browser. It emails you your PDF certificate and you can download it in your panel, under «Activate your account». If you accept a new version, the certificate for the previous one is kept.",
        "The fingerprint is a code computed from the whole text: if anyone changes a single letter, the code changes.",
      ],
    },
    {
      id: "c23",
      titulo: "23. Notices",
      bloques: [
        `Notices are given by email, WhatsApp or in your panel, using the details you have registered; keep them up to date. You write to HETNA at ${CONTACT}. A notice counts as received on the next business day after being sent, unless it is shown not to have arrived. Court notifications are made as the law says.`,
      ],
    },
    {
      id: "c24",
      titulo: "24. Entire agreement",
      bloques: [
        "This agreement, its Annex A and the policies it mentions are the entire agreement about the platform and replace earlier versions for what happens from the time you accept this one. If a court annuls a clause, the rest remain in force. If HETNA doesn't enforce something once, it doesn't lose the right to do so later.",
        "You may not assign your account without HETNA's permission. HETNA may assign this agreement to the company that continues operating the platform, with prior notice and respecting your rights.",
        "The Spanish text is the binding one; any translation is only for support.",
      ],
    },
    {
      id: "c25",
      titulo: "25. Governing law and courts",
      bloques: [
        "This agreement is commercial and is governed by the federal laws of the United Mexican States. Before suing, both will try to settle in good faith for 15 calendar days from notice of the problem, except for urgent measures.",
        "**For any dispute, both expressly submit to the competent courts of Apizaco, Tlaxcala, HETNA's domicile, and clearly and definitively waive any other venue to which they may be entitled by their present or future domicile.**",
      ],
    },
  ],
}
