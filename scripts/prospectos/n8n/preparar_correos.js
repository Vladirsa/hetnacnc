// Nodo Code "Preparar correos del día" (n8n, Run Once for All Items).
// Entrada: todas las filas de la hoja de prospectos. Salida: los correos que
// tocan hoy (máx. LIMITE), cada uno con el asunto, el HTML y los valores
// nuevos de control que se escriben de vuelta en la hoja.
//
// Secuencia: paso 1 (presentación) -> +4 días paso 2 -> +6 días paso 3
// -> pausa 60 días -> paso 4 -> desde ahí una novedad al mes (paso 5, 6, …)
// hasta que se registre, responda o pida su baja (decidido por Vlado el 19 nov
// 2026). Nunca escribe a REGISTRADO, BAJA, RESPONDIO, REBOTE, SIN_EMAIL ni ERROR.
// Los FINALIZADO de antes (paso 4) entran a las novedades 30 días después.
//
// Pruebas A/B/C: en español, el correo 1 (y el 2 de talleres) tiene varias
// versiones. A cada empresa le toca siempre la misma (según su id) y la liga
// lleva la versión en utm_campaign (vendedor_p1b…) para medir cuál funciona.
// Desde el correo 3 va la encuesta de un clic "¿por qué no se registran?"
// (flujo «Prospectos HETNA - Opinión», webhook hetna-prospectos-opinion).

const LIMITE = 40;
const SITIO = 'https://www.hetnacnc.com';
const BAJA = 'https://n8n.hetnacnc.com/webhook/hetna-prospectos-baja';
const DOMICILIO = 'HETNA CNC · Col. Centro, Apizaco, Tlaxcala, México';
const ESPERA = { 1: 4, 2: 6, 3: 60 };
const MENSUAL = 30;
const OPINION = 'https://n8n.hetnacnc.com/webhook/hetna-prospectos-opinion';
const NO_TOCAR = ['REGISTRADO', 'BAJA', 'RESPONDIO', 'REBOTE', 'SIN_EMAIL', 'ERROR'];

const hoy = $now.setZone('America/Mexico_City').startOf('day');
// ¿Ya hay máquinas publicadas en el catálogo? (para la invitación a distribuidores)
let maquinasPublicadas = 0;
try {
  const resumen = await this.helpers.httpRequest({ method: 'GET', url: 'https://hetnacnc.com/api/pub/maquinas-resumen', json: true, timeout: 8000 });
  maquinasPublicadas = Number(resumen && resumen.total) || 0;
} catch (e) { maquinasPublicadas = 0; }
const HOY = hoy.toISODate();
const masDias = (n) => hoy.plus({ days: n }).toISODate();
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function segmento(tipo) {
  if (tipo === 'Instructor/Capacitación') return 'instructor';
  if (tipo === 'Cliente comprador') return 'comprador';
  // Taller (cliente y vendedor), Proveedor y Servicios CNC. "Servicios CNC" son talleres
  // que venden maquinado o corte; hasta el 15 dic 2026 recibían el correo de compradores.
  return 'vendedor';
}

// Ejemplos según el giro del prospecto (la búsqueda que lo encontró), para
// que el correo al comprador hable de lo que ellos fabrican.
function ejemplosComprador(r) {
  const g = String((r.segmento || '') + ' ' + (r.productos_servicios || '')).toLowerCase();
  if (/mueble|cocina|carpinter|closet/.test(g)) return { asunto: 'corte CNC de MDF y piezas para muebles con talleres de su zona', para: 'cortar tableros, frentes, celosías y piezas de muebles en MDF, triplay o acrílico', corto: 'frentes, celosías, piezas de MDF' };
  if (/arquitect|interior|construc|fachada|acabado/.test(g)) return { asunto: 'celosías, fachadas y letreros cortados en CNC', para: 'celosías, paneles decorativos, fachadas, letreros y piezas metálicas a la medida para sus obras', corto: 'celosías, paneles, letreros' };
  if (/pop|exhibidor|stand|exposici|publicidad|señal|letrero|rotul/.test(g)) return { asunto: 'exhibidores, letreros y stands con talleres CNC', para: 'exhibidores, letreros corpóreos, señalética y piezas para stands en acrílico, MDF, PVC o metal', corto: 'exhibidores, letreros, piezas de stand' };
  if (/manten|refacci|maquinaria|equipo industrial|molde|troquel/.test(g)) return { asunto: 'refacciones y piezas maquinadas en CNC a la medida', para: 'refacciones, piezas maquinadas en torno o fresadora y cortes de placa para mantenimiento y producción', corto: 'refacciones, piezas maquinadas, placas' };
  return { asunto: 'cortes láser, router y maquinados CNC con talleres verificados', para: 'piezas, letreros, prototipos y producción por lote', corto: 'piezas, letreros, prototipos' };
}

// Versión de la prueba A/B/C que le toca a esta empresa (siempre la misma)
function variante(id, n) {
  let h = 0;
  const s = String(id || '');
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) % 100003;
  return h % n;
}

function liga(ruta, r, paso) {
  const utm = 'utm_source=correo&utm_medium=prospeccion&utm_campaign=' + segmento(r.tipo) + '_p' + paso + (r._v || '');
  return SITIO + ruta + (ruta.includes('?') ? '&' : '?') + utm;
}

function boton(url, texto) {
  return '<p style="margin:24px 0"><a href="' + url + '" style="background:#f97316;color:#fff;padding:12px 22px;border-radius:6px;text-decoration:none;font-weight:bold">' + texto + '</a></p>';
}

function tablaComision(idioma) {
  const td = 'style="padding:8px;border:1px solid #e5e7eb"';
  if (idioma === 'en') {
    return '<table style="border-collapse:collapse;font-size:14px;margin:12px 0">' +
      '<tr><th ' + td + '>On a $1,000 sale</th><th ' + td + '>Marketplace fee</th></tr>' +
      '<tr><td ' + td + '>Typical marketplaces (8%–20% + monthly plan)</td><td ' + td + '>$80 – $200 + monthly fee</td></tr>' +
      '<tr><td ' + td + '><b>HETNA CNC</b> (1% in your first months, 5% after; free listing)</td><td ' + td + '><b>$10</b> (first months) · $50 after</td></tr></table>';
  }
  if (idioma === 'pt') {
    return '<table style="border-collapse:collapse;font-size:14px;margin:12px 0">' +
      '<tr><th ' + td + '>Venda de R$ 1.000</th><th ' + td + '>Comissão</th></tr>' +
      '<tr><td ' + td + '>Marketplaces tradicionais (10%–20% + taxas)</td><td ' + td + '>R$ 100 – R$ 200 + taxas</td></tr>' +
      '<tr><td ' + td + '><b>HETNA CNC</b> (1% nos primeiros meses, depois 5%; anúncio grátis)</td><td ' + td + '><b>R$ 10</b> (primeiros meses) · R$ 50 depois</td></tr></table>';
  }
  return '<table style="border-collapse:collapse;font-size:14px;margin:12px 0">' +
    '<tr><th ' + td + '>Venta de $10,000 MXN</th><th ' + td + '>Te cobran aprox.</th></tr>' +
    '<tr><td ' + td + '>Mercado Libre (Premium: 12.5%–20.5% según categoría)</td><td ' + td + '>$1,250 – $2,050</td></tr>' +
    '<tr><td ' + td + '>Amazon (8%–20% + $600/mes del plan profesional)</td><td ' + td + '>$1,400 – $2,600</td></tr>' +
    '<tr><td ' + td + '><b>HETNA CNC</b> (1 % tus primeros meses, después 5 %; publicar es gratis)</td><td ' + td + '><b>$100</b> (primeros meses) · $500 después</td></tr></table>' +
    '<p style="font-size:12px;color:#6b7280">Comisiones de referencia publicadas por cada plataforma; varían por categoría y pueden cambiar.</p>';
}

