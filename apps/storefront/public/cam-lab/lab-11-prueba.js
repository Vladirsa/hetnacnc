'use strict';
/* =====================================================================
   Comprueba tu máquina: una pieza chica de madera que se corta con todos los ajustes ya puestos y, al escribir lo que
   midió, dice qué corregir (cero, fresa, pasos por milímetro o alineación) y cuánto.
   `pruebaDiagnostico` no toca la pantalla: se prueba en src/lib/cam/lab-prueba.test.ts
   ===================================================================== */
const PRUEBA_TOL=0.2; // mm: lo que en madera se puede perdonar
const PRUEBAS={
  ej3:{nombre:'Prueba de 3 ejes',archivo:'prueba-3-ejes.stl',preset:'r3',kin:['xyz'],
    pasos:['Pon una tabla de 18 mm, de 160 × 120 mm o más. Sujétala dejando libre un rectángulo de 120 × 80 mm al centro.',
      'Pon la fresa cónica de bola R0.8. Si usas otra, cámbiala en Herramienta y vuelve a calcular.',
      'Pon X y Y en cero al centro de la tabla, y Z en cero tocando la cara de arriba.',
      'Primera corrida en el aire: levanta la fresa 30 mm, pon ahí Z en cero y corre al 50 % con la mano en el paro.',
      'Regresa el cero de Z a la cara de la tabla y corta. Baja hasta 9 mm.'],
    normal:'El aviso de superficie que no se alcanza es normal: son las esquinas al pie de los bloques.',
    nota:'Mide las profundidades desde la cara de arriba del bloque cuadrado, no desde la orilla de la tabla. El bloque se mide en su borde de arriba.',
    medidas:[['fondo','Fondo',8],['bajo','Escalón bajo',6],['medio','Escalón medio',4],['alto','Escalón alto',2],['bx','Bloque, a lo largo de X',20],['by','Bloque, a lo largo de Y',20]]},
  ej4:{nombre:'Prueba de 4 ejes',archivo:'prueba-4-ejes.stl',preset:'r4',kin:['xyza'],
    pasos:['Escribe las medidas de tu plato y tu contrapunto en Máquina.',
      'Monta una barra cuadrada de 40 × 40 mm con 200 mm libres entre las mordazas y el contrapunto. Pon la fresa plana de 6 mm.',
      'X en cero donde terminan las mordazas. Y en cero sobre el centro de giro.',
      'Z en cero en el centro de giro, no en la superficie: toca la cara de arriba de la barra y escribe en Z la mitad del lado (20 si mide 40).',
      'Quita la barra y gira el plato a mano con la fresa abajo: la tuerca y el husillo deben librar el plato y el contrapunto.',
      'Corre los primeros dos minutos sin la barra, al 50 %. Después monta la barra y corta.',
      'Al terminar, pon el eje A en cero antes de mandar la máquina a su cero, para que no regrese todas las vueltas.'],
    normal:'El aviso de superficie que no se alcanza es normal: son las esquinas del cuadrado y de la garganta.',
    nota:'La pieza empieza a 45 mm de las mordazas: cuadrado, cilindro, garganta y cilindro.',
    medidas:[['c13','Cuadrado, entre caras 1 y 3',24],['c24','Cuadrado, entre caras 2 y 4',24],['d1','Cilindro junto al cuadrado, Ø',30],['g','Garganta, Ø',18],['ag','Garganta, ancho',25],['d2','Cilindro del contrapunto, Ø',30]]}
};
/* Qué dicen las medidas. m = {clave: mm} (las que falten se saltan). Devuelve [{sev,titulo,causa,arreglo}]. */
function pruebaDiagnostico(k,m){
  const P=PRUEBAS[k],T=PRUEBA_TOL,n2=v=>String(+Math.abs(v).toFixed(2)),R=[],hay=q=>Number.isFinite(m[q]),media=a=>a.reduce((s,v)=>s+v,0)/a.length;
  const di=(sev,titulo,causa,arreglo)=>R.push({sev,titulo,causa,arreglo:arreglo||''}),mas=e=>e>0?'más':'menos',factor=f=>f.toFixed(4);
  const lleva=P.medidas.filter(([q])=>hay(q));if(!lleva.length)return R;
  // una medida que no se parece en nada es un dedazo, o se midió otra parte
  for(const [q,t,v] of lleva)if(Math.abs(m[q]-v)>Math.max(3,v*0.25))di('err',`Revisa «${t}»`,`Escribiste ${m[q]} y debía andar por ${v} mm.`,'Vuelve a medir esa parte: puede ser otra cara o un número mal escrito.');
  if(R.length)return R;
  // recta e = a + b·d: `a` es un error parejo (cero), `b` uno que crece con la medida (pasos por mm)
  const recta=pts=>{const mx=media(pts.map(p=>p[0])),my=media(pts.map(p=>p[1])),sxx=pts.reduce((s,p)=>s+(p[0]-mx)**2,0),b=sxx>0?pts.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/sxx:0,a=my-b*mx;return{a,b,res:Math.max(...pts.map(p=>Math.abs(p[1]-a-b*p[0])))};};
  const pasos=(eje,b)=>`Multiplica los pasos por milímetro de ${eje} por ${factor(1/(1+b))}. Antes confírmalo moviendo ${eje==='Z'?'50':'500'} mm y midiendo.`;
  if(k==='ej3'){
    const pz=[['fondo',8],['bajo',6],['medio',4],['alto',2]].filter(([q])=>hay(q)).map(([q,d])=>[d,m[q]-d]);
    if(pz.length){const peor=Math.max(...pz.map(p=>Math.abs(p[1])));
      if(peor<=T)di('ok','Las profundidades están bien',`La que más falla se va ${n2(peor)} mm.`);
      else if(pz.length<2)di('warn',`El ${pz[0][0]===8?'fondo':'escalón'} sale ${n2(pz[0][1])} mm ${pz[0][1]>0?'más hondo':'menos hondo'}`,'Con una sola profundidad no se sabe por qué.','Mide también los escalones.');
      else{const r=recta(pz),ancho=Math.max(...pz.map(p=>p[0]))-Math.min(...pz.map(p=>p[0]));
        if(r.res>0.15)di('warn','Las profundidades fallan sin orden','Unas salen hondas y otras no. Suele ser juego en Z, el husillo flojo o la tabla que se levantó.','Sujeta la tabla cerca de la pieza, revisa el juego de Z y repite la prueba.');
        else if(Math.abs(r.b)*ancho>0.15)di('err',`El eje Z avanza ${n2(r.b*100)} % ${mas(r.b)}`,'Entre más hondo, más se nota la diferencia: son los pasos por milímetro de Z.',pasos('Z',r.b));
        else di('warn',`Todas las profundidades salen ${n2(media(pz.map(p=>p[1])))} mm ${r.a>0?'más hondas':'menos hondas'}`,'La diferencia es pareja. Casi siempre es la cara de arriba del bloque: no se alcanzó a cortar o la madera se movió.','Revisa que el cero de Z esté en la cara de la tabla y que la tabla esté pareja.');}}
    const bl=['bx','by'].filter(hay).map(q=>{const v=m[q];return v<20?v-20:v>20.2?v-20.2:0;}); // de 20.0 a 20.2 está bien: la cónica deja la pared inclinada
    if(bl.length){const [ex,ey]=[hay('bx')?bl[0]:null,hay('by')?bl[bl.length-1]:null];
      if(bl.every(e=>Math.abs(e)<=T))di('ok','El ancho del bloque está bien','La fresa corta a la medida capturada.');
      else if(bl.length<2)di('warn',`El bloque sale ${n2(bl[0])} mm ${bl[0]>0?'más grande':'más chico'}`,'Falta la otra medida del bloque para saber si es la fresa o el eje.','Mide el bloque también en la otra dirección.');
      else if(Math.abs(ex-ey)<=0.15)di('err',`El bloque sale ${n2(media(bl))} mm ${media(bl)>0?'más grande':'más chico'} en las dos direcciones`,media(bl)>0?'La fresa corta más angosto de lo capturado.':'La fresa corta más ancho de lo capturado: es más gruesa o gira chueca.',media(bl)>0?`Mide la punta de la fresa y corrígela en Herramienta: debe andar ${n2(media(bl))} mm abajo de lo que dice.`:'Limpia la boquilla, vuelve a montar la fresa y mide su punta.');
      else{const q=Math.abs(ex)>Math.abs(ey)?'X':'Y',v=m[q==='X'?'bx':'by'];di('err',`El eje ${q} no mide lo que debe`,`El bloque sale de ${v} mm a lo largo de ${q} y en la otra dirección no falla igual: son los pasos por milímetro de ${q}, o juego en su tornillo o cremallera.`,pasos(q,(v-20.1)/20.1));}}
    return R;
  }
  const cil=[['d1',30],['g',18],['d2',30]].filter(([q])=>hay(q)).map(([q,d])=>[d,m[q]-d]);
  const cono=hay('d1')&&hay('d2')?m.d2-m.d1:0;
  if(Math.abs(cono)>0.15+1e-9)di('err',`Un cilindro sale ${n2(cono)} mm más ancho que el otro`,`Los dos se cortaron a la misma altura: el eje de giro está ${n2(cono/2)} mm más ${cono>0?'bajo':'alto'} del lado del contrapunto en esos 50 mm.`,`${cono>0?'Sube':'Baja'} el contrapunto y vuelve a medir. Corrige esto antes que lo demás.`);
  else if(cil.length){const peor=Math.max(...cil.map(p=>Math.abs(p[1]))),cil2=hay('g')&&cil.length>1?recta(cil):null;
    if(peor<=T)di('ok','Los diámetros están bien',`El que más falla se va ${n2(peor)} mm.`);
    else if(cil2&&Math.abs(cil2.b)*12>0.15){di('err',`El eje Z avanza ${n2(cil2.b*100)} % ${mas(cil2.b)}`,'Los cilindros y la garganta no fallan lo mismo: son los pasos por milímetro de Z.',pasos('Z',cil2.b));}
    else{const e=media(cil.map(p=>p[1]))/2;di(cil2?'err':'warn',`Los diámetros salen ${n2(e*2)} mm ${e>0?'más grandes':'más chicos'}`,`El cero de Z quedó ${n2(e)} mm más ${e>0?'arriba':'abajo'} del centro de giro.`,`Al tocar la barra escribe en Z ${n2(e)} mm ${e>0?'más':'menos'}: con una barra de 40, ${(20+e).toFixed(2)} en vez de 20.${cil2?'':' Mide también la garganta para confirmarlo.'}`);}}
  if(hay('c13')&&hay('c24')){const d=m.c13-m.c24;
    if(Math.abs(d)>0.15+1e-9)di('warn',`El cuadrado mide ${n2(d)} mm distinto entre un par de caras y el otro`,'El eje A tiene juego, o Y no está sobre el centro de giro.','Con la máquina parada mueve el plato con la mano: no debe girar. Después vuelve a centrar Y.');
    else if(!cil.length&&Math.abs(media([m.c13,m.c24])-24)<=T)di('ok','El cuadrado está bien','Las cuatro caras quedaron a la misma distancia del centro.');}
  if(hay('ag')){const e=m.ag-25;
    if(Math.abs(e)<=T)di('ok','El ancho de la garganta está bien','La fresa corta a la medida capturada.');
    else di('err',`La garganta sale ${n2(e)} mm más ${e>0?'ancha':'angosta'}`,e>0?'La fresa es más gruesa de lo capturado o gira chueca.':'La fresa es más delgada de lo capturado.',e>0?'Limpia la boquilla, vuelve a montar la fresa y mide su diámetro.':`Mide la fresa y corrige su diámetro en Herramienta: debe andar ${n2(e)} mm abajo de lo que dice.`);}
  return R;
}
/* Resultado en texto, para mandarlo por mensaje. */
function pruebaTexto(k,m,min){
  const P=PRUEBAS[k];return[`${P.nombre} · Laboratorio CAM de HETNA CNC`,...P.medidas.filter(([q])=>Number.isFinite(m[q])).map(([q,t,v])=>`${t}: ${m[q]} mm (programa ${v})`),...(min>0?[`Tiempo real: ${min} min`]:[]),...pruebaDiagnostico(k,m).map(r=>`${r.sev==='ok'?'Bien':'Corregir'}: ${r.titulo}. ${r.arreglo||r.causa}`)].join('\n');
}

