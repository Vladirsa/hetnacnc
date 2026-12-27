// Común a los nodos Code del flujo «Prospectos HETNA - Contacto directo
// (WhatsApp y llamadas)». generar_flujo.py lo pega al inicio de cada nodo.
// Plan "primeros 100 talleres pagando el Cotizador" (27 nov 2026), etapa 2.
const NL = String.fromCharCode(10);
const ZONA = 'America/Mexico_City';
const BASE = 'https://n8n.hetnacnc.com/webhook/hetna-contacto';
const SITIO = 'https://hetnacnc.com';
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Fecha y hora de México sin depender del reloj del servidor
const AHORA = new Date().toLocaleString('sv-SE', { timeZone: ZONA }); // "AAAA-MM-DD HH:MM:SS"
const HOY = AHORA.slice(0, 10);
const DIA_SEMANA = new Date(HOY + 'T12:00:00Z').getUTCDay(); // 0 domingo … 6 sábado
const diasDesde = (f) => Math.round((Date.parse(HOY + 'T12:00:00Z') - Date.parse(f + 'T12:00:00Z')) / 86400000);
const corta = (f) => (f && f.length >= 10 ? f.slice(8, 10) + '/' + f.slice(5, 7) : '');
// Lunes de esta semana (AAAA-MM-DD)
const LUNES = new Date(Date.parse(HOY + 'T12:00:00Z') - ((DIA_SEMANA + 6) % 7) * 86400000).toISOString().slice(0, 10);

// Firma de la liga de cada ficha. La sal sólo vive en n8n (no está en el repo),
// así nadie puede abrir ni anotar una ficha adivinando la liga.
function firma(id) {
  const s = String(id) + '|' + String($env.MEDUSA_ADMIN_SECRET_KEY || 'hetna-contacto-directo');
  let out = '';
  for (const semilla of [2166136261, 40503, 2654435761, 97531]) {
    let h = semilla >>> 0;
    for (let i = 0; i < s.length; i++) {
      h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
      h = (h ^ (h >>> 13)) >>> 0;
    }
    out += ('0000000' + h.toString(16)).slice(-8);
  }
  return out;
}
const ligaFicha = (id) => BASE + '?id=' + encodeURIComponent(id) + '&t=' + firma(id);

// Teléfono de México para wa.me (52 + 10 dígitos); '' si no lo parece.
// La hoja guarda a veces dos números ("222 123 4567 / 222 765 4321"): va el primero.
function numeroMx(v) {
  const primero = String(v == null ? '' : v).split(/[\/,;]| y | o /)[0];
  let d = primero.replace(/[^0-9]/g, '');
  if (d.length === 13 && d.startsWith('521')) d = '52' + d.slice(3);
  if (d.length === 12 && d.startsWith('01')) d = d.slice(2);
  if (d.length === 12 && d.startsWith('52')) return d;
  if (d.length === 10 && !d.startsWith('1') && !d.startsWith('0')) return '52' + d;
  return '';
}
const bonito = (n) => (n ? n.slice(2, 5) + ' ' + n.slice(5, 8) + ' ' + n.slice(8) : '');
const esMexico = (r) => {
  const p = String(r.pais || '').toLowerCase();
  return !p || p.indexOf('xico') >= 0 || p === 'mx';
};