const T = {
  es: {
    hola: (e) => 'Hola, equipo de ' + e + ':',
    firma: 'Saludos,<br>Equipo HETNA CNC<br><a href="' + SITIO + '">hetnacnc.com</a> · WhatsApp +52 221 707 6014',
    pie: (u) => 'Te escribimos porque tu empresa publica este correo como contacto comercial. Si no quieres recibir más mensajes, <a href="' + u + '">date de baja aquí</a> y no volveremos a escribirte. No compartimos ni vendemos tus datos.',
    vendedor: {
      1: (r) => ({
        asunto: r.empresa + ': vende en línea con 1 % de comisión tus primeros meses',
        cuerpo: '<p>Vimos su trabajo' + (r.productos_servicios ? ' (' + esc(r.productos_servicios) + ')' : '') + ' y creemos que encaja en <b>HETNA CNC</b>, el marketplace mexicano 100% especializado en CNC: máquinas, herramientas, refacciones, piezas, servicios, archivos y cursos.</p>' +
          '<p>Publicar es <b>gratis</b> y sólo pagan comisión cuando venden. Comparado con otros marketplaces:</p>' + tablaComision('es') +
          '<p>Además reciben <b>solicitudes de cotización y licitaciones de fabricación</b> de clientes que buscan justo lo que ustedes hacen, sin pagar por contacto: sólo pagan una comisión baja si ganan el trabajo.</p>' +
          '<p><b>Importante:</b> cada taller vende con su propio nombre y <b>emite su factura (CFDI) directamente a su cliente</b>.</p>' +
          boton(liga('/talleres/unete', r, 1), 'Abrir mi tienda gratis'),
      }),
      2: (r) => ({
        asunto: '¿Cuánto les queda de cada venta, ' + r.empresa + '?',
        cuerpo: '<p>Les escribí hace unos días. Un dato rápido: en una venta de $10,000 MXN, en HETNA pagan $100 de comisión sus primeros meses y $500 después; en otros marketplaces pueden pagar más de $1,500 o $2,000, más mensualidades.</p>' +
          '<p>Dar de alta su tienda toma unos minutos: suben sus productos, fijan sus precios y empiezan a recibir pedidos y cotizaciones de todo México.</p>' +
          boton(liga('/talleres/unete', r, 2), 'Ver cómo funciona'),
      }),
      3: (r) => ({
        asunto: 'Último aviso: lugares de talleres fundadores en HETNA',
        cuerpo: '<p>No quiero llenar su bandeja, así que éste es el último correo por ahora.</p>' +
          '<p>Estamos sumando talleres y proveedores fundadores por región. Si quieren vender sus productos y servicios de CNC con comisiones bajas, aquí pueden registrarse:</p>' +
          boton(liga('/talleres/fundadores', r, 3), 'Quiero ser taller fundador') +
          '<p>Si prefieren platicarlo, respondan este correo o escríbannos por WhatsApp.</p>',
      }),
      4: (r) => ({
        asunto: r.empresa + ', ¿lo retomamos?',
        cuerpo: '<p>Hace un par de meses les contamos de HETNA CNC. Desde entonces se han sumado más talleres y clientes que buscan piezas, maquinados y herramientas.</p>' +
          '<p>Si ahora es buen momento para vender en línea pagando 1 % de comisión sus primeros meses (después 5 %), su tienda sigue siendo gratis:</p>' +
          boton(liga('/talleres/unete', r, 4), 'Abrir mi tienda gratis'),
      }),
    },
    instructor: {
      1: (r) => ({
        asunto: r.empresa + ': publica tus cursos de CNC en la Academia HETNA',
        cuerpo: '<p>Vimos tus cursos' + (r.productos_servicios ? ' (' + esc(r.productos_servicios) + ')' : '') + ' y nos encantaría tenerlos en la <b>Academia HETNA CNC</b>, donde miles de operadores, talleres y estudiantes buscan capacitación en CNC, CAD/CAM y programación.</p>' +
          '<ul><li>Publicar cursos, libros y asesorías es gratis; sólo pagas comisión cuando vendes.</li><li>Llegas a talleres de México y Latinoamérica que ya compran herramientas y máquinas en la plataforma.</li><li>Cobro en línea y tus alumnos en un solo lugar.</li></ul>' +
          '<p><b>Importante:</b> cada instructor emite su propia factura a sus alumnos.</p>' +
          boton(liga('/talleres/unete', r, 1), 'Publicar mis cursos'),
      }),
      2: (r) => ({
        asunto: 'Tus alumnos ya están buscando cursos de CNC',
        cuerpo: '<p>Te escribí hace unos días sobre la Academia HETNA. Los talleres que compran en HETNA necesitan capacitar a su gente: un curso tuyo frente a ese público puede venderse todos los meses.</p>' +
          boton(liga('/aprendizaje-cnc/cursos', r, 2), 'Ver la Academia'),
      }),
      3: (r) => ({
        asunto: 'Último correo: instructores fundadores de la Academia HETNA',
        cuerpo: '<p>Éste es el último correo por ahora. Si te interesa ser de los primeros instructores en la Academia HETNA CNC, regístrate aquí o respóndenos y te ayudamos a subir tu primer curso:</p>' +
          boton(liga('/talleres/unete', r, 3), 'Quiero publicar mis cursos'),
      }),
      4: (r) => ({
        asunto: '¿Retomamos lo de tus cursos de CNC?',
        cuerpo: '<p>Hace unos meses te invitamos a la Academia HETNA CNC. Si ahora es buen momento, publicar sigue siendo gratis:</p>' +
          boton(liga('/talleres/unete', r, 4), 'Publicar mis cursos'),
      }),
    },
    comprador: {
      1: (r) => ({
        asunto: r.empresa + ': ' + ejemplosComprador(r).asunto,
        cuerpo: '<p>Les escribo de <b>HETNA CNC</b>, la red mexicana de talleres CNC (router, láser, plasma, torno y fresadora). Pensamos que les puede servir para ' + ejemplosComprador(r).para + '.</p>' +
          '<ul><li><b>Cotizar es sencillo:</b> en la página de cotizar contestan unas preguntas o suben su archivo; también pueden mandar las medidas por WhatsApp al +52 221 707 6014.</li>' +
          '<li><b>Varias propuestas:</b> suben su plano o foto y los talleres de la red les cotizan; ustedes eligen.</li>' +
          '<li><b>Pago seguro:</b> pagan con Mercado Pago dentro de HETNA y el taller empieza cuando el pago está confirmado; cada taller les factura (CFDI).</li></ul>' +
          '<p>Pedir cotización no tiene costo para ustedes.</p>' +
          boton(liga('/cotizar', r, 1), 'Pedir propuestas'),
      }),
      2: (r) => ({
        asunto: '¿Tienen alguna pieza o proyecto por fabricar este mes?',
        cuerpo: '<p>Retomo mi correo anterior. Si tienen algo por fabricar (' + ejemplosComprador(r).corto + '), manden las medidas, el material y la cantidad, y les ayudamos a pedir propuestas a los talleres.</p>' +
          '<p>Si les conviene, varios talleres verificados de la red les mandan su propuesta formal.</p>' +
          boton(liga('/cotizar', r, 2), 'Cotizar mi proyecto'),
      }),
      3: (r) => ({
        asunto: 'Último correo de HETNA CNC',
        cuerpo: '<p>Éste es el último correo por ahora. Cuando necesiten cortar, grabar o maquinar algo, guarden esta liga o escríbannos por WhatsApp al +52 221 707 6014:</p>' +
          boton(liga('/cotizar', r, 3), 'Guardar HETNA CNC'),
      }),
      4: (r) => ({
        asunto: r.empresa + ': novedades en HETNA CNC',
        cuerpo: '<p>Hace unos meses les presentamos HETNA CNC. Hoy tenemos más talleres, herramientas y servicios. Si tienen un proyecto, pidan su cotización:</p>' +
          boton(liga('/cotizar', r, 4), 'Pedir una cotización'),
      }),
    },
  },
  en: {
    hola: (e) => 'Hi ' + e + ' team,',
    firma: 'Best regards,<br>HETNA CNC team<br><a href="' + SITIO + '">hetnacnc.com</a> · WhatsApp +52 221 707 6014',
    pie: (u) => 'We are contacting you because your company lists this address as a business contact. If you do not want more emails, <a href="' + u + '">unsubscribe here</a> and we will not write again. We never share or sell your data.',
    vendedor: {
      1: (r) => ({
        asunto: r.empresa + ': sell CNC products into Mexico & LatAm for a 1% fee in your first months (5% after)',
        cuerpo: '<p>We came across ' + esc(r.empresa) + ' and think you would be a great fit for <b>HETNA CNC</b>, a marketplace 100% focused on CNC: machines, tooling, spare parts, machined parts, services and training, with buyers across Mexico and Latin America.</p>' +
          '<p>Listing is <b>free</b> and you only pay when you sell:</p>' + tablaComision('en') +
          '<p>You also receive <b>quote requests and manufacturing tenders</b> from buyers looking for exactly what you do. Each seller sells under its own name and invoices its customers directly.</p>' +
          boton(liga('/sell-in-mexico', r, 1), 'Open my free store'),
      }),
      2: (r) => ({ asunto: 'Quick follow-up, ' + r.empresa, cuerpo: '<p>Following up on my last email: Mexico imports billions in CNC tooling and services every year, and HETNA connects you with those buyers for a 1% fee in your first months (5% after) and no monthly plan.</p>' + boton(liga('/talleres/unete', r, 2), 'See how it works') }),
      3: (r) => ({ asunto: 'Last note from HETNA CNC', cuerpo: '<p>This is my last email for now. If you would like to reach CNC buyers in Mexico and LatAm, you can join here or simply reply:</p>' + boton(liga('/talleres/unete', r, 3), 'Join HETNA CNC') }),
      4: (r) => ({ asunto: r.empresa + ', worth another look?', cuerpo: '<p>A couple of months ago we told you about HETNA CNC. More buyers have joined since then. Your store is still free:</p>' + boton(liga('/talleres/unete', r, 4), 'Open my free store') }),
    },
    instructor: {
      1: (r) => ({ asunto: r.empresa + ': publish your CNC courses on HETNA Academy', cuerpo: '<p>We would love to feature your CNC training on the <b>HETNA CNC Academy</b>, reaching machine shops and students across Mexico and Latin America. Publishing is free; you only pay a commission when you sell, and you invoice your students directly.</p>' + boton(liga('/talleres/unete', r, 1), 'Publish my courses') }),
      2: (r) => ({ asunto: 'Shops on HETNA need trained operators', cuerpo: '<p>Following up: the shops buying on HETNA need to train their people. Your course in front of that audience can sell every month.</p>' + boton(liga('/aprendizaje-cnc/cursos', r, 2), 'See the Academy') }),
      3: (r) => ({ asunto: 'Last note: founding instructors at HETNA Academy', cuerpo: '<p>Last email for now. If you want to be one of our first instructors, sign up here or reply and we will help you upload your first course:</p>' + boton(liga('/talleres/unete', r, 3), 'Publish my courses') }),
      4: (r) => ({ asunto: 'Your CNC courses on HETNA?', cuerpo: '<p>A few months ago we invited you to the HETNA CNC Academy. Publishing is still free:</p>' + boton(liga('/talleres/unete', r, 4), 'Publish my courses') }),
    },
    comprador: {
      1: (r) => ({ asunto: r.empresa + ': CNC tooling, parts and machining in one place', cuerpo: '<p><b>HETNA CNC</b> brings together CNC shops and suppliers across Mexico: tooling, spare parts, machines, custom machining, laser/plasma cutting and training. Request quotes or post a manufacturing tender and get proposals from several shops.</p>' + boton(liga('/cotizar', r, 1), 'Request a quote') }),
      2: (r) => ({ asunto: 'Need a part machined this month?', cuerpo: '<p>Post what you need (drawings, quantities, material) and HETNA shops will send you proposals at no cost.</p>' + boton(liga('/cotizar', r, 2), 'Post my project') }),
      3: (r) => ({ asunto: 'Last note from HETNA CNC', cuerpo: '<p>Last email for now. Whenever you need CNC tooling, parts or machining, we are here:</p>' + boton(liga('/', r, 3), 'Visit HETNA CNC') }),
      4: (r) => ({ asunto: 'What is new at HETNA CNC', cuerpo: '<p>We have more shops, tooling and services than when we last wrote. Have a project? Request a quote:</p>' + boton(liga('/cotizar', r, 4), 'Request a quote') }),
    },
  },
  pt: {
    hola: (e) => 'Olá, equipe ' + e + ',',
    firma: 'Abraços,<br>Equipe HETNA CNC<br><a href="' + SITIO + '">hetnacnc.com</a> · WhatsApp +52 221 707 6014',
    pie: (u) => 'Escrevemos porque sua empresa publica este e-mail como contato comercial. Se não quiser receber mais mensagens, <a href="' + u + '">descadastre-se aqui</a> e não voltaremos a escrever. Não compartilhamos nem vendemos seus dados.',
    vendedor: {
      1: (r) => ({ asunto: r.empresa + ': venda produtos CNC na América Latina com 1% de comissão nos primeiros meses', cuerpo: '<p>Conhecemos o trabalho da ' + esc(r.empresa) + ' e achamos que combina com a <b>HETNA CNC</b>, marketplace 100% focado em CNC: máquinas, ferramentas, peças, usinagem, serviços e cursos, com compradores no México e na América Latina.</p><p>Anunciar é <b>grátis</b> e você só paga quando vende:</p>' + tablaComision('pt') + '<p>Cada vendedor vende com o próprio nome e emite a nota fiscal diretamente ao seu cliente.</p>' + boton(liga('/talleres/unete', r, 1), 'Abrir minha loja grátis') }),
      2: (r) => ({ asunto: 'Acompanhamento rápido, ' + r.empresa, cuerpo: '<p>Retomando meu último e-mail: na HETNA você paga 1% por venda nos primeiros meses (depois 5%), sem mensalidade, e recebe pedidos de orçamento de compradores que buscam exatamente o que você faz.</p>' + boton(liga('/talleres/unete', r, 2), 'Ver como funciona') }),
      3: (r) => ({ asunto: 'Último e-mail da HETNA CNC', cuerpo: '<p>Este é o último e-mail por enquanto. Se quiser vender para compradores de CNC no México e na América Latina, cadastre-se aqui ou responda:</p>' + boton(liga('/talleres/unete', r, 3), 'Entrar na HETNA CNC') }),
      4: (r) => ({ asunto: r.empresa + ', vamos retomar?', cuerpo: '<p>Há alguns meses falamos da HETNA CNC. Sua loja continua grátis:</p>' + boton(liga('/talleres/unete', r, 4), 'Abrir minha loja grátis') }),
    },
    instructor: {
      1: (r) => ({ asunto: r.empresa + ': publique seus cursos de CNC na Academia HETNA', cuerpo: '<p>Adoraríamos ter seus cursos na <b>Academia HETNA CNC</b>, com alunos e oficinas de toda a América Latina. Publicar é grátis; você só paga comissão quando vende e emite a nota diretamente aos alunos.</p>' + boton(liga('/talleres/unete', r, 1), 'Publicar meus cursos') }),
      2: (r) => ({ asunto: 'Oficinas precisam de operadores treinados', cuerpo: '<p>Retomando: as oficinas que compram na HETNA precisam treinar suas equipes. Seu curso pode vender todo mês.</p>' + boton(liga('/aprendizaje-cnc/cursos', r, 2), 'Ver a Academia') }),
      3: (r) => ({ asunto: 'Último e-mail: instrutores fundadores', cuerpo: '<p>Último e-mail por enquanto. Quer ser um dos primeiros instrutores? Cadastre-se ou responda e ajudamos com o primeiro curso:</p>' + boton(liga('/talleres/unete', r, 3), 'Publicar meus cursos') }),
      4: (r) => ({ asunto: 'Seus cursos de CNC na HETNA?', cuerpo: '<p>Há alguns meses convidamos você para a Academia HETNA CNC. Publicar continua grátis:</p>' + boton(liga('/talleres/unete', r, 4), 'Publicar meus cursos') }),
    },
    comprador: {
      1: (r) => ({ asunto: r.empresa + ': ferramentas, peças e usinagem CNC em um só lugar', cuerpo: '<p>A <b>HETNA CNC</b> reúne oficinas e fornecedores de CNC: ferramentas, peças, máquinas, usinagem sob medida, corte a laser/plasma e cursos. Peça orçamentos e receba propostas de várias oficinas.</p>' + boton(liga('/cotizar', r, 1), 'Pedir orçamento') }),
      2: (r) => ({ asunto: 'Precisa usinar uma peça este mês?', cuerpo: '<p>Publique o que precisa (desenhos, quantidades, material) e as oficinas da HETNA enviam propostas sem custo.</p>' + boton(liga('/cotizar', r, 2), 'Publicar meu projeto') }),
      3: (r) => ({ asunto: 'Último e-mail da HETNA CNC', cuerpo: '<p>Último e-mail por enquanto. Quando precisar de ferramentas, peças ou usinagem CNC, estamos aqui:</p>' + boton(liga('/', r, 3), 'Visitar a HETNA CNC') }),
      4: (r) => ({ asunto: 'Novidades na HETNA CNC', cuerpo: '<p>Temos mais oficinas, ferramentas e serviços. Tem um projeto? Peça orçamento:</p>' + boton(liga('/cotizar', r, 4), 'Pedir orçamento') }),
    },
  },
};