/* ---- pantalla ---- */
const PRUEBA_K='hetna_cam_prueba',PRUEBA={k:null,cargada:null,entra:false,espera:false,med:{}};
function pruebaLee(){try{const g=JSON.parse(localStorage.getItem(PRUEBA_K)||'{}')||{};if(PRUEBAS[g.k])PRUEBA.k=g.k;for(const k in PRUEBAS){const o=PRUEBA.med[k]={},v=(g.med||{})[k]||{};for(const [q] of [...PRUEBAS[k].medidas,['min']])if(Number.isFinite(v[q]))o[q]=v[q];}}catch(e){for(const k in PRUEBAS)PRUEBA.med[k]={};}}
function pruebaGuarda(){try{localStorage.setItem(PRUEBA_K,JSON.stringify({k:PRUEBA.k,med:PRUEBA.med}));}catch(e){/* sin almacenamiento */}}
/* Los ajustes de la prueba son de la prueba: al abrir otra pieza regresan el material y el avance de siempre. */
/* Un proyecto guardado trae sus propios ajustes: sólo se quita la marca de que la pieza abierta es la de prueba. */
function pruebaOlvida(){if(PRUEBA.cargada){PRUEBA.cargada=null;pruebaPinta();}}
function pruebaSale(){if(!PRUEBA.cargada||PRUEBA.entra)return;PRUEBA.cargada=null;S.stk=STK_DEF();S.feeds.auto=true;$('#stk_margin').value=3;updateFeedsUI();syncExtrasUI();pruebaPinta();}
async function pruebaAbre(k){
  const P=PRUEBAS[k];if(!P||PRUEBA.espera)return;PRUEBA.espera=true;
  try{await pruebaCarga(k,P);}finally{PRUEBA.espera=false;}
}
async function pruebaCarga(k,P){
  let archivo;try{const r=await fetch(P.archivo);if(!r.ok)throw new Error(r.status);archivo=new File([await r.arrayBuffer()],P.archivo,{type:'model/stl'});}
  catch(e){toast('No se pudo descargar la pieza de prueba. Revisa tu internet y vuelve a intentar.');return;}
  if(typeof borradorGuarda==='function'&&!S.busy&&trabajoSinGuardar())await borradorGuarda(); // lo que estaba abierto queda en el borrador
  // si está calculando otra pieza (al entrar siempre se calcula la muestra), se carga sola en cuanto termine
  if(S.busy)toast('La prueba se carga en cuanto termine el cálculo');
  while(S.busy)await new Promise(r=>setTimeout(r,250));
  PRUEBA.k=k;PRUEBA.entra=true;PRUEBA.cargada=k;
  try{
    if(!P.kin.includes(S.machine.kin))applyPreset(P.preset); // si ya tiene elegida una máquina que sirve, se queda la suya con sus límites
    const cuatro=k==='ej4',es=cuatro?t=>t.type==='flat'&&Math.abs(t.D-6)<0.35:t=>t.type==='taperball'&&t.tipD<2;
    let f=S.tools.find(t=>t.id===(cuatro?2:4)&&es(t))||S.tools.find(es);
    if(!f){f={...JSON.parse(JSON.stringify(DEFAULT_TOOLS.find(t=>t.id===(cuatro?2:4)))),id:Math.max(0,...S.tools.map(t=>t.id))+1};S.tools.push(f);}
    S.toolId=f.id;Object.assign(S.strat,JSON.parse(JSON.stringify(STRAT_DEF)),{lead:0,rough:true,roughTool:0,rso:3},cuatro?{kind:'rot4',stepover:1.5,rsd:2.5}:{kind:'top3',stepover:0.5,step:0.4,rsd:3});
    S.stk=Object.assign(STK_DEF(),cuatro?{mode:'manual',bar:'square',sd:40,sl:200}:{});S.sup=SUP_DEF();S.zero.top='tc';if(cuatro)S.zero.rot='l';
    $('#stk_margin').value=cuatro?3:0;$('#stk_top').value=1;S.post.cool='auto';
    // primer corte: 18,000 rpm y no más de 2,000 mm/min, aunque la fresa y la máquina den más
    S.feeds.mat='pino';S.feeds.auto=true;const c=cortePorMaterial(f),rpm=Math.min(18000,S.machine.maxRPM),D=f.type==='taperball'?f.tipD:f.D;
    Object.assign(S.feeds,{auto:false,deff:false,vc:Math.PI*D*rpm/1000,fz:Math.min(c.fz,2000/(rpm*f.flutes))});
    renderToolList();syncToolForm();syncStratUI();syncExtrasUI();syncPostUI();updateFeedsUI();buildToolMesh();S.partDirty=true;
    pruebaGuarda();pruebaPinta();await loadFile(archivo,{});
  }finally{PRUEBA.entra=false;}
  if(S.rawFile!==archivo){pruebaSale();return;} // no se pudo cargar: la pieza que estaba no se queda con los ajustes de la prueba
  pruebaPinta();$('#w_prueba').scrollIntoView({block:'start',behavior:'smooth'});
}
function pruebaPinta(){
  const k=PRUEBA.k,P=PRUEBAS[k],c=$('#pr_cuerpo');$$('#w_prueba [data-prueba]').forEach(b=>b.classList.toggle('on',b.dataset.prueba===k));c.hidden=!P;if(!P)return;
  const lista=PRUEBA.cargada===k;$('#pr_estado').textContent=lista?(S.moves&&S.jobStats?`Lista para cortar: ${fmtTime(S.jobStats.total)}. Descarga el programa en el paso 6. ${P.normal}`:'Preparando la pieza…'):'Si ya la cortaste, escribe abajo tus medidas. Para volver a cargarla, toca su botón.';
  if(c.dataset.k!==k){c.dataset.k=k;$('#pr_pasos').innerHTML=P.pasos.map(t=>`<li>${t}</li>`).join('');$('#pr_nota').textContent=P.nota;
    $('#pr_medidas').innerHTML=[...P.medidas,['min','Tiempo real (minutos)',null]].map(([q,t,v])=>`<label class="pr-fila"><span>${t}</span><b>${v===null?'':v+' mm'}</b><input type="number" step="any" min="0" inputmode="decimal" data-med="${q}" value="${PRUEBA.med[k][q]??''}"></label>`).join('');
    $('#pr_como').open=!Object.keys(PRUEBA.med[k]).length;$('#pr_mide').open=!$('#pr_como').open;}
  const m=PRUEBA.med[k],r=pruebaDiagnostico(k,m),n=P.medidas.filter(([q])=>Number.isFinite(m[q])).length;
  if(n===P.medidas.length&&r.every(x=>x.sev==='ok'))r.unshift({sev:'ok',titulo:'Tu máquina mide lo mismo que el programa',causa:k==='ej3'?'Ya puedes cortar piezas tuyas en 3 ejes.':'Ya puedes cortar piezas tuyas en 4 ejes.',arreglo:''});
  $('#pr_dice').innerHTML=r.map(x=>`<li class="${x.sev}"><b>${x.titulo}</b><p>${x.causa}</p>${x.arreglo?`<p><em>Qué hacer</em>${x.arreglo}</p>`:''}</li>`).join('');$('#pr_copia').hidden=!n;
  // tiempo real contra el calculado: se corrige con el mismo ajuste que ya existe en Máquina
  const t=$('#pr_tiempo'),js=S.jobStats,min=m.min,vale=min>0&&lista&&S.moves&&js&&js.total>0,f=vale?min/js.total-1:0;t.hidden=!(min>0);$('#pr_ajusta').hidden=!vale||Math.abs(f)<=0.03;
  t.textContent=!vale?'Carga la pieza con su botón para comparar tu tiempo con el calculado.':Math.abs(f)<=0.03?`El tiempo calculado (${fmtTime(js.total)}) coincide con el tuyo.`:`Tu máquina tarda ${Math.round(Math.abs(f)*100)} % ${f>0?'más':'menos'} que lo calculado (${fmtTime(js.total)}).`;
}
(function pruebaInit(){
  if(typeof document==='undefined'||!document.querySelector||!$('#w_prueba'))return;pruebaLee();pruebaPinta();
  $('#w_prueba').addEventListener('click',e=>{const b=e.target.closest('[data-prueba]');if(b)pruebaAbre(b.dataset.prueba);});
  // se espera a que termine de escribir: con el «1» de «18.2» no hay nada que diagnosticar
  let espera=0;$('#pr_medidas').addEventListener('input',e=>{const q=e.target.dataset.med;if(!q)return;const v=parseFloat(e.target.value),o=PRUEBA.med[PRUEBA.k];if(Number.isFinite(v)&&v>0)o[q]=v;else delete o[q];pruebaGuarda();clearTimeout(espera);espera=setTimeout(pruebaPinta,700);});
  $('#pr_ajusta').addEventListener('click',()=>{const min=PRUEBA.med[PRUEBA.k].min;if(S.busy||!(min>0))return;$('#d_real').value=min;$('#d_calibrar').click();pruebaPinta();});
  $('#pr_copia').addEventListener('click',async()=>{const t=pruebaTexto(PRUEBA.k,PRUEBA.med[PRUEBA.k],PRUEBA.med[PRUEBA.k].min);
    try{await navigator.clipboard.writeText(t);toast('Resultado copiado: pégalo en un mensaje');}catch(e){toast('Tu navegador no dejó copiar. Toma una captura de pantalla.');}});
})();
