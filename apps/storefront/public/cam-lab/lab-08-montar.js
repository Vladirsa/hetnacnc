'use strict';
/* =========================================================
   MONTAR LA PIEZA
   Todo lo que se hace con un STL antes de calcular, sobre el visor:
   acomodarla sola, apoyar una cara con un clic, girarla, darle medida
   en milímetros y deshacer. Nada de esto toca el archivo original:
   solo cambia S.units, S.scale, S.scl y S.rotSeq.

   S.rotSeq acepta 'x' | 'y' | 'z' (90° cada uno) o una matriz de 9 números
   (por renglones) para los giros libres.
   ========================================================= */
const MONTAR={on:false,cara:false,atras:[],adelante:[],junto:true,caraMesh:null,normales:null,sugerido:null,lejos:1};

/* ---- giros ---- */
const matIdent=()=>[1,0,0,0,1,0,0,0,1];
const matPor=(A,B)=>{const o=new Array(9).fill(0);for(let i=0;i<3;i++)for(let j=0;j<3;j++)for(let k=0;k<3;k++)o[i*3+j]+=A[i*3+k]*B[k*3+j];return o;};
const matVec=(A,v)=>[0,1,2].map(i=>A[i*3]*v[0]+A[i*3+1]*v[1]+A[i*3+2]*v[2]);
function matEje(e,grados){const t=grados*Math.PI/180,c=Math.cos(t),s=Math.sin(t);
  return e==='x'?[1,0,0,0,c,-s,0,s,c]:e==='y'?[c,0,s,0,1,0,-s,0,c]:[c,-s,0,s,c,0,0,0,1];}
/* Giro más corto que lleva la dirección u a la dirección v (las dos de largo 1) */
function matDeA(u,v){
  const c=V.dot(u,v);if(c>1-1e-10)return matIdent();
  if(c<-1+1e-8){const p=V.norm(Math.abs(u[0])<0.9?[0,u[2],-u[1]]:[-u[2],0,u[0]]);return[0,1,2].flatMap(i=>[0,1,2].map(j=>2*p[i]*p[j]-(i===j?1:0)));}
  const w=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],k=1/(1+c);
  return[c+w[0]*w[0]*k,w[0]*w[1]*k-w[2],w[0]*w[2]*k+w[1],w[1]*w[0]*k+w[2],c+w[1]*w[1]*k,w[1]*w[2]*k-w[0],w[2]*w[0]*k-w[1],w[2]*w[1]*k+w[0],c+w[2]*w[2]*k];
}
/* Un giro guardado sirve si es una letra o una matriz de números razonables que no aplasta la pieza */
function giroValido(r){
  if(r==='x'||r==='y'||r==='z')return true;
  if(!Array.isArray(r)||r.length!==9||!r.every(n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e4))return false;
  const d=r[0]*(r[4]*r[8]-r[5]*r[7])-r[1]*(r[3]*r[8]-r[5]*r[6])+r[2]*(r[3]*r[7]-r[4]*r[6]);return d>1e-9;
}
/* Agrega un giro a lo que se ve. Si la pieza estaba estirada en un solo eje, el estirón se queda pegado a la pieza. */
function ponGiro(g){
  if(S.scl.some(v=>v!==1)){S.rotSeq.push([S.scl[0],0,0,0,S.scl[1],0,0,0,S.scl[2]]);S.scl=[1,1,1];}
  S.rotSeq.push(g);
  if(S.rotSeq.length>30){let M=matIdent();for(const r of S.rotSeq)M=matPor(Array.isArray(r)?r:matEje(r,90),M);S.rotSeq=[M];}
}

/* ---- cambiar, deshacer, rehacer ---- */
const fotoPieza=()=>JSON.stringify({u:S.units,e:S.scale,s:S.scl,r:S.rotSeq});
function ponFoto(f){const d=JSON.parse(f);S.units=d.u;S.scale=d.e;S.scl=d.s;S.rotSeq=d.r;}
function montarGuarda(){MONTAR.atras.push(fotoPieza());if(MONTAR.atras.length>60)MONTAR.atras.shift();MONTAR.adelante=[];}
async function montarCambio(fn){
  if(!S.rawPos)return false;if(S.busy){toast('Espera a que termine el cálculo');return false;}
  const antes=fotoPieza();fn();if(fotoPieza()===antes){montarPinta();return false;}
  MONTAR.atras.push(antes);if(MONTAR.atras.length>60)MONTAR.atras.shift();MONTAR.adelante=[];
  await montarAplica();return true;
}
async function montarAplica(){MONTAR.sugerido=null;S.partDirty=true;await reprep();montarPinta();}
async function montarVolver(de,a){
  if(S.busy||!MONTAR[de].length)return;MONTAR[a].push(fotoPieza());ponFoto(MONTAR[de].pop());await montarAplica();
}
/* Pieza nueva: el historial de la anterior ya no aplica */
function montarNueva(){MONTAR.atras=[];MONTAR.adelante=[];MONTAR.sugerido=null;montarCara(false);montarPinta();}