// Versiones B y C (español) para medir qué mensaje funciona mejor. La A es la de T.
const VARIANTES = {
  vendedor: {
    1: [
      (r) => ({
        asunto: r.empresa + ': clientes que buscan talleres en ' + (r.ciudad || 'su zona'),
        cuerpo: '<p>En <b>HETNA CNC</b> los clientes publican lo que necesitan fabricar (pieza, material, medidas y archivo) y la solicitud les llega a los talleres de su zona. Ustedes cotizan sólo lo que les conviene.</p>' +
          '<ul><li>Registrarse y publicar es gratis; sólo pagan 1 % sus primeros meses (después 5 %) cuando venden.</li><li>Cobran protegido con Mercado Pago y facturan directo a su cliente.</li>' +
          '<li>Los primeros 30 talleres verificados quedan como <b>Taller fundador</b>: insignia para siempre, 3 meses del plan Pro gratis y después el plan Taller a $299 al mes de por vida.</li></ul>' +
          boton(liga('/talleres/unete', r, 1), 'Quiero recibir solicitudes'),
      }),
      (r) => ({
        asunto: 'Pregunta rápida, ' + r.empresa,
        cuerpo: '<p>Soy Vladimir, de HETNA CNC, en Apizaco, Tlaxcala. Estamos armando la red de talleres CNC de México y vi su trabajo' + (r.ciudad ? ' en ' + esc(r.ciudad) : '') + '.</p>' +
          '<p>¿Les interesaría recibir solicitudes de clientes que buscan corte, maquinado o piezas a la medida? Registrarse es gratis y sólo se cobra 1 % sus primeros meses (después 5 %) cuando venden.</p>' +
          '<p>Se dan de alta en 3 minutos aquí: <a href="' + liga('/talleres/unete', r, 1) + '">hetnacnc.com/talleres/unete</a>. O respondan este correo y les ayudo yo.</p>',
      }),
    ],
    2: [
      (r) => ({
        asunto: 'Una herramienta gratis para cotizar más rápido, ' + r.empresa,
        cuerpo: '<p>Además del marketplace, en HETNA hay un <b>Cotizador CNC</b> para talleres: calculan el precio de un corte o maquinado en segundos y mandan una cotización profesional por WhatsApp o correo.</p>' +
          '<p>Al registrarse lo prueban <b>14 días sin límite</b>; después pueden seguir gratis con 5 cotizaciones al mes.</p>' +
          boton(liga('/herramientas-cnc', r, 2), 'Probar el Cotizador'),
      }),
    ],
  },
  comprador: {
    1: [
      (r) => ({
        asunto: '¿Necesitan cortar o maquinar algo, ' + r.empresa + '?',
        cuerpo: '<p>Soy Vladimir, de HETNA CNC. Conectamos empresas con talleres CNC verificados de México (láser, router, plasma, torno y fresadora).</p>' +
          '<p>Si tienen una pieza o un proyecto (' + ejemplosComprador(r).corto + '), en la página de cotizar contestan unas preguntas o suben su archivo, y varios talleres les mandan su propuesta con precio. Pedirla no cuesta.</p>' +
          '<p><a href="' + liga('/cotizar', r, 1) + '">Pedir propuestas</a> · o respondan este correo con las medidas y les ayudo.</p>',
      }),
    ],
  },
};