// Lo que el contacto directo deja anotado en "notas" (separado por " | ").
// El resumen del lunes cuenta estas marcas; no cambies el texto sin cambiarlo allá.
const MARCAS = {
  wa: 'WhatsApp enviado el',
  llamada: 'Llamada contestada el',
  sin_respuesta: 'Llamada sin respuesta el',
  interesado: 'Le interesa (contacto directo) el',
  liga: 'Le mandé la liga de la app el',
  registrado: 'Se registró en la app el',
  no_interesa: 'No le interesa (contacto directo) el',
  no_contactar: 'Pidió no ser contactado el',
  numero_malo: 'Número equivocado el',
};
// Dijo que no por ahora: descansa hasta la fecha que sigue y vuelve UNA vez con el directorio gratis
const MARCA_OTRA = 'Ofrecer otra herramienta';
const DESCANSO = 45; // días
const masDias = (n) => new Date(Date.parse(HOY + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
const esFecha = (f) => /^20[0-9]{2}-[0-9]{2}-[0-9]{2}$/.test(f);
// Todas las fechas (AAAA-MM-DD) que siguen a una marca
function fechasDe(notas, marca) {
  const out = [];
  const n = String(notas || '');
  let i = n.indexOf(marca);
  while (i >= 0) {
    const f = n.slice(i + marca.length).trim().slice(0, 10);
    if (esFecha(f)) out.push(f);
    i = n.indexOf(marca, i + marca.length);
  }
  return out;
}
const ultima = (notas, marca) => fechasDe(notas, marca).sort().pop() || '';
const tiene = (notas, marca) => String(notas || '').indexOf(marca) >= 0;
const clicCorreo = (notas) => ultima(notas, 'Abrió una liga del correo el');

// Nombre para saludar: sin "S.A. de C.V." ni colas largas. Si lo que hay es el título
// de una página ("Home", "Servicio de corte láser...") mejor no se usa: '' y el mensaje
// dice "su taller" / "su empresa".
const NOMBRES_GENERICOS = ['home', 'inicio', 'homepage', 'pagina de inicio', 'pagina principal', 'bienvenidos', 'welcome', 'index', 'contacto', 'nosotros', 'untitled'];
function nombreCorto(e) {
  let s = String(e || '').trim();
  s = s.replace(/[,.]?\s*(s\.?\s?a\.?\s?(p\.?\s?i\.?\s?)?de\s?c\.?\s?v\.?|s\.?\s?de\s?r\.?\s?l\.?(\s?de\s?c\.?\s?v\.?)?|s\.?\s?a\.?\s?s\.?|s\.?\s?c\.?)\s*\.?\s*$/i, '');
  s = s.split(' | ')[0].split(' - ')[0].split(' – ')[0].split(': ')[0].split(' (')[0].trim();
  if (s.length > 30 && s.indexOf(', ') > 0) s = s.split(', ')[0].trim();
  const llano = s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
  if (NOMBRES_GENERICOS.indexOf(llano) >= 0 || /^(servicios? de|venta de|fabricacion de|taller de|maquinados industriales|corte (laser|cnc))\b/.test(llano)) return '';
  if (s.length > 42) s = s.slice(0, 42).replace(/\s+\S*$/, '').trim();
  return s;
}

// A qué se dedica cada prospecto, para ofrecerle lo que le sirve (Vladimir, 28 nov
// 2026: "a una escuela de cursos no le ofrezcas el cotizador, ofrécele vender sus
// cursos"). Sale del tipo de la hoja y de lo que dice que vende o hace.
const sinAcento = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
function perfilDe(r) {
  const tipo = sinAcento(r.tipo);
  const hace = sinAcento([r.empresa, r.productos_servicios, r.segmento].join(' '));
  const maquinas = /router|laser|plasma|torno|fresad|maquinad|corte cnc|grabad|impresion 3d|centro de maquinado/.test(hace);
  if (tipo.indexOf('comprador') >= 0) return 'fabricar';
  if (tipo.indexOf('instructor') >= 0 || tipo.indexOf('capacit') >= 0 || /\bcursos?\b|capacitacion|diplomado|academia|clases de|aprende/.test(hace)) return 'cursos';
  if (tipo.indexOf('proveedor') >= 0 || tipo.indexOf('distribuid') >= 0) return 'tienda';
  if (/venta de (maquinaria|maquinas|equipo|herramient|refacci)|maquinaria cnc|distribuidor|refacciones|consumibles|insumos|herramientas de corte|fresas para|cortadores|licencias|software|importador|comercializ/.test(hace) && !/servicio de (corte|maquinado|grabado)|maquila/.test(hace)) return 'tienda';
  if (/diseno cad|disenador|programacion cam|programador cam|modelado 3d|dibujo tecnico/.test(hace) && !maquinas) return 'diseno';
  return 'cotizador';
}
const NOMBRE_PERFIL = { cotizador: 'Taller: app para cotizar', cursos: 'Cursos: vender sus cursos', tienda: 'Proveedor: vender en la tienda', diseno: 'Diseño CAD/CAM: ofrecer sus servicios', fabricar: 'Cliente: fabricar sus piezas' };
const liga = (ruta, perfil) => SITIO + '/mx' + ruta + (ruta.indexOf('?') >= 0 ? '&' : '?') + 'utm_source=whatsapp&utm_campaign=primeros100_' + perfil;
const LIGAS = {
  cotizador: () => liga('/cotizador', 'cotizador'),
  cursos: () => liga('/servicios/aprendizaje-cnc', 'cursos') + '#ensena',
  tienda: () => liga('/talleres/unete', 'tienda'),
  diseno: () => liga('/talleres/unete', 'diseno'),
  fabricar: () => liga('/cotizar', 'fabricar'),
};

// Mensajes de WhatsApp según el perfil. Varias versiones del primero (según el id)
// para que no salgan 25 textos idénticos el mismo día: WhatsApp castiga los envíos en serie.
function mensajes(r) {
  const emp = nombreCorto(r.empresa) || 'su empresa';
  const ciudad = String(r.ciudad || r.region || '').trim();
  const deCiudad = ciudad ? ' de ' + ciudad : '';
  const enCiudad = ciudad ? ' en ' + ciudad : '';
  let h = 0;
  const id = String(r.id || '');
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) % 100003;
  const perfil = perfilDe(r);
  const url = LIGAS[perfil]();
  const yo = 'Soy Vladimir, de HetNa CnC';

  // Qué se le ofrece a cada perfil
  const P = {
    cotizador: {
      primeros: [
        'Hola, buen día. ' + yo + '. Encontré ' + emp + ' buscando talleres de CNC' + enCiudad + '. Hicimos una app para cotizar trabajos en 2 minutos con tus costos reales y mandar el PDF por WhatsApp; además te llegan solicitudes de clientes de tu zona. Es gratis para empezar. ¿Te mando la liga para que la pruebes?',
        'Hola, ¿qué tal? Te saluda Vladimir, de HetNa CnC. Vi el trabajo de ' + emp + ' y quería preguntarte: ¿cómo cotizan hoy sus trabajos? Nosotros hicimos una app que saca el precio en 2 minutos con tus costos reales, manda el PDF por WhatsApp y te pasa solicitudes de clientes de tu zona. Empezar es gratis. Si te interesa, te mando la liga para que la pruebes.',
        'Buen día. ' + yo + '. Estoy invitando a talleres' + deCiudad + ' a probar nuestra app para cotizar: pones tus costos una vez y cada cotización sale en 2 minutos, en PDF y por WhatsApp. Además recibes solicitudes de clientes de tu zona. Es gratis para empezar. ¿Te mando la liga para que la pruebes?',
      ],
      tema: 'nuestra app para cotizar trabajos de CNC en 2 minutos, con tus costos reales y el PDF por WhatsApp',
      liga: '¡Gracias por contestar! Aquí puedes entrar gratis: ' + url + NL + 'Tienes 14 días con todo abierto. Al entrar, la app te guía para poner tu máquina y tus costos. Si te atoras en algo, escríbeme por aquí y te ayudo.',
      ayuda: 'Hola, soy Vladimir, de HetNa CnC. ¿Pudiste entrar a la app? Si te atoraste al poner tu máquina, tus materiales o tus costos, dime y te ayudo por aquí.',
      guion: 'Hicimos una app para que los talleres coticen en 2 minutos con sus costos reales y manden el PDF por WhatsApp. Además le llegan solicitudes de clientes de su zona. Empezar es gratis.',
      objeciones: [
        '"Está caro": Empezar es gratis, con 5 cotizaciones al mes. El plan Taller cuesta $299 al mes; con un trabajo que gane por contestar más rápido ya se pagó.',
        '"Ya uso Excel": Perfecto, entonces ya tiene sus costos. Los pone una vez en la app y desde ahí cada cotización sale en 2 minutos con su PDF.',
        '"No tengo tiempo": Le mando la liga y la prueba cuando pueda; la app le va diciendo qué poner. Si se atora, me escribe.',
      ],
      pasos: ['Entra con la liga y crea su cuenta: tiene 14 días con todo abierto.', 'El arranque guiado le pide su máquina y dos materiales; la app pone costos típicos y él los ajusta.', 'Cotiza una pieza suya de verdad y manda el PDF con su logo por WhatsApp.', 'En "Solicitudes" ve los trabajos de clientes de su zona.'],
    },
    cursos: {
      primeros: [
        'Hola, buen día. ' + yo + ', una plataforma de CNC para talleres y fabricantes de todo México. Vi los cursos de ' + emp + ' y quería invitarlos a publicarlos en la Academia HETNA: es gratis publicar, llegan a talleres y operadores que buscan aprender, y cada venta les cae en su saldo. ¿Te mando la liga para que lo veas?',
        'Hola, ¿qué tal? Te saluda Vladimir, de HetNa CnC. Estamos armando la Academia de CNC más completa de México y me gustaría que ' + emp + ' publicara ahí sus cursos. Publicar no cuesta; ustedes ponen el precio y cobran cada venta. ¿Te paso la información?',
      ],
      tema: 'publicar sus cursos en la Academia HETNA y venderlos a talleres y operadores de CNC',
      liga: '¡Gracias por contestar! Aquí está la información para publicar sus cursos: ' + url + NL + 'Publicar es gratis: suben sus lecciones en video, ponen su precio y pueden dejar lecciones de muestra gratis. Cada venta les cae en su saldo. Si tienen dudas para subirlos, escríbeme por aquí.',
      ayuda: 'Hola, soy Vladimir, de HetNa CnC. ¿Pudieron ver cómo publicar sus cursos en la Academia HETNA? Si les ayudo con algo para subir el primero, dime por aquí.',
      guion: 'Tenemos una Academia de CNC donde las escuelas e instructores publican sus cursos y los venden a talleres y operadores de todo México. Publicar es gratis, ustedes ponen el precio y cobran cada venta.',
      objeciones: [
        '"Ya los vendemos en nuestra página": Perfecto, HETNA es un canal más: llegan a talleres que no los conocen y siguen vendiendo en su página.',
        '"¿Cuánto cobran?": Publicar es gratis; la comisión por venta viene en los términos para vendedores. Los cursos gratis no pagan comisión.',
        '"No tenemos cursos grabados": Pueden empezar con uno corto; también pueden dejar lecciones de muestra gratis para atraer alumnos.',
      ],
      pasos: ['Entra con la liga y crea su cuenta de vendedor.', 'Sube su curso por secciones, con sus lecciones en video.', 'Pone su precio y marca algunas lecciones de muestra gratis.', 'Cada venta le cae en su saldo de HETNA.'],
    },
    tienda: {
      primeros: [
        'Hola, buen día. ' + yo + ', una plataforma mexicana de CNC donde talleres y fabricantes compran máquinas, herramientas y consumibles. Vi lo que vende ' + emp + ' y me gustaría invitarlos a abrir su tienda en HETNA: publicar es gratis y sólo pagan una comisión cuando venden. ¿Te mando la liga para que lo veas?',
        'Hola, ¿qué tal? Te saluda Vladimir, de HetNa CnC. Tenemos una red de talleres CNC en todo México que compran equipo y consumibles, y quería invitar a ' + emp + ' a vender ahí sus productos. Publicar no cuesta; el cobro y los envíos se hacen desde la plataforma. ¿Te paso la información?',
      ],
      tema: 'abrir su tienda en HETNA para vender sus productos a talleres de CNC de todo México',
      liga: '¡Gracias por contestar! Aquí pueden abrir su tienda: ' + url + NL + 'Publicar es gratis y sólo pagan comisión cuando venden. El cobro es dentro de HETNA y pueden mandar con Envíos HETNA. Si tienen dudas para subir sus productos, escríbeme por aquí.',
      ayuda: 'Hola, soy Vladimir, de HetNa CnC. ¿Pudieron abrir su tienda en HETNA? Si les ayudo a subir sus primeros productos, dime por aquí.',
      guion: 'Tenemos una plataforma de CNC donde talleres y fabricantes de todo México compran máquinas, herramientas y consumibles. Los invito a abrir su tienda: publicar es gratis y sólo pagan una comisión cuando venden.',
      objeciones: [
        '"Ya vendemos en Mercado Libre": HETNA cobra menos comisión y todos los que entran buscan cosas de CNC.',
        '"¿Cuánto cobran?": Publicar es gratis; la comisión por venta está en la lista de precios (más baja en máquinas CNC).',
        '"No tenemos tiempo de subir todo": Pueden empezar con sus 10 productos más vendidos.',
      ],
      pasos: ['Entra con la liga y crea su cuenta de vendedor.', 'Sube sus primeros productos con foto, precio y existencias.', 'Conecta cómo quiere cobrar y elige si manda con Envíos HETNA.', 'Cada venta le llega a su panel.'],
    },
    diseno: {
      primeros: [
        'Hola, buen día. ' + yo + ', una plataforma de CNC que conecta clientes con talleres y diseñadores. Vi el trabajo de ' + emp + ' y me gustaría invitarlos a ofrecer ahí sus servicios de diseño CAD / programación CAM: los clientes les piden cotización directa. Registrarse es gratis. ¿Te mando la liga?',
      ],
      tema: 'ofrecer sus servicios de diseño CAD y programación CAM a clientes y talleres de CNC',
      liga: '¡Gracias por contestar! Aquí pueden registrarse: ' + url + NL + 'Es gratis: publican sus servicios con un precio "desde" y los clientes les piden cotización. Si tienen dudas, escríbeme por aquí.',
      ayuda: 'Hola, soy Vladimir, de HetNa CnC. ¿Pudieron registrarse para ofrecer sus servicios de diseño en HETNA? Si les ayudo con algo, dime por aquí.',
      guion: 'Tenemos una plataforma que conecta clientes con talleres y diseñadores de CNC. Los invito a ofrecer sus servicios de diseño CAD y programación CAM: los clientes les piden cotización directa y registrarse es gratis.',
      objeciones: [
        '"No tenemos máquinas": No hace falta; los diseñadores y programadores CAM son parte de la red.',
        '"¿Cuánto cobran?": Registrarse es gratis; las comisiones vienen en la lista de precios.',
      ],
      pasos: ['Entra con la liga y crea su cuenta.', 'Publica sus servicios con un precio "desde" y ejemplos de su trabajo.', 'Los clientes le piden cotización y él responde desde su panel.'],
    },
    fabricar: {
      primeros: [
        'Hola, buen día. ' + yo + ', una plataforma de CNC que conecta empresas con talleres de corte, maquinado y láser de todo México. Si ' + emp + ' necesita fabricar piezas, puede pedir cotización en 2 minutos y recibir propuestas de varios talleres. ¿Te mando la liga?',
      ],
      tema: 'pedir cotización de sus piezas a talleres de CNC de todo México',
      liga: '¡Gracias por contestar! Aquí pueden pedir su cotización: ' + url + NL + 'Suben su archivo o medidas, material y cantidad, y les llegan propuestas de talleres. El pago queda protegido dentro de HETNA. Si tienen dudas, escríbeme por aquí.',
      ayuda: 'Hola, soy Vladimir, de HetNa CnC. ¿Pudieron pedir su cotización en HETNA? Si les ayudo con algo, dime por aquí.',
      guion: 'Tenemos una plataforma que conecta empresas con talleres de corte, maquinado y láser de todo México. Si necesitan fabricar piezas, piden cotización en 2 minutos y reciben propuestas de varios talleres.',
      objeciones: ['"Ya tenemos proveedor": Pueden comparar precio y tiempos sin compromiso.'],
      pasos: ['Entra con la liga.', 'Sube su archivo o medidas, material y cantidad.', 'Recibe propuestas de talleres y elige.'],
    },
  }[perfil];

  const conCorreo = 'Hola, buen día. ' + yo + '. Hace unos días le mandé un correo a ' + emp + ' sobre ' + P.tema + '. Te escribo por aquí porque es más fácil: ¿te mando la liga para que lo veas? Es gratis para empezar.';
  // El primer mensaje cambia según lo que ya pasó con el correo
  const est = String(r.estatus || '').trim().toUpperCase();
  const yaLeLlego = ['CONTACTADO', 'PAUSA', 'FINALIZADO'].indexOf(est) >= 0 && Number(r.paso || 0) >= 1;
  let primero = P.primeros[h % P.primeros.length];
  if (est === 'REGISTRADO') primero = 'Hola, soy Vladimir, de HetNa CnC. Vi que ya te registraste en HETNA, ¡gracias! ¿Te ayudo a dejar lista tu cuenta? Dime en qué te atoras y te ayudo por aquí.';
  else if (est === 'RESPONDIO' || clicCorreo(r.notas)) primero = 'Hola, buen día. ' + yo + '. Vi que ' + (est === 'RESPONDIO' ? 'respondiste' : 'abriste') + ' el correo que te mandé sobre ' + P.tema + '. ¿Te quedó alguna duda? Con gusto te la resuelvo por aquí.';
  else if (yaLeLlego) primero = conCorreo;
  // Ya dijo que no una vez y pasó su descanso: se le ofrece otra cosa, no la app
  const otra = ultima(r.notas, MARCA_OTRA);
  if (otra && otra <= HOY) {
    primero = 'Hola, buen día. ' + yo + '. Hace unas semanas te escribí y no quiero quitarte tiempo. Te comparto algo gratis: ' + (perfil === 'cotizador' || perfil === 'diseno'
      ? 'registra ' + (nombreCorto(r.empresa) || 'tu taller') + ' en el directorio de talleres de HETNA y te llegan por correo solicitudes de clientes: ' + SITIO + '/mx/talleres#para-talleres'
      : 'el foro de CNC, para resolver dudas y compartir trabajos: ' + SITIO + '/mx/foro-cnc') + NL + 'Si no te interesa, dime y no te vuelvo a escribir.';
  }
  return {
    perfil,
    nombrePerfil: NOMBRE_PERFIL[perfil],
    primero,
    seguimiento: 'Hola, soy Vladimir, de HetNa CnC, otra vez. Para no dejarlo en el aire, aquí está la liga: ' + url + NL + 'Si tienes alguna duda, escríbeme por aquí. Y si no es para ustedes, dime y ya no te molesto.',
    liga: P.liga,
    ayuda: P.ayuda,
    guion: 'Hola, buen día, ¿hablo con el encargado ' + (nombreCorto(r.empresa) ? 'de ' + emp : 'del negocio') + '? Soy Vladimir, de HetNa CnC. Le llamo rápido: ' + P.guion.charAt(0).toLowerCase() + P.guion.slice(1) + ' ¿Le mando la liga por WhatsApp a este número para que lo vea?',
    objeciones: P.objeciones.concat(['"Mándame información": Mándale el mensaje "Le interesa: mandar la liga" y toca "Le mandé la liga".']),
    pasos: P.pasos,
  };
}
const wa = (num, texto) => 'https://wa.me/' + num + '?text=' + encodeURIComponent(texto);