/* ---- medidas ---- */
function montarMedida(q,mm){
  const hoy=S.dimPieza?.[q];if(!(mm>0)||!(hoy>0)||Math.abs(mm-hoy)<0.005)return;
  const f=mm/hoy;
  if(MONTAR.junto){const e=S.scale*f;if(e<0.001||e>1000){toast('Esa medida es demasiado chica o grande para esta pieza');return;}S.scale=e;}
  else{const e=S.scl[q]*f;if(e<0.001||e>1000){toast('Esa medida es demasiado chica o grande para esta pieza');return;}S.scl[q]=e;}
}

/* ---- acomodar sola ----
   Devuelve el giro que deja la pieza lista para la estrategia elegida, o null si ya está bien.
   3 ejes: apoya la cara plana más grande que sirva de base y alinea el largo con X.
   Rotativo: pone el largo de la pieza sobre el eje de giro (X). */
function giroSugerido(){
  if(!S.rawPos)return null;
  const P=orientedPositions(),rot=frameOf(S.strat.kind)==='rot',n=P.length/9|0;
  const mn=[Infinity,Infinity,Infinity],mx=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<P.length;i++){const c=i%3;if(P[i]<mn[c])mn[c]=P[i];if(P[i]>mx[c])mx[c]=P[i];}
  const dim=mx.map((v,c)=>v-mn[c]),diag=Math.hypot(...dim);if(!(diag>0))return null;
  if(rot){
    // eje principal de la pieza (la dirección en la que es más larga), pesado por superficie
    let W=0;const m=[0,0,0],C=new Array(9).fill(0),T=[];
    for(let t=0;t<n;t++){const a=triDato(P,t*9);if(a.A<=0)continue;W+=a.A;T.push(a);for(let c=0;c<3;c++)m[c]+=a.A*a.c[c];}
    if(!W)return null;for(let c=0;c<3;c++)m[c]/=W;
    for(const a of T){const d=[a.c[0]-m[0],a.c[1]-m[1],a.c[2]-m[2]];for(let i=0;i<3;i++)for(let j=0;j<3;j++)C[i*3+j]+=a.A*d[i]*d[j];}
    const L=dim.indexOf(Math.max(...dim));let v=[0,0,0];v[L]=1;for(let k=0;k<60;k++)v=V.norm(matVec(C,v));
    const g=v.map(Math.abs),k=g.indexOf(Math.max(...g));if(g[k]>0.996){v=[0,0,0];v[k]=1;}else if(v[k]<0)v=v.map(q=>-q);
    return v[0]>0.9999?null:matDeA(v,[1,0,0]);
  }
  // base: caras planas agrupadas por dirección y altura
  const tol=diag*0.002,planos=new Map();let total=0;const suma=[0,0,0];
  for(let t=0;t<n;t++){const a=triDato(P,t*9);if(a.A<=0)continue;total+=a.A;for(let c=0;c<3;c++)suma[c]+=a.A*a.n[c];
    const d=V.dot(a.n,a.c),k=Math.round(a.n[0]*50)+','+Math.round(a.n[1]*50)+','+Math.round(a.n[2]*50)+','+Math.round(d/(tol*2));
    const p=planos.get(k);if(p){p.A+=a.A;for(let c=0;c<3;c++)p.n[c]+=a.A*a.n[c];}else planos.set(k,{A:a.A,n:a.n.map(v=>v*a.A),d});}
  const cand=[...planos.values()].sort((a,b)=>b.A-a.A).slice(0,14);let mejor=null;
  for(const p of cand){if(p.A<total*0.03)break;const u=V.norm(p.n);
    let ext=-Infinity;for(let i=0;i<P.length;i+=3){const h=u[0]*P[i]+u[1]*P[i+1]+u[2]*P[i+2];if(h>ext)ext=h;}
    if(ext>p.d+tol*3)continue; // hay material más abajo: no puede ser la base
    const nota=p.A*(u[2]<-0.9995?1.05:1);if(!mejor||nota>mejor.nota)mejor={nota,u};}
  let M;
  if(mejor)M=mejor.u[2]<-0.99999?matIdent():matDeA(mejor.u,[0,0,-1]);
  else{ // sin cara plana: lo más delgado queda hacia arriba y la superficie abierta mira hacia la fresa
    const c=dim.indexOf(Math.min(...dim)),u=[0,0,0];u[c]=suma[c]<-total*0.02?-1:1;M=matDeA(u,[0,0,1]);}
  // sobre la mesa: el giro que ocupa menos hoja, con el largo sobre X
  const paso=Math.max(3,Math.ceil(P.length/3/20000)*3),Q=[];for(let i=0;i<P.length;i+=paso){const w=matVec(M,[P[i],P[i+1],P[i+2]]);Q.push(w[0],w[1]);}
  const caja=g=>{const c=Math.cos(g*Math.PI/180),s=Math.sin(g*Math.PI/180);let a=Infinity,b=-Infinity,e=Infinity,f=-Infinity;for(let i=0;i<Q.length;i+=2){const x=Q[i]*c-Q[i+1]*s,y=Q[i]*s+Q[i+1]*c;if(x<a)a=x;if(x>b)b=x;if(y<e)e=y;if(y>f)f=y;}return[b-a,f-e];};
  const b0=caja(0);let g=0,B=b0,area=b0[0]*b0[1]*0.97;for(let k=1;k<90;k++){const b=caja(k);if(b[0]*b[1]<area){area=b[0]*b[1];g=k;B=b;}}
  if(g){for(const k of [-0.75,-0.5,-0.25,0.25,0.5,0.75]){const b=caja(g+k);if(b[0]*b[1]<area){area=b[0]*b[1];B=b;g+=k;break;}}}
  if(B[1]>B[0]*1.02)g+=g>0?-90:90;
  M=matPor(matEje('z',g),M);
  return M.every((v,i)=>Math.abs(v-(i%4===0?1:0))<1e-4)?null:M;
}
function triDato(P,o){
  const ux=P[o+3]-P[o],uy=P[o+4]-P[o+1],uz=P[o+5]-P[o+2],wx=P[o+6]-P[o],wy=P[o+7]-P[o+1],wz=P[o+8]-P[o+2];
  const x=uy*wz-uz*wy,y=uz*wx-ux*wz,z=ux*wy-uy*wx,l=Math.hypot(x,y,z);
  return{A:l/2,n:l>0?[x/l,y/l,z/l]:[0,0,0],c:[(P[o]+P[o+3]+P[o+6])/3,(P[o+1]+P[o+4]+P[o+7])/3,(P[o+2]+P[o+5]+P[o+8])/3]};
}
/* Un giro calculado sobre lo que se ve se guarda como si no hubiera volteo de dos caras: el reverso se aplica después */
function sinReverso(M){
  const dos=dosOf(S.strat);if(!dos||dos.lado!=='B')return M;
  const D=dos.eje==='x'?[1,0,0,0,-1,0,0,0,-1]:[-1,0,0,0,1,0,0,0,-1];return matPor(D,matPor(M,D));
}
async function montarAuto(){
  if(S.busy){toast('Espera a que termine el cálculo');return;}
  const M=giroSugerido();if(!M){MONTAR.sugerido=null;montarPinta();toast('Ya está bien acomodada');return;}
  await montarCambio(()=>ponGiro(sinReverso(M)));
}