// Una novedad al mes después del correo 4 (paso 5, 6, … rotando)
const NOVEDADES = {
  vendedor: [
    (r) => ({
      asunto: 'Novedades de HETNA CNC para talleres',
      cuerpo: '<p>Los clientes ya pueden cotizar en HETNA paso a paso, con preguntas sencillas o subiendo su archivo, y pedir propuestas a los talleres de su zona. Si quieren recibir esas solicitudes, regístrense gratis (sólo pagan 1 % sus primeros meses (después 5 %) cuando venden):</p>' +
        boton(liga('/talleres/unete', r, r._paso), 'Recibir solicitudes'),
    }),
    (r) => ({
      asunto: 'Todavía hay lugares de Taller fundador',
      cuerpo: '<p>Los primeros 30 talleres verificados de HETNA quedan como <b>Taller fundador</b>: insignia para siempre en su perfil, <b>3 meses del plan Pro gratis</b> (sus propuestas salen primero) y después el plan Taller a $299 al mes congelado de por vida.</p>' +
        boton(liga('/talleres/fundadores', r, r._paso), 'Ver cómo ser fundador'),
    }),
    (r) => ({
      asunto: 'Herramientas CNC gratis para su taller',
      cuerpo: '<p>En HETNA hay generadores gratis de archivos DXF (cajas con ensamble, celosías, letreros y placas), calculadoras de corte y un convertidor de archivos. Úsenlos aunque todavía no vendan con nosotros:</p>' +
        boton(liga('/disenar', r, r._paso), 'Abrir las herramientas'),
    }),
    (r) => ({
      asunto: 'Licitaciones sin pagar por contacto para su taller',
      cuerpo: '<p>Si hoy pagan por cada contacto en sitios de solicitudes, vale la pena comparar: en HETNA los clientes publican su trabajo, la licitación llega a los talleres de su zona y ustedes cotizan sólo lo que les conviene, <b>sin pagar por contacto</b>. Sólo si ganan un trabajo pagan 1% sus primeros 3 meses (6 si son fundadores) y después 5%, más la comisión de cobro de Mercado Pago, PayPal o Stripe.</p>' +
        boton(liga('/talleres/unete', r, r._paso), 'Quiero recibir licitaciones'),
    }),
  ],
  comprador: [
    (r) => ({
      asunto: 'Cotiza tu pieza CNC paso a paso',
      cuerpo: '<p>En HETNA ya puedes subir tu archivo o contestar unas preguntas sencillas, y varios talleres te mandan su propuesta con precio. Comparas y eliges.</p>' + boton(liga('/cotizar', r, r._paso), 'Pedir propuestas'),
    }),
    (r) => ({
      asunto: 'Talleres CNC verificados cerca de ustedes',
      cuerpo: '<p>En el directorio de HETNA encuentran talleres de corte láser, router, plasma, torno y fresadora por estado, con sus máquinas, materiales y fotos de trabajos.</p>' + boton(liga('/talleres', r, r._paso), 'Ver talleres'),
    }),
    (r) => ({
      asunto: 'Diseños listos para fabricar',
      cuerpo: '<p>Si necesitan un letrero, una caja o una celosía, en HETNA pueden generar el diseño gratis en minutos y mandarlo a fabricar con un taller.</p>' + boton(liga('/disenar', r, r._paso), 'Crear un diseño'),
    }),
  ],
  instructor: [
    (r) => ({
      asunto: 'Novedades de la Academia HETNA',
      cuerpo: '<p>Seguimos sumando talleres y operadores que buscan capacitación en CNC, CAD/CAM y programación. Publicar cursos es gratis y sólo se cobra comisión al vender:</p>' + boton(liga('/talleres/unete', r, r._paso), 'Publicar mis cursos'),
    }),
  ],
};

