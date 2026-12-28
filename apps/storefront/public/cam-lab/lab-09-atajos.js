'use strict';
/* =====================================================================
   Teclas del simulador y aviso de trabajo sin guardar.
   Las tres primeras funciones no tocan la pantalla: se prueban en src/lib/cam/lab-atajos.test.ts
   ===================================================================== */
/* Qué pide una tecla: nada si va con Ctrl, Alt o ⌘ (esas son del navegador o de otra herramienta). */
function accionDeTecla(e){
  if(e.ctrlKey||e.metaKey||e.altKey)return null;
  switch(e.key){
    case ' ':case 'Spacebar':return e.shiftKey?null:'jugar';
    case 'ArrowRight':return e.shiftKey?'salto+':'paso+';
    case 'ArrowLeft':return e.shiftKey?'salto-':'paso-';
    case 'Home':return 'inicio';case 'End':return 'final';
    case '+':case '=':return 'rapido';case '-':case '_':return 'lento';
    case 'c':case 'C':return 'comparar';
    default:return null;}
}
/* Tiempo de la simulación al avanzar (dir 1) o regresar (dir −1) un movimiento del programa. `mv[i].cum` es el minuto en
   que termina cada movimiento. A medio movimiento, regresar lleva a donde empezó. Los que no tardan nada se saltan: si no,
   la tecla parecería no hacer nada. */
function tiempoDePaso(mv,t,dir){
  const n=mv?mv.length:0;if(!n)return 0;const e=1e-9;let a=0,b=n;
  if(dir>0){while(a<b){const m=(a+b)>>1;if(mv[m].cum>t+e)b=m;else a=m+1;}return a<n?mv[a].cum:mv[n-1].cum;}
  while(a<b){const m=(a+b)>>1;if(mv[m].cum<t-e)a=m+1;else b=m;}return a>0?Math.max(0,mv[a-1].cum):0;
}
/* ¿Hay algo que se perdería al salir? Sólo con una pieza del usuario (las de muestra no se pierden), y si cambió algo o
   calculó una trayectoria desde la última vez que quedó a salvo: al abrir, guardar en la cuenta, descargar o pedir el servicio. */
function haySinGuardar(q){return !!(q.pieza&&!q.muestra&&(q.calculando||q.huella!==q.base||(q.movs&&q.movs!==q.movsBase)));}

/* ---- trabajo sin guardar ---- */
const SALIDA={base:null,movs:null};
const huellaTrabajo=()=>firmaDelCalculo()+JSON.stringify([S.partName,S.units,S.scale,S.scl,S.rotSeq,S.zero,$('#stk_margin').value,$('#stk_top').value]);
// `q`: lo que había al empezar a guardar o descargar; si algo cambió mientras respondía el servidor, eso sigue sin guardar
const comoEsta=()=>({base:huellaTrabajo(),movs:S.moves});
function trabajoASalvo(q){Object.assign(SALIDA,q||comoEsta());}
function trabajoSinGuardar(){
  try{return haySinGuardar({pieza:S.rawPos,muestra:S.sampleKey,calculando:S.busy&&S.cancelable,huella:huellaTrabajo(),base:SALIDA.base,movs:S.moves,movsBase:SALIDA.movs});}
  catch(e){return false;} // si algo falla aquí, no se estorba la salida
}

// lo que de verdad se perdería: si el borrador del navegador ya tiene lo último, se puede salir sin preguntar
const sePerderia=()=>trabajoSinGuardar()&&!(typeof borradorAlDia==='function'&&borradorAlDia());

(function atajosInit(){
  if(typeof document==='undefined'||!document.querySelector||!$('#simPlay'))return;
  /* ---- teclas del simulador ---- */
  let conTab=false; // ¿el botón marcado se eligió con el teclado? Entonces la barra espaciadora es para ese botón
  document.addEventListener('pointerdown',()=>{conTab=false;},true);
  document.addEventListener('keydown',e=>{if(e.key==='Tab')conTab=true;},true);
  // campos donde la tecla tiene su propio uso: escribir, elegir de una lista, mover otra barra
  const ajena=(el,ac)=>{if(!el||el===document.body)return false;if(el.id==='simScrub')return false;
    if(el.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))return true;
    return ac==='jugar'&&conTab&&/^(BUTTON|A|SUMMARY)$/.test(el.tagName);};
  const irA=t=>{const v=clamp(t,0,simTotal());setPlaying(false);if(v<SIM.t-1e-9)resetStockCut();SIM.t=v;stockSolid(true);};
  const velocidad=d=>{const s=$('#simSpeed'),i=clamp(s.selectedIndex+d,0,s.options.length-1);if(i===s.selectedIndex)return;s.selectedIndex=i;s.dispatchEvent(new Event('change',{bubbles:true}));toast('Velocidad de la simulación: '+s.options[i].textContent);};
  const hace={jugar:()=>$('#simPlay').click(),inicio:()=>$('#simReset').click(),final:()=>$('#simEnd').click(),
    'paso+':()=>irA(tiempoDePaso(S.moves,SIM.t,1)),'paso-':()=>irA(tiempoDePaso(S.moves,SIM.t,-1)),
    'salto+':()=>irA(SIM.t+simTotal()*0.01),'salto-':()=>irA(SIM.t-simTotal()*0.01),
    rapido:()=>velocidad(1),lento:()=>velocidad(-1),
    comparar:()=>{const b=document.querySelector('#viewToggles [data-v="compare"]');if(b&&!b.hidden)b.click();}};
  document.addEventListener('keydown',e=>{
    if(e.defaultPrevented)return;const ac=accionDeTecla(e);if(!ac)return;
    if(!S.moves||S.moves.length<2||S.busy||SIM.alFinal||(typeof MONTAR!=='undefined'&&MONTAR.on))return;
    const el=document.activeElement;if(ajena(el,ac))return;
    e.preventDefault();if(e.repeat&&!/^(paso|salto)/.test(ac))return;
    if(el&&el!==document.body&&el.blur)el.blur(); // si no, al soltar la barra espaciadora el botón que quedó marcado también se activa
    hace[ac]();
  });
  $('#simSpeed').addEventListener('change',e=>e.target.blur()); // ya elegida, las teclas vuelven a ser del simulador

  /* ---- salir con trabajo sin guardar ---- */
  window.hetnaSinGuardar=sePerderia; // la página del sitio lo pregunta antes de cambiar de sección…
  window.hetnaSalir=()=>trabajoASalvo(); // …y si el usuario dijo que sí, aquí ya no se le pregunta otra vez
  window.addEventListener('beforeunload',e=>{if(!sePerderia())return;e.preventDefault();e.returnValue='';});
  // «Entrar a mi cuenta» y «Ver los planes» sacaban del laboratorio y se perdía la pieza: con trabajo pendiente van en otra pestaña
  document.addEventListener('click',e=>{const a=e.target.closest&&e.target.closest('a[target="_top"],a[data-aparte]');if(!a)return;
    const aparte=trabajoSinGuardar();a.target=aparte?'_blank':'_top';if(aparte){a.dataset.aparte='1';a.rel='noopener';toast('Se abrió en otra pestaña para que no pierdas tu trabajo. Al terminar, regresa a ésta.');}},true);
  // al regresar de esa pestaña con la sesión abierta: se quita el candado y aparecen los proyectos
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState!=='visible'||PROY.session)return;projLoadList().then(()=>{if(!PROY.session)return;showGate(null);refreshCupo();toast('Ya entraste a tu cuenta: puedes guardar y descargar.');});});
})();