/* ---- apoyar una cara ---- */
function montarCara(on){
  MONTAR.cara=!!on&&!!S.M;$('#viewport').classList.toggle('eligecara',MONTAR.cara);
  if(!MONTAR.cara){quitaCara();}else{MONTAR.normales=null;}
  montarPinta();
}
function quitaCara(){const m=MONTAR.caraMesh;if(m){m.parent?.remove(m);m.geometry.dispose();m.material.dispose();MONTAR.caraMesh=null;}MONTAR.ultima=null;}
function caraEn(e){
  if(!partMesh)return null;const r=renderer.domElement.getBoundingClientRect();
  const rc=new THREE.Raycaster();rc.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),camera);
  const h=rc.intersectObject(partMesh,false)[0];if(!h)return null;
  if(h.faceIndex*9>=S.rawPos.length)return null; // los soportes no son parte de la pieza
  return{i:h.faceIndex,n:triDato(S.M.pos,h.faceIndex*9)};
}
/* Pinta la cara completa (todos los triángulos del mismo plano), no solo el triangulito bajo el cursor */
function marcaCara(c){
  if(!c){quitaCara();return;}
  const P=S.M.pos,nP=Math.min(P.length,S.rawPos.length)/9|0;
  if(!MONTAR.normales||MONTAR.normales.de!==P){const N=new Float32Array(nP*4);for(let t=0;t<nP;t++){const a=triDato(P,t*9);N[t*4]=a.n[0];N[t*4+1]=a.n[1];N[t*4+2]=a.n[2];N[t*4+3]=V.dot(a.n,a.c);}MONTAR.normales={de:P,N};}
  const {N}=MONTAR.normales,n=c.n.n,d=V.dot(n,c.n.c),tol=Math.max(0.02,S.M.diag*0.0008);
  if(MONTAR.ultima&&V.dot(MONTAR.ultima.n,n)>0.9998&&Math.abs(MONTAR.ultima.d-d)<tol)return;
  quitaCara();MONTAR.ultima={n,d};
  const out=[];for(let t=0;t<nP;t++)if(N[t*4]*n[0]+N[t*4+1]*n[1]+N[t*4+2]*n[2]>0.9995&&Math.abs(N[t*4+3]-d)<tol)for(let k=0;k<9;k++)out.push(P[t*9+k]+n[k%3]*S.M.diag*0.0015);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out,3));
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0x22d3ee,transparent:true,opacity:0.75,side:THREE.DoubleSide,depthWrite:false}));m.renderOrder=6;workGroup.add(m);MONTAR.caraMesh=m;
}
async function apoyaCara(c){
  const M=matDeA(c.n.n,frameOf(S.strat.kind)==='rot'?[-1,0,0]:[0,0,-1]);montarCara(false);
  if(!await montarCambio(()=>ponGiro(sinReverso(M))))toast('Esa cara ya está apoyada');
}