// Empresas que encontró el agente «Cazador de solicitudes» pidiendo un servicio
// CNC (segmento "solicitud", scripts/prospectos/cazar_solicitudes.py): los dos
// primeros correos hablan de lo que pidieron y llevan la cotización ya llena.
// Después siguen la secuencia normal de compradores.
const SOLICITUD = {
  1: (r) => {
    const necesidad = String(r.productos_servicios || 'su proyecto').slice(0, 140);
    const zona = r.ciudad ? ' de ' + esc(r.ciudad) + ' y alrededores' : ' de su zona';
    return {
      asunto: 'Sobre lo que buscan fabricar: ' + necesidad.slice(0, 60),
      cuerpo: '<p>Vimos su publicación donde buscan quién les fabrique: <b>' + esc(necesidad) + '</b>.</p>' +
        '<p>En <b>HETNA CNC</b> talleres verificados' + zona + ' (corte láser, router, plasma, torno y fresadora) les cotizan <b>sin costo</b>:</p>' +
        '<ul><li>Contestan unas preguntas sencillas o suben su archivo, <b>sin saber de máquinas</b>.</li>' +
        '<li>Varios talleres les mandan su propuesta con precio y ustedes eligen.</li>' +
        '<li>Pagan con Mercado Pago dentro de HETNA y el taller empieza con el pago confirmado; cada taller factura (CFDI).</li></ul>' +
        '<p>Ya les dejamos la solicitud capturada, sólo revisen los datos:</p>' +
        boton(liga('/cotizar?desde=cazador&pieza=' + encodeURIComponent(necesidad), r, 1), 'Pedir cotización') +
        '<p style="font-size:13px;color:#6b7280">Si ya lo resolvieron, ¡qué bueno! Guarden la liga para su próximo proyecto.</p>',
    };
  },
  2: (r) => {
    const necesidad = String(r.productos_servicios || 'su proyecto').slice(0, 140);
    return {
      asunto: '¿Ya encontraron quién les fabrique ' + necesidad.slice(0, 50) + '?',
      cuerpo: '<p>Retomo mi correo anterior. Si todavía buscan quién les haga <b>' + esc(necesidad) + '</b>, pueden pedir propuestas de talleres verificados sin costo: contestan unas preguntas sencillas o suben su archivo.</p>' +
        '<p>También pueden mandar las medidas o una foto por WhatsApp al +52 221 707 6014.</p>' +
        boton(liga('/cotizar?desde=cazador&pieza=' + encodeURIComponent(necesidad), r, 2), 'Cotizar ahora'),
    };
  },
};

// Fabricantes y distribuidores de otros países (tipo "Proveedor extranjero",
// búsquedas en_export / es_export del plan): los dos primeros correos hablan de
// vender en México sin abrir oficina. Después siguen la secuencia de vendedores.
const EXPORTADOR = {
  en: {
    1: (r) => ({
      asunto: r.empresa + ': sell into Mexico without opening an office',
      cuerpo: '<p>We are <b>HETNA CNC</b>, a Mexican marketplace 100% focused on CNC: machines, laser and plasma cutters, tooling, spare parts and services, with machine shops and manufacturers across Mexico buying every day.</p>' +
        '<ul><li><b>No local entity needed:</b> list in English; we help you with the Spanish listing and the buyer questions.</li>' +
        '<li><b>Ship DDP door to door</b> (DHL, FedEx, UPS or your forwarder) and <b>get paid via PayPal</b>. Your products show an «Imported» label with your country and delivery time.</li>' +
        '<li><b>Free to list, 1% fee per sale for your first months</b> (5% after, machines included). No monthly plan.</li>' +
        '<li><b>Quote requests and tenders</b> from Mexican shops looking for exactly what you make.</li>' +
        '<li>Mexico is one of the largest CNC markets in Latin America and imports most of its machines, tooling and spare parts.</li></ul>' +
        '<p>If you already ship to Mexico or have a distributor here, we can list through them too.</p>' +
        boton(liga('/sell-in-mexico', r, 1), 'Open my free store'),
    }),
    2: (r) => ({
      asunto: 'Mexican CNC buyers, ' + r.empresa,
      cuerpo: '<p>Following up: shops on HETNA ask for machines, spindles, servo drives, end mills and laser parts every week. If you want to reach them for a 1% fee in your first months (5% after) and no monthly plan, your store is free. You ship DDP from your country and we pay you via PayPal.</p>' +
        '<p>Reply to this email and we will help you upload your first products.</p>' +
        boton(liga('/sell-in-mexico', r, 2), 'See how it works'),
    }),
  },
  es: {
    1: (r) => ({
      asunto: r.empresa + ': vendan en México sin abrir oficina',
      cuerpo: '<p>Somos <b>HETNA CNC</b>, el marketplace mexicano 100% especializado en CNC: máquinas, corte láser y plasma, herramientas, refacciones y servicios, con talleres y fabricantes de todo México comprando cada día.</p>' +
        '<ul><li><b>Sin abrir oficina para empezar:</b> publican sus productos y nosotros les ayudamos con las fichas y las preguntas de los compradores.</li>' +
        '<li><b>Envían puerta a puerta con impuestos pagados (DDP)</b> y <b>les pagamos por PayPal</b>. Sus productos salen marcados «De importación» con su país y tiempo de entrega.</li>' +
        '<li><b>Publicar es gratis y pagan 1 % por venta sus primeros meses</b> (después 5 %, también en máquinas). Sin mensualidad.</li>' +
        '<li>Reciben <b>solicitudes de cotización y licitaciones</b> de talleres mexicanos que buscan justo lo que fabrican.</li></ul>' +
        '<p>Si ya tienen distribuidor en México, también puede publicar con nosotros.</p>' +
        boton(liga('/talleres/unete', r, 1), 'Abrir mi tienda gratis'),
    }),
    2: (r) => ({
      asunto: 'Compradores CNC en México, ' + r.empresa,
      cuerpo: '<p>Retomo mi correo: los talleres de HETNA piden cada semana máquinas, husillos, servos, fresas y refacciones de láser. Si quieren llegar a ellos pagando sólo 1 % por venta sus primeros meses (después 5 %), su tienda es gratis.</p>' +
        '<p>Respondan este correo y les ayudamos a subir sus primeros productos.</p>' +
        boton(liga('/talleres/unete', r, 2), 'Ver cómo funciona'),
    }),
  },
};

// Distribuidores, importadores y fabricantes de MÁQUINAS CNC (catálogo de maquinaria,
// 29 nov 2026): invitación a publicar sus máquinas. Sólo sale cuando el catálogo ya tiene
// máquinas publicadas (lo lee de /api/pub/maquinas-resumen); si no, reciben los correos
// de vendedor de siempre. Se miden con utm_campaign=vendedor_p1m…
const ES_MAQUINARIA = /distribu|importad|venta de maquinaria|maquinaria cnc|venta de (router|laser|láser|plasma|cnc|equipo)|fabricante de (router|laser|láser|plasma|maquinas|máquinas)|equipos? (laser|láser|cnc|industrial)/i;
const DISTRIBUIDOR = {
  1: (r) => ({
    asunto: r.empresa + ': publiquen sus máquinas CNC frente a talleres de todo México',
    cuerpo: '<p>Soy Vladímir Rivera, de HETNA CNC. En hetnacnc.com tenemos talleres de corte láser, router y plasma de todo México que cotizan, venden y buscan crecer su equipo.</p>' +
      '<p>Abrimos el <b>catálogo de maquinaria CNC de HETNA</b>: cada máquina con ficha técnica completa, filtros y comparador, como en Mercado Libre pero sólo para el mundo CNC. Los talleres compran en línea con pago protegido o les piden cotización directo a ustedes.</p>' +
      '<p>Publicar es <b>gratis</b>. Sólo pagan comisión cuando venden en línea: <b>1 % sus primeros meses</b> y después 5 %. Las solicitudes de cotización les llegan sin costo.</p>' +
      boton(liga('/maquinas', r, 1), 'Ver el catálogo') +
      '<p>Para darse de alta como vendedor y subir sus máquinas (una por una o todas con una plantilla de Excel): <a href="' + liga('/maquinas/vender', r, 1) + '">hetnacnc.com/mx/maquinas/vender</a>. Si prefieren, mándenme su lista de precios o catálogo y les ayudamos a subirlo.</p>',
  }),
  2: (r) => ({
    asunto: '¿Les ayudamos a subir su catálogo, ' + r.empresa + '?',
    cuerpo: '<p>Les escribí hace unos días sobre el catálogo de maquinaria de HETNA. Si ya tienen su lista de precios en Excel, la plantilla de HETNA tiene una hoja por tipo de máquina (láser, router, plasma, impresoras 3D, refacciones) y listas para elegir cada dato.</p>' +
      '<p>Si el modelo ya está publicado por otro vendedor, sólo ponen su precio, entrega y garantía, y aparecen juntos para que el cliente compare.</p>' +
      boton(liga('/maquinas/vender', r, 2), 'Publicar mis máquinas'),
  }),
  3: (r) => ({
    asunto: 'Último aviso: catálogo de maquinaria CNC de HETNA',
    cuerpo: '<p>No quiero llenar su bandeja, así que éste es el último correo por ahora. El catálogo sigue abierto para distribuidores y fabricantes, y también los talleres que fabrican sus propias máquinas pueden publicarlas con la etiqueta «Fabricado en México».</p>' +
      boton(liga('/maquinas/vender', r, 3), 'Ver cómo funciona'),
  }),
};