/* ---- barra ---- */
/* Mientras se monta, la pieza se centra en el espacio libre (entre los botones de vista y la barra), no detrás de la barra */
function montarEncuadre(w,h){
  const b=$('#montar');if(!MONTAR.on||!b||!b.offsetHeight){MONTAR.lejos=1;camera.clearViewOffset();return;}
  const v=$('#viewport').getBoundingClientRect(),abajo=clamp(v.bottom-b.getBoundingClientRect().top,0,h*0.6),arriba=Math.min(90,h*0.15);
  const izq=$('.side').getBoundingClientRect(),der=$('.report').getBoundingClientRect();
  const L=izq.width&&izq.top<v.bottom&&izq.right>v.left+1?Math.max(0,izq.right-v.left):0,R=der.width&&der.top<v.top+h/2&&der.left<v.right-1&&der.left>v.left+w/2?Math.max(0,v.right-der.left):0;
  const util=Math.min((h-abajo-arriba)/h,(w-L-R)/(h*1.05));MONTAR.lejos=clamp(1/Math.max(util,0.3),1,2.4);
  camera.setViewOffset(w,h,(R-L)/2,(abajo-arriba)/2,w,h);
}
function montarModo(on){
  MONTAR.on=on;document.body.classList.toggle('montando',on);if(!on)montarCara(false);else setPlaying(false);
  const b=$('#btnMontar');if(b){b.classList.toggle('on',on);b.setAttribute('aria-pressed',String(on));}
  toolGroup.visible=!on; // la fresa no estorba mientras se acomoda la pieza
  montarPinta();const v=$('.view');if(on&&matchMedia('(max-width:860px)').matches)v.scrollIntoView({block:'start'});
  const antes=MONTAR.lejos;resize();if(S.M&&antes!==MONTAR.lejos){camera.position.sub(controls.target).multiplyScalar(MONTAR.lejos/antes).add(controls.target);controls.update();}
}
function montarPinta(){
  const b=$('#montar');if(!b)return;const rot=frameOf(S.strat.kind)==='rot',d=S.dimPieza;
  ['x','y','z'].forEach((e,q)=>{const i=$('#mt_'+e);if(document.activeElement!==i||!MONTAR.escribe)i.value=d?+d[q].toFixed(2):'';});
  $('#mt_undo').disabled=!MONTAR.atras.length;$('#mt_redo').disabled=!MONTAR.adelante.length;
  $('#mt_junto').classList.toggle('on',MONTAR.junto);$('#mt_junto').setAttribute('aria-pressed',String(MONTAR.junto));$('#mt_junto').textContent=MONTAR.junto?'Proporción fija':'Medidas libres';
  $('#mt_cara').classList.toggle('on',MONTAR.cara);$('#mt_cara').textContent=rot?'Cara al plato':'Apoyar cara';
  $('#mt_auto').classList.toggle('sug',!!MONTAR.sugerido);
  const h=$('#mt_hint');h.classList.toggle('warn',!!S.stockWarn&&!MONTAR.cara);
  h.textContent=MONTAR.cara?(rot?'Toca en la pieza la cara que va contra el plato. Esc para cancelar.':'Toca en la pieza la cara que va sobre la mesa. Esc para cancelar.')
    :MONTAR.sugerido?(rot?'El largo de la pieza no está sobre el eje de giro: toca «Acomodar sola».':'Puede quedar mejor apoyada: toca «Acomodar sola».')
    :S.stockWarn?S.stockWarn:'Revisa cómo quedó apoyada y su medida. Si está bien, calcula.';
  $('#p_units').value=String(S.units);$('#p_scale').value=+S.scale.toFixed(4);[['p_sx',0],['p_sy',1],['p_sz',2]].forEach(([id,q])=>{const i=$('#'+id);if(i)i.value=+S.scl[q].toFixed(4);});
}
/* Se llama al abrir un archivo: enseña la barra y revisa si conviene acomodarla */
function montarAbrio(){
  MONTAR.sugerido=giroSugerido();montarModo(true);
}
function initMontar(){
  $('#btnMontar').addEventListener('click',()=>montarModo(!MONTAR.on));
  $('#mt_open').addEventListener('click',()=>$('#fileIn').click());
  $('#mt_auto').addEventListener('click',montarAuto);
  $('#mt_cara').addEventListener('click',()=>montarCara(!MONTAR.cara));
  $('#mt_undo').addEventListener('click',()=>montarVolver('atras','adelante'));$('#mt_redo').addEventListener('click',()=>montarVolver('adelante','atras'));
  $$('[data-gira]').forEach(b=>b.addEventListener('click',()=>{const g=+$('#mt_ang').value;if(!g||!Number.isFinite(g)){toast('Escribe cuántos grados girar');return;}
    montarCambio(()=>ponGiro(sinReverso(g===90&&!S.scl.some(v=>v!==1)?matEje(b.dataset.gira,90).map(Math.round):matEje(b.dataset.gira,g))));}));
  ['x','y','z'].forEach((e,q)=>{const i=$('#mt_'+e);i.addEventListener('focus',()=>{MONTAR.escribe=true;i.select();});i.addEventListener('blur',()=>{MONTAR.escribe=false;montarPinta();});
    i.addEventListener('keydown',ev=>{if(ev.key==='Enter')i.blur();});i.addEventListener('change',()=>{const v=+i.value;MONTAR.escribe=false;montarCambio(()=>montarMedida(q,v));});});
  $('#mt_junto').addEventListener('click',()=>{MONTAR.junto=!MONTAR.junto;montarPinta();});
  $('#mt_calc').addEventListener('click',()=>compute());
  // clic en una cara: se distingue de girar la vista por lo que se movió el dedo o el ratón
  const cv=renderer.domElement;let ini=null,pend=false,ult=null;
  cv.addEventListener('pointerdown',e=>{ini=[e.clientX,e.clientY];});
  cv.addEventListener('pointerup',e=>{if(!MONTAR.cara||!ini||Math.hypot(e.clientX-ini[0],e.clientY-ini[1])>6)return;const c=caraEn(e);if(c)apoyaCara(c);});
  cv.addEventListener('pointermove',e=>{if(!MONTAR.cara||e.buttons)return;ult=e;if(pend)return;pend=true;requestAnimationFrame(()=>{pend=false;if(MONTAR.cara)marcaCara(caraEn(ult));});});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&MONTAR.cara){montarCara(false);return;}
    if(!MONTAR.on||!(e.ctrlKey||e.metaKey)||/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName||''))return;
    const k=e.key.toLowerCase();if(k==='z'&&!e.shiftKey){e.preventDefault();montarVolver('atras','adelante');}else if(k==='y'||(k==='z'&&e.shiftKey)){e.preventDefault();montarVolver('adelante','atras');}});
  // soltar un archivo en cualquier parte de la pantalla (antes, fuera del visor, el navegador se salía de la página)
  let dentro=0;const trae=e=>[...(e.dataTransfer?.types||[])].includes('Files'),capa=on=>document.body.classList.toggle('soltando',on);
  document.addEventListener('dragenter',e=>{if(!trae(e))return;dentro++;capa(true);});
  document.addEventListener('dragleave',e=>{if(!trae(e))return;dentro=Math.max(0,dentro-1);if(!dentro)capa(false);});
  document.addEventListener('dragover',e=>{if(trae(e))e.preventDefault();});
  document.addEventListener('drop',e=>{if(!trae(e))return;e.preventDefault();dentro=0;capa(false);const f=e.dataTransfer.files[0];if(!f)return;if(S.busy){toast('Espera a que termine el cálculo y vuelve a soltarlo');return;}loadFile(f);});
  montarPinta();
}