// Talleres de servicio en México (corte láser, router, plasma, maquinado):
// muchos pagan por cada contacto en sitios de solicitudes aunque el cliente no
// conteste. A ellos les hablamos de las LICITACIONES de HETNA: les llegan los
// trabajos de su zona, cotizan sólo lo que les conviene, sin pagar por contacto
// (pedido de Vlado, 24 nov 2026). Desde el 13 dic 2026 los trabajos ganados pagan
// 1% los primeros 3 meses y luego 5% (términos de vendedores, cláusula 8). Se enlaza la página
// "<servicio> en <estado>" (storefront: talleres/en/[ciudad]/[servicio]) para
// que vean cómo los encuentran los clientes. Sustituye los correos 1 a 4 de
// vendedor; desde el 5 siguen las novedades.
const SERVICIOS_TALLER = [
  { patron: /l[aá]ser/i, nombre: 'corte láser', slug: 'corte-laser' },
  { patron: /plasma/i, nombre: 'corte plasma', slug: 'corte-plasma' },
  { patron: /router|carpinter|\bmdf\b/i, nombre: 'router CNC', slug: 'router-cnc' },
  { patron: /maquin|mecaniz|torno|fresad/i, nombre: 'maquinado CNC', slug: 'maquinado-cnc' },
];
// Estados con página "Talleres CNC en <estado>" (storefront lib/seo/guias.ts CIUDADES)
const ESTADOS_PAGINA = ['Ciudad de México', 'Jalisco', 'Nuevo León', 'Puebla', 'Querétaro', 'Tlaxcala', 'Estado de México', 'Guanajuato', 'Aguascalientes', 'San Luis Potosí', 'Coahuila', 'Chihuahua', 'Baja California', 'Sonora', 'Michoacán', 'Veracruz', 'Yucatán', 'Quintana Roo', 'Sinaloa', 'Hidalgo'];
const sinAcentos = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const ALIAS_ESTADO = { cdmx: 'Ciudad de México', df: 'Ciudad de México', 'distrito federal': 'Ciudad de México', edomex: 'Estado de México', mexico: 'Estado de México', guadalajara: 'Jalisco', zapopan: 'Jalisco', monterrey: 'Nuevo León', toluca: 'Estado de México', leon: 'Guanajuato', saltillo: 'Coahuila', tijuana: 'Baja California', merida: 'Yucatán', apizaco: 'Tlaxcala' };
function estadoDe(r) {
  for (const v of [r.region, r.ciudad]) {
    const n = sinAcentos(v);
    if (!n) continue;
    const e = ESTADOS_PAGINA.find((x) => sinAcentos(x) === n) || ALIAS_ESTADO[n];
    if (e) return e;
  }
  return '';
}
const slugEstado = (e) => sinAcentos(e).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
function servicioTaller(r) {
  if (!/^taller/i.test(String(r.tipo || '')) && r.tipo !== 'Servicios CNC') return null;
  if (r.pais && !/m[eé]xico/i.test(r.pais)) return null;
  const texto = (r.productos_servicios || '') + ' ' + (r.segmento || '') + ' ' + (r.empresa || '');
  return SERVICIOS_TALLER.find((x) => x.patron.test(texto)) || null;
}
function paginaZona(r, s) {
  const e = estadoDe(r);
  return e ? { ruta: '/talleres/en/' + slugEstado(e) + '/' + s.slug, texto: s.nombre.charAt(0).toUpperCase() + s.nombre.slice(1) + ' en ' + e, estado: e } : null;
}
const TALLER_SERVICIO = {
  1: (r, s) => {
    const z = paginaZona(r, s);
    return {
      asunto: r.empresa + ': trabajos de ' + s.nombre + (z ? ' en ' + z.estado : ' de su zona') + ' sin pagar por contacto',
      cuerpo: '<p>Muchos talleres de ' + s.nombre + ' pagan por cada contacto en sitios de solicitudes, aunque el cliente nunca conteste.</p>' +
        '<p>En <b>HETNA CNC</b> es distinto: el cliente publica su trabajo (archivo, material, medidas y cantidad) y la licitación les llega a los talleres de su zona. <b>Ustedes cotizan sólo lo que les conviene, sin pagar por el contacto.</b> Sólo si ganan un trabajo pagan 1% sus primeros 3 meses (6 si son fundadores) y después 5%, más la comisión de cobro de Mercado Pago, PayPal o Stripe.</p>' +
        '<ul><li>Registrar su taller es gratis.</li>' +
        '<li>El cliente compara propuestas, elige y paga dentro de HETNA; ustedes facturan directo a su cliente.</li>' +
        '<li>Su taller aparece en las páginas de ' + s.nombre + ' de su estado, donde llegan los clientes que buscan en Google.</li></ul>' +
        boton(liga('/talleres/unete', r, 1), 'Quiero recibir licitaciones') +
        (z ? '<p>Así ven los clientes a los talleres de su estado: <a href="' + liga(z.ruta, r, 1) + '">' + esc(z.texto) + '</a>.</p>' : ''),
    };
  },
  2: (r, s) => ({
    asunto: '¿Cuánto les cuesta cada cliente, ' + r.empresa + '?',
    cuerpo: '<p>Les escribí hace unos días. Una cuenta rápida: si pagan por cada solicitud y cierran una de cada cinco, cada cliente les cuesta cinco contactos pagados.</p>' +
      '<p>En HETNA no pagan por contacto: sólo pagan cuando ganan un trabajo (1% sus primeros 3 meses, o 6 si son fundadores; después 5%, más la comisión de cobro de Mercado Pago, PayPal o Stripe). Y para cotizar más rápido está el <b>Cotizador HETNA</b>, que tiene plan gratis.</p>' +
      boton(liga('/talleres/unete', r, 2), 'Registrar mi taller gratis'),
  }),
  3: (r, s) => {
    const z = paginaZona(r, s);
    return {
      asunto: 'Último correo: licitaciones de ' + s.nombre + (z ? ' en ' + z.estado : ''),
      cuerpo: '<p>No quiero llenar su bandeja, así que éste es el último correo por ahora.</p>' +
        '<p>Los trabajos que publican los clientes se ven aquí: <a href="' + liga('/trabajos', r, 3) + '">trabajos abiertos en HETNA</a>. Si quieren recibirlos y cotizar sin pagar por contacto, registren su taller:</p>' +
        boton(liga('/talleres/unete', r, 3), 'Quiero recibir licitaciones') +
        '<p>Si prefieren platicarlo, respondan este correo.</p>',
    };
  },
  4: (r, s) => ({
    asunto: r.empresa + ', ¿lo retomamos?',
    cuerpo: '<p>Hace un par de meses les contamos de las licitaciones de HETNA CNC. Desde entonces se han sumado más clientes que buscan ' + s.nombre + '.</p>' +
      '<p>Registrarse sigue siendo gratis y no pagan por contacto: ustedes cotizan sólo lo que les conviene y pagan una comisión baja sólo si ganan el trabajo.</p>' +
      boton(liga('/talleres/unete', r, 4), 'Registrar mi taller gratis'),
  }),
};

// Encuesta de un clic (desde el correo 3, en español)
const MOTIVOS = [
  ['ya_vendo', 'Ya vendo en otro lado'],
  ['sin_tiempo', 'Ahorita no tengo tiempo'],
  ['no_entiendo', 'No entiendo cómo funciona'],
  ['comision', 'La comisión'],
  ['no_confio', 'No conozco la plataforma'],
  ['no_aplica', 'No es para mi negocio'],
  ['baja', 'No me interesa'],
];
function encuesta(r) {
  const base = OPINION + '?id=' + encodeURIComponent(r.id) + '&t=' + encodeURIComponent(r.token || '') + '&r=';
  return '<div style="margin:20px 0;padding:12px 14px;border:1px solid #e5e7eb;border-radius:8px;background:#f9fafb;font-size:13px">' +
    '<b>¿No es para ustedes?</b> Cuéntennos por qué en un clic; nos ayuda a mejorar:<br>' +
    MOTIVOS.map((m) => '<a href="' + base + m[0] + '" style="color:#c2410c">' + m[1] + '</a>').join(' · ') + '</div>';
}

// 1) Quién toca hoy
const filas = $input.all().map((i) => i.json);
const candidatos = [];
for (const r of filas) {
  const estatus = String(r.estatus || '').trim().toUpperCase() || 'NUEVO';
  const email = String(r.email || '').trim().toLowerCase();
  if (!r.id || !email || NO_TOCAR.includes(estatus)) continue;
  const paso = Number(r.paso || 0);
  const prox = String(r.proximo_contacto || '').slice(0, 10);
  let siguiente;
  if (estatus === 'FINALIZADO') {
    // Terminaron la secuencia vieja: a los 30 días de su último correo pasan a las novedades
    const ult = String(r.ultimo_contacto || '').slice(0, 10);
    if (paso < 4 || (ult && ult > masDias(-MENSUAL))) continue;
    siguiente = paso + 1;
  } else {
    if (estatus !== 'NUEVO' && prox && prox > HOY) continue;
    if (estatus === 'NUEVO' && paso === 0) siguiente = 1;
    else if (estatus === 'CONTACTADO' && (paso === 1 || paso === 2)) siguiente = paso + 1;
    else if (estatus === 'PAUSA' && paso >= 3) siguiente = paso + 1;
    else continue;
  }
  candidatos.push({ r, email, siguiente });
}

// Primero las solicitudes del Cazador (son recientes y se enfrían rápido), luego
// los seguimientos 2 y 3 (no dejar secuencias a medias), luego los nuevos, al
// final las novedades mensuales; y dentro de cada grupo, México primero.
const orden = (c) => (c.r.segmento === 'solicitud' && c.siguiente <= 2 ? -1 : c.siguiente === 2 || c.siguiente === 3 ? 0 : c.siguiente === 1 ? 1 : 2);
candidatos.sort((a, b) => orden(a) - orden(b) || (b.r.pais === 'México') - (a.r.pais === 'México'));

// 2) Arma los correos sin repetir destinatario en el mismo día
const yaHoy = new Set();
const salida = [];
for (const c of candidatos) {
  if (salida.length >= LIMITE) break;
  if (yaHoy.has(c.email)) continue;
  yaHoy.add(c.email);
  const r = c.r;
  const idioma = T[r.idioma] ? r.idioma : 'es';
  const t = T[idioma];
  const seg = segmento(r.tipo);
  const empresa = String(r.empresa || '').trim() || r.dominio;
  const paso = c.siguiente;
  let plantilla;
  if (paso >= 5) {
    const lista = NOVEDADES[seg] || NOVEDADES.vendedor;
    const datos = { ...r, empresa, _paso: paso, _v: '' };
    plantilla = idioma === 'es' ? lista[(paso - 5) % lista.length](datos) : t[seg][4](datos);
  } else {
    const otras = idioma === 'es' && VARIANTES[seg] && VARIANTES[seg][paso] ? VARIANTES[seg][paso] : [];
    // Plan "primeros 100 talleres" (27 nov 2026): a los talleres (segmento vendedor) sólo
    // les sale la versión B, la que mejor respuesta tuvo en las pruebas A/B/C.
    const v = otras.length ? (seg === 'vendedor' ? 1 : variante(r.id, otras.length + 1)) : 0;
    const datos = { ...r, empresa, _v: otras.length ? 'abc'.charAt(v) : '' };
    plantilla = v === 0 ? t[seg][paso](datos) : otras[v - 1](datos);
  }
  if (r.tipo === 'Proveedor extranjero' && EXPORTADOR[idioma] && EXPORTADOR[idioma][paso]) plantilla = EXPORTADOR[idioma][paso]({ ...r, empresa, _v: 'x' });
  const sTaller = idioma === 'es' && seg === 'vendedor' && TALLER_SERVICIO[paso] ? servicioTaller(r) : null;
  if (sTaller) plantilla = TALLER_SERVICIO[paso]({ ...r, empresa, _v: 'l' }, sTaller);
  if (idioma === 'es' && r.segmento === 'solicitud' && SOLICITUD[paso]) plantilla = SOLICITUD[paso]({ ...r, empresa, _v: 's' });
  if (idioma === 'es' && seg === 'vendedor' && maquinasPublicadas > 0 && DISTRIBUIDOR[paso] && ES_MAQUINARIA.test((r.productos_servicios || '') + ' ' + (r.segmento || '') + ' ' + (r.empresa || ''))) plantilla = DISTRIBUIDOR[paso]({ ...r, empresa, _v: 'm' });
  if (idioma === 'es' && paso >= 3) plantilla = { asunto: plantilla.asunto, cuerpo: plantilla.cuerpo + encuesta(r) };
  const urlBaja = BAJA + '?id=' + encodeURIComponent(r.id) + '&t=' + encodeURIComponent(r.token || '');
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.5;color:#111827;max-width:600px">' +
    '<p>' + t.hola(esc(empresa)) + '</p>' + plantilla.cuerpo + '<p>' + t.firma + '</p>' +
    '<hr style="border:none;border-top:1px solid #e5e7eb;margin:24px 0"><p style="font-size:12px;color:#6b7280">' + t.pie(urlBaja) + '<br>' + DOMICILIO + '</p></div>';
  salida.push({
    json: {
      id: r.id,
      email: c.email,
      asunto: plantilla.asunto,
      html,
      paso: String(c.siguiente),
      estatus: paso >= 3 ? 'PAUSA' : 'CONTACTADO',
      ultimo_contacto: HOY,
      proximo_contacto: masDias(paso >= 4 ? MENSUAL : ESPERA[paso]),
      notas: String(r.notas || ''),
    },
  });
}
return salida;
