'use strict';
/* =========================================================
   ESCENA 3D
   ========================================================= */
let renderer,scene,camera,controls,workGroup,partMesh,stockMesh,pathGroup,needleObj,toolGroup,cutterMesh,holderMesh,fixtureGroup,gridHelper,axesHelper;
const MAT={};
function init3D(){
  const host=$('#viewport');
  renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));host.appendChild(renderer.domElement);simIniciar();
  scene=new THREE.Scene();
  camera=new THREE.PerspectiveCamera(38,1,0.5,6000);camera.up.set(0,0,1);camera.position.set(170,-210,150);
  controls=new THREE.OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=0.12;
  scene.add(new THREE.HemisphereLight(0xffffff,0x445566,0.75));
  const d1=new THREE.DirectionalLight(0xffffff,0.75);d1.position.set(120,-160,260);scene.add(d1);
  const d2=new THREE.DirectionalLight(0xffffff,0.35);d2.position.set(-200,140,80);scene.add(d2);
  // todo lo que es pieza, sujeción y fresa cuelga de rootG: con el rotativo paralelo a Y se gira 90° para verlo como está en la máquina
  rootG=new THREE.Group();scene.add(rootG);
  workGroup=new THREE.Group();workGroup.matrixAutoUpdate=false;rootG.add(workGroup);
  pathGroup=new THREE.Group();workGroup.add(pathGroup);
  fixtureGroup=new THREE.Group();workGroup.add(fixtureGroup);
  toolGroup=new THREE.Group();rootG.add(toolGroup);
  MAT.part=new THREE.MeshStandardMaterial({color:0x888888,metalness:0.15,roughness:0.55,side:THREE.DoubleSide});
  // La pieza se dibuja una celda más lejos de la cámara (sólo en profundidad, no se mueve en pantalla): el material ya cortado
  // queda casi encima de ella y, sin esto, asomaba a manchas en las paredes. Si la fresa se come la pieza de verdad, se sigue viendo.
  MAT.part.onBeforeCompile=sh=>{sh.uniforms.uAtras=UALT.atras;
    sh.vertexShader=sh.vertexShader.replace('void main() {','uniform float uAtras;\nvoid main() {')
      .replace('#include <project_vertex>','#include <project_vertex>\n{ vec4 pAtras = projectionMatrix * ( mvPosition + vec4( 0.0, 0.0, - uAtras, 0.0 ) ); gl_Position.z = pAtras.z / pAtras.w * gl_Position.w; }');};
  MAT.stock=new THREE.MeshStandardMaterial({color:0xaa8855,metalness:0,roughness:0.85,flatShading:true,side:THREE.DoubleSide,transparent:true,opacity:0.22,depthWrite:false});
  MAT.cutter=new THREE.MeshStandardMaterial({color:0xd4d9de,metalness:0.8,roughness:0.28});
  MAT.shank=new THREE.MeshStandardMaterial({color:0xb9c0c7,metalness:0.7,roughness:0.35});
  MAT.holder=new THREE.MeshStandardMaterial({color:0x4a525b,metalness:0.6,roughness:0.4,transparent:true,opacity:1});
  MAT.fixture=new THREE.MeshStandardMaterial({color:0x5b6570,metalness:0.5,roughness:0.5});
  MAT.hot=new THREE.MeshStandardMaterial({color:0xff4444,metalness:0.3,roughness:0.4,emissive:0x440000});
  new ResizeObserver(resize).observe(host);resize();
  applyThemeColors();
  const mq=matchMedia('(prefers-color-scheme: dark)');mq.addEventListener?.('change',applyThemeColors);
  new MutationObserver(applyThemeColors).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  renderer.setAnimationLoop(frame);
}
function resize(){const host=$('#viewport');const w=host.clientWidth||1,h=host.clientHeight||1;renderer.setSize(w,h,false);camera.aspect=w/h;if(typeof montarEncuadre==='function')montarEncuadre(w,h);camera.updateProjectionMatrix();}
function applyThemeColors(){
  scene.background=new THREE.Color(cssVar('--vp'));
  MAT.part.color.set(cssVar('--part'));MAT.stock.color.set(cssVar('--stock'));
  if(S.M)buildGrid();if(S.moves)buildPathObjects();
}
function buildGrid(){
  if(gridHelper){scene.remove(gridHelper);gridHelper.geometry.dispose();}
  const size=Math.ceil((S.M?.diag||200)*2.2/10)*10;const g=new THREE.GridHelper(size,Math.round(size/10),new THREE.Color(cssVar('--vp-grid')),new THREE.Color(cssVar('--vp-grid')));
  g.rotation.x=Math.PI/2;g.material.transparent=true;g.material.opacity=0.55;
  const z=S.stock?(S.stock.type==='box'?S.stock.min[2]-0.2:-S.stock.r-25):0;g.position.z=z;gridHelper=g;scene.add(g);
  if(axesHelper)scene.remove(axesHelper);axesHelper=new THREE.AxesHelper(Math.max(12,(S.M?.diag||100)*0.12));axesHelper.position.set(...zeroOff());scene.add(axesHelper);
}
function buildPartScene(){
  const M=S.M;
  if(partMesh){workGroup.remove(partMesh);partMesh.geometry.dispose();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(M.pos,3));g.setAttribute('normal',new THREE.BufferAttribute(M.cn,3));
  partMesh=new THREE.Mesh(g,MAT.part);workGroup.add(partMesh);
  while(fixtureGroup.children.length){const c=fixtureGroup.children.pop();c.geometry.dispose();}
  for(const f of S.fixtures){let geo;
    if(f.type!=='tail'){geo=new THREE.CylinderGeometry(f.r,f.r,f.x1-f.x0,48);}else{geo=new THREE.CylinderGeometry(f.r+1,1,f.x1-f.x0,32);}
    const mesh=new THREE.Mesh(geo,MAT.fixture);mesh.rotation.z=f.type==='tail'?Math.PI/2:-Math.PI/2;mesh.position.x=(f.x0+f.x1)/2;fixtureGroup.add(mesh);}
  buildStock();buildGrid();applyVisibility();
  // al girar o cambiar la medida se conserva el ángulo desde el que se está viendo; sólo una pieza nueva acomoda la cámara
  if(S.camDe===S.rawPos&&S.camFrame===S.frame)fitKeep();else fitView('iso');
  S.camDe=S.rawPos;S.camFrame=S.frame;S.camDiag=M.diag;
}

/* ---- bruto con remoción de material ----
   El material se guarda como un mapa: en 3 ejes, la altura Z de cada punto visto desde arriba; en 4.º eje, el radio
   que queda en cada ángulo y en cada posición a lo largo de la barra.
   Con WebGL2 el mapa vive en una textura de la tarjeta gráfica: la malla es fija, cada vértice toma su altura de la
   textura y la luz se calcula en cada píxel con la pendiente del mapa. Así cabe un mapa de más de un millón de puntos
   (se ven las crestas entre pasadas) y, al cortar, sólo se sube el rectángulo que cambió.
   Sin WebGL2 queda la malla de antes, con un mapa más chico. */
const SIMQ={q:'alta',gpu:false,lin:false,maxTex:2048,tope:0,lento:0,
  // celdas del mapa y vértices de la malla con tarjeta gráfica; «cpu» es el mapa cuando no hay WebGL2; «fino», cuánto se afina el detalle
  niv:{rapida:{celdas:3e5,malla:3e5,cpu:5e4,fino:1},alta:{celdas:1.2e6,malla:8e5,cpu:1.1e5,fino:0.75},maxima:{celdas:4.2e6,malla:1.3e6,cpu:1.6e5,fino:0.5}}};
const UALT={alt:{value:null},px:{value:new THREE.Vector2(1,1)},cel:{value:new THREE.Vector2(1,1)},atras:{value:0}};
function simIniciar(){
  const cap=renderer.capabilities;
  SIMQ.gpu=!!cap.isWebGL2&&QS.get('simgpu')!=='0';
  SIMQ.maxTex=Math.min(cap.maxTextureSize||2048,4096);
  SIMQ.lin=SIMQ.gpu&&!!renderer.extensions.get('OES_texture_float_linear');
  // en el celular se empieza en «rápida»: la memoria de video es poca y la pantalla chica
  const movil=matchMedia('(pointer:coarse)').matches&&Math.min(screen.width,screen.height)<900;
  // sin aceleración gráfica (dibuja el procesador) la malla empieza gruesa: el mapa y la luz por píxel no cambian
  let soft=false;try{const gl=renderer.getContext(),e=gl.getExtension('WEBGL_debug_renderer_info');soft=!!e&&/swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL)));}catch(e){}
  if(soft)SIMQ.tope=9e4;
  let q=QS.get('simq');try{q=q||localStorage.getItem('hetna-cam-simq');}catch(e){}
  SIMQ.q=SIMQ.niv[q]?q:(movil||soft?'rapida':'alta');
}
/* Cambia sólo la malla (qué tan fina es la silueta); el mapa y lo ya cortado se quedan. */
function simMalla(tope){const sg=S.sg;if(!sg||!sg.tex||!stockMesh)return;const g=sg.type==='top'?mallaTopGpu(sg,tope):mallaRotGpu(sg,tope);sg.geo.dispose();sg.geo=g;stockMesh.geometry=g;}
/* Si la pantalla va a tirones sin que se esté calculando ni cortando, la malla del material se hace más gruesa:
   equipos sin aceleración gráfica o con poca tarjeta de video. «dibujo» es lo que tardó en dibujar este cuadro. */
function simVigila(dt,trabajo,dibujo){
  if(!SIMQ.gpu||document.hidden||dt>1500){SIMQ.lento=0;return;}
  const sg=S.sg,act=sg&&sg.tex?(sg.type==='top'?sg.mx*sg.my:sg.ma*sg.mt):0;if(act<=6e4)return;
  if(dibujo>120||(!S.busy&&dt>80&&trabajo<12))SIMQ.lento++;else SIMQ.lento=0;
  if(SIMQ.lento>=(dibujo>250?2:6)){SIMQ.lento=0;SIMQ.tope=Math.max(5e4,act*clamp(45/Math.max(dt,dibujo),0.12,0.6));simMalla(SIMQ.tope);}
}
function simCalidad(q){
  if(!SIMQ.niv[q]||q===SIMQ.q)return;SIMQ.q=q;try{localStorage.setItem('hetna-cam-simq',q);}catch(e){}
  {const sq=$('#simCal');if(sq)sq.value=q;}
  if(S.stock&&S.M){buildStock();applyVisibility();} // el corte se vuelve a aplicar solo, hasta donde va la simulación
}
/* Lo más fino que vale la pena dibujar: una fracción del paso lateral (para que se vean las crestas entre pasadas) y
   del diámetro de la fresa más delgada del trabajo. Más fino que eso no enseña nada nuevo y cada huella de la fresa
   costaría muchas más celdas. Cada calidad afina un poco más. */
function simDetalle(){
  const k=SIMQ.niv[SIMQ.q].fino,ids=new Set([tool().id]);if(S.moves)for(const m of S.moves)if(m.tid!==undefined)ids.add(m.tid);
  let d=(+S.strat.stepover||1)/3;
  for(const id of ids){const t=toolById(id);d=Math.min(d,t.type==='vbit'||t.type==='drill'?0.06:t.type==='taperball'?Math.max(0.06,(+t.tipD||1)/8):t.D/24);}
  return Math.max(0.03,d*k);
}
function simMedidas(){
  const st=S.stock,niv=SIMQ.niv[SIMQ.q],celdas=SIMQ.gpu?niv.celdas:niv.cpu,fino=simDetalle();
  if(st.type==='box'){const W=st.max[0]-st.min[0],Hh=st.max[1]-st.min[1],res=Math.max(Math.sqrt(W*Hh/celdas),fino,Math.max(W,Hh)/(SIMQ.maxTex-1));
    return{nx:Math.max(2,Math.ceil(W/res)+1),ny:Math.max(2,Math.ceil(Hh/res)+1)};}
  const L=st.x1-st.x0,C=2*Math.PI*st.r,res=Math.max(Math.sqrt(L*C/celdas),fino,L/(SIMQ.maxTex-1),C/SIMQ.maxTex);
  return{nx:Math.max(2,Math.ceil(L/res)+1),nt:clamp(Math.round(C/res),96,SIMQ.maxTex)};
}
function buildStock(){
  if(stockMesh){workGroup.remove(stockMesh);stockMesh.geometry.dispose();}
  if(S.sg&&S.sg.tex)S.sg.tex.dispose();
  const st=S.stock,sg={},niv=SIMQ.niv[SIMQ.q],m=simMedidas();S.sg=sg;
  sg.sucio={i0:1e9,i1:-1,j0:1e9,j1:-1,todo:true};
  if(st.type==='box'){
    const W=st.max[0]-st.min[0],Hh=st.max[1]-st.min[1],nx=m.nx,ny=m.ny;
    Object.assign(sg,{type:'top',nx,ny,x0:st.min[0],y0:st.min[1],rx:W/(nx-1),ry:Hh/(ny-1),z0:st.max[2],zb:st.min[2],tw:nx,th:ny});
    sg.H=new Float32Array(nx*ny).fill(st.max[2]);
    sg.geo=SIMQ.gpu?mallaTopGpu(sg,SIMQ.tope?Math.min(SIMQ.tope,niv.malla):niv.malla):mallaTopCpu(sg);
  }else{
    const L=st.x1-st.x0,nx=m.nx,nt=m.nt;
    Object.assign(sg,{type:'rot',nx,nt,x0:st.x0,rx:L/(nx-1),dT:2*Math.PI/nt,tw:nt,th:nx});
    sg.Rg=new Float32Array(nx*nt);fillStockR(sg);
    // senos y cosenos de los pasos de ángulo: la huella de la fresa los usa en cada estampa
    {const n=(nt>>1)+2;sg.sn=new Float32Array(n);sg.cs=new Float32Array(n);for(let k=0;k<n;k++){sg.sn[k]=Math.sin(k*sg.dT);sg.cs[k]=Math.cos(k*sg.dT);}}
    sg.geo=SIMQ.gpu?mallaRotGpu(sg,SIMQ.tope?Math.min(SIMQ.tope,niv.malla):niv.malla):mallaRotCpu(sg);
  }
  if(SIMQ.gpu){
    const t=new THREE.DataTexture(sg.H||sg.Rg,sg.tw,sg.th,THREE.RedFormat,THREE.FloatType);
    t.minFilter=t.magFilter=SIMQ.lin?THREE.LinearFilter:THREE.NearestFilter;t.generateMipmaps=false;
    t.wrapS=sg.type==='rot'?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.wrapT=THREE.ClampToEdgeWrapping;t.needsUpdate=true;sg.tex=t;
    UALT.alt.value=t;UALT.px.value.set(1/sg.tw,1/sg.th);
    if(sg.type==='rot')UALT.cel.value.set(sg.dT,sg.rx);else UALT.cel.value.set(sg.rx,sg.ry);
  }
  matBruto(sg);
  SIM.cutIdx=1;SIM.cutFrac=0;SIMC.i=-1;
  syncStockGeo(true);
  stockMesh=new THREE.Mesh(sg.geo,MAT.stock);stockMesh.renderOrder=2;stockMesh.frustumCulled=!SIMQ.gpu;workGroup.add(stockMesh);
}
/* El material del bruto lee el mapa desde la textura: el vértice sube (o se aleja del eje) lo que diga el mapa y la
   luz usa la pendiente del mapa en ese píxel. Las paredes, el fondo y las tapas se alumbran por cara. */
function matBruto(sg){
  const m=MAT.stock,gpu=!!sg.tex,cil=sg.type==='rot',clave=gpu?(cil?'cil':'plano'):'malla';
  if(m.userData.bruto===clave)return;m.userData.bruto=clave;
  m.flatShading=!gpu;m.defines={STANDARD:''};if(gpu&&cil)m.defines.ALT_CIL=1;
  m.customProgramCacheKey=()=>'bruto-'+clave;
  m.onBeforeCompile=!gpu?()=>{}:sh=>{
    sh.uniforms.uAlt=UALT.alt;sh.uniforms.uPx=UALT.px;sh.uniforms.uCel=UALT.cel;
    sh.vertexShader=sh.vertexShader
      .replace('void main() {','uniform highp sampler2D uAlt;\nattribute float aFijo;\nvarying vec2 vAuv;\nvarying float vFijo;\nvoid main() {')
      .replace('#include <begin_vertex>','vec3 transformed = position + normal * texture2D( uAlt, uv ).r;\nvAuv = uv;\nvFijo = aFijo;');
    sh.fragmentShader=sh.fragmentShader
      .replace('void main() {','uniform highp sampler2D uAlt;\nuniform vec2 uPx;\nuniform vec2 uCel;\nuniform mat3 normalMatrix;\nvarying vec2 vAuv;\nvarying float vFijo;\nvoid main() {')
      .replace('#include <normal_fragment_begin>',`float faceDirection = gl_FrontFacing ? 1.0 : - 1.0;
vec3 normal;
if ( vFijo > 0.5 ) {
	vec3 fdx = vec3( dFdx( vViewPosition.x ), dFdx( vViewPosition.y ), dFdx( vViewPosition.z ) );
	vec3 fdy = vec3( dFdy( vViewPosition.x ), dFdy( vViewPosition.y ), dFdy( vViewPosition.z ) );
	normal = normalize( cross( fdx, fdy ) );
} else {
	float hI = texture2D( uAlt, vAuv - vec2( uPx.x, 0.0 ) ).r;
	float hD = texture2D( uAlt, vAuv + vec2( uPx.x, 0.0 ) ).r;
	float hA = texture2D( uAlt, vAuv - vec2( 0.0, uPx.y ) ).r;
	float hB = texture2D( uAlt, vAuv + vec2( 0.0, uPx.y ) ).r;
	#ifdef ALT_CIL
		float hC = max( texture2D( uAlt, vAuv ).r, 0.001 );
		float ang = vAuv.x * 6.283185307 - 0.5 * uCel.x;
		float sA = sin( ang );
		float cA = cos( ang );
		float rT = ( hD - hI ) / ( 2.0 * uCel.x ) / hC;
		float rX = ( hB - hA ) / ( 2.0 * uCel.y );
		vec3 nO = vec3( - rX, sA - rT * cA, cA + rT * sA );
	#else
		vec3 nO = vec3( ( hI - hD ) / ( 2.0 * uCel.x ), ( hA - hB ) / ( 2.0 * uCel.y ), 1.0 );
	#endif
	normal = normalize( normalMatrix * nO ) * faceDirection;
}
vec3 geometryNormal = normal;`);
  };
  m.needsUpdate=true;
}
function geoDe(pos,nor,uv,fijo,idx){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('normal',new THREE.BufferAttribute(nor,3));
  g.setAttribute('uv',new THREE.BufferAttribute(uv,2));g.setAttribute('aFijo',new THREE.BufferAttribute(fijo,1));g.setIndex(new THREE.BufferAttribute(idx,1));return g;
}
/* Malla fija para el mapa de alturas. Puede ser más gruesa que el mapa: el detalle fino lo pone la luz por píxel. */
function mallaTopGpu(sg,tope){
  const {nx,ny}=sg,W=(nx-1)*sg.rx,Hh=(ny-1)*sg.ry,k=Math.min(1,Math.sqrt(tope/(nx*ny)));
  const mx=Math.max(2,Math.round((nx-1)*k)+1),my=Math.max(2,Math.round((ny-1)*k)+1),nTop=mx*my,nR=2*(mx+my)-4,nV=nTop+2*nR;
  const pos=new Float32Array(nV*3),nor=new Float32Array(nV*3),uv=new Float32Array(nV*2),fijo=new Float32Array(nV);
  for(let j=0;j<my;j++)for(let i=0;i<mx;i++){const v=j*mx+i;pos[v*3]=sg.x0+W*i/(mx-1);pos[v*3+1]=sg.y0+Hh*j/(my-1);nor[v*3+2]=1;
    uv[v*2]=(i*(nx-1)/(mx-1)+0.5)/nx;uv[v*2+1]=(j*(ny-1)/(my-1)+0.5)/ny;}
  // contorno: una copia de la orilla (sube y baja con el mapa) y otra abajo, fija, para las paredes y el fondo
  const ring=[];for(let i=0;i<mx;i++)ring.push(i);for(let j=1;j<my;j++)ring.push(j*mx+mx-1);for(let i=mx-2;i>=0;i--)ring.push((my-1)*mx+i);for(let j=my-2;j>0;j--)ring.push(j*mx);
  ring.forEach((a,q)=>{const t=nTop+q,b=nTop+nR+q;
    pos[t*3]=pos[b*3]=pos[a*3];pos[t*3+1]=pos[b*3+1]=pos[a*3+1];pos[b*3+2]=sg.zb;nor[t*3+2]=1;
    uv[t*2]=uv[b*2]=uv[a*2];uv[t*2+1]=uv[b*2+1]=uv[a*2+1];fijo[t]=fijo[b]=1;});
  const idx=new Uint32Array((mx-1)*(my-1)*6+nR*6+(nR-2)*3);let o=0;
  for(let j=0;j<my-1;j++)for(let i=0;i<mx-1;i++){const a=j*mx+i;idx[o++]=a;idx[o++]=a+1;idx[o++]=a+mx+1;idx[o++]=a;idx[o++]=a+mx+1;idx[o++]=a+mx;}
  for(let q=0;q<nR;q++){const a=nTop+q,b=nTop+(q+1)%nR,A=a+nR,B=b+nR;idx[o++]=a;idx[o++]=A;idx[o++]=B;idx[o++]=a;idx[o++]=B;idx[o++]=b;}
  for(let q=1;q<nR-1;q++){idx[o++]=nTop+nR;idx[o++]=nTop+nR+q+1;idx[o++]=nTop+nR+q;}
  sg.mx=mx;sg.my=my;UALT.atras.value=1.3*Math.max(W/(mx-1),Hh/(my-1));return geoDe(pos,nor,uv,fijo,idx);
}
/* Malla fija para el mapa de radios: cada vértice sale del eje de giro en la dirección de su ángulo. */
function mallaRotGpu(sg,tope){
  const {nx,nt}=sg,L=(nx-1)*sg.rx,k=Math.min(1,Math.sqrt(tope/(nx*nt)));
  const ma=Math.max(2,Math.round((nx-1)*k)+1),mt=Math.max(24,Math.round(nt*k)),c=mt+1,nS=ma*c,nV=nS+2*(c+1);
  const pos=new Float32Array(nV*3),nor=new Float32Array(nV*3),uv=new Float32Array(nV*2),fijo=new Float32Array(nV);
  // la última columna repite a la primera (el mapa da la vuelta): así la textura no se estira al cerrar el giro
  const pon=(v,a,b,f)=>{const th=2*Math.PI*b/mt;pos[v*3]=sg.x0+L*a/(ma-1);nor[v*3+1]=Math.sin(th);nor[v*3+2]=Math.cos(th);
    uv[v*2]=(b*nt/mt+0.5)/nt;uv[v*2+1]=(a*(nx-1)/(ma-1)+0.5)/nx;fijo[v]=f;};
  for(let a=0;a<ma;a++)for(let b=0;b<c;b++)pon(a*c+b,a,b,0);
  // tapas: copia del primer y del último anillo, más el centro (fijo en el eje)
  for(let e=0;e<2;e++){const base=nS+e*(c+1),a=e?ma-1:0;for(let b=0;b<c;b++)pon(base+b,a,b,1);
    const ctr=base+c;pos[ctr*3]=sg.x0+(e?L:0);fijo[ctr]=1;uv[ctr*2]=0.5/nt;uv[ctr*2+1]=(e?nx-0.5:0.5)/nx;}
  const idx=new Uint32Array((ma-1)*mt*6+2*mt*3);let o=0;
  for(let a=0;a<ma-1;a++)for(let b=0;b<mt;b++){const A=a*c+b,B=A+1,D=A+c,C=D+1;idx[o++]=A;idx[o++]=D;idx[o++]=C;idx[o++]=A;idx[o++]=C;idx[o++]=B;}
  for(let b=0;b<mt;b++){const p=nS,q=nS+c+1;idx[o++]=p+c;idx[o++]=p+b+1;idx[o++]=p+b;idx[o++]=q+c;idx[o++]=q+b;idx[o++]=q+b+1;}
  sg.ma=ma;sg.mt=mt;UALT.atras.value=1.3*Math.max(L/(ma-1),2*Math.PI*S.stock.r/mt);return geoDe(pos,nor,uv,fijo,idx);
}
/* Sin WebGL2: la malla de siempre, con un vértice por celda del mapa. */
function mallaTopCpu(sg){
  const {nx,ny}=sg;
  const ring=[];for(let i=0;i<nx;i++)ring.push(i);for(let j=1;j<ny;j++)ring.push(j*nx+nx-1);for(let i=nx-2;i>=0;i--)ring.push((ny-1)*nx+i);for(let j=ny-2;j>0;j--)ring.push(j*nx);
  const nTop=nx*ny,nR=ring.length;const pos=new Float32Array((nTop+nR)*3);
  const idx=[];for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i;idx.push(a,a+1,a+nx+1,a,a+nx+1,a+nx);}
  for(let k=0;k<nR;k++){const a=ring[k],b=ring[(k+1)%nR],A=nTop+k,B=nTop+(k+1)%nR;idx.push(a,A,B,a,B,b);}
  for(let k=1;k<nR-1;k++)idx.push(nTop,nTop+k+1,nTop+k);
  sg.ring=ring;sg.nTop=nTop;UALT.atras.value=1.3*Math.max(sg.rx,sg.ry);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setIndex(new THREE.Uint32BufferAttribute(idx,1));return geo;
}
function mallaRotCpu(sg){
  const {nx,nt}=sg;const pos=new Float32Array((nx*nt+2)*3);const idx=[];
  for(let i=0;i<nx-1;i++)for(let j=0;j<nt;j++){const a=i*nt+j,b=i*nt+(j+1)%nt,c=(i+1)*nt+(j+1)%nt,d=(i+1)*nt+j;idx.push(a,d,c,a,c,b);}
  const cA=nx*nt,cB=nx*nt+1;for(let j=0;j<nt;j++){idx.push(cA,(j+1)%nt,j);idx.push(cB,(nx-1)*nt+j,(nx-1)*nt+(j+1)%nt);}
  UALT.atras.value=1.3*Math.max(sg.rx,S.stock.r*sg.dT);
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setIndex(new THREE.Uint32BufferAttribute(idx,1));return geo;
}
function fillStockR(sg){const st=S.stock;for(let j=0;j<sg.nt;j++){const th=j*sg.dT;const r=st.sq?st.sq/Math.max(Math.abs(Math.sin(th)),Math.abs(Math.cos(th))):st.r;for(let i=0;i<sg.nx;i++)sg.Rg[i*sg.nt+j]=r;}}
/* Lleva a la pantalla lo que cambió en el mapa. Con textura sólo se sube el rectángulo tocado (columna i0..i1, fila j0..j1). */
function ensucia(sg,i0,i1,j0,j1){const s=sg.sucio;if(i0<s.i0)s.i0=i0;if(i1>s.i1)s.i1=i1;if(j0<s.j0)s.j0=j0;if(j1>s.j1)s.j1=j1;}
function syncStockGeo(full){
  const sg=S.sg;if(!sg)return;const s=sg.sucio;if(full)s.todo=true;if(!s.todo&&s.i1<s.i0)return;
  if(sg.tex){
    const pr=renderer.properties.get(sg.tex);
    if(s.todo||!pr.__webglTexture||pr.__version!==sg.tex.version)sg.tex.needsUpdate=true; // entero: la primera vez o al reiniciar
    else{const gl=renderer.getContext();
      renderer.state.bindTexture(gl.TEXTURE_2D,pr.__webglTexture);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_ALIGNMENT,4);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH,sg.tw);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,s.i0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,s.j0);
      gl.texSubImage2D(gl.TEXTURE_2D,0,s.i0,s.j0,s.i1-s.i0+1,s.j1-s.j0+1,gl.RED,gl.FLOAT,sg.H||sg.Rg);
      gl.pixelStorei(gl.UNPACK_ROW_LENGTH,0);gl.pixelStorei(gl.UNPACK_SKIP_PIXELS,0);gl.pixelStorei(gl.UNPACK_SKIP_ROWS,0);
      renderer.state.unbindTexture();}
  }else{
    const pos=sg.geo.attributes.position.array;
    if(sg.type==='top'){const {nx,ny}=sg;for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const k=j*nx+i;pos[k*3]=sg.x0+i*sg.rx;pos[k*3+1]=sg.y0+j*sg.ry;pos[k*3+2]=sg.H[k];}
      if(s.todo){sg.ring.forEach((a,k)=>{const q=(sg.nTop+k)*3;pos[q]=pos[a*3];pos[q+1]=pos[a*3+1];pos[q+2]=sg.zb;});}}
    else{const {nx,nt}=sg;for(let i=0;i<nx;i++){const x=sg.x0+i*sg.rx;for(let j=0;j<nt;j++){const k=i*nt+j,r=sg.Rg[k],th=j*sg.dT;pos[k*3]=x;pos[k*3+1]=r*Math.sin(th);pos[k*3+2]=r*Math.cos(th);}}
      const cA=nx*nt;pos[cA*3]=sg.x0;pos[cA*3+1]=0;pos[cA*3+2]=0;pos[cA*3+3]=sg.x0+(nx-1)*sg.rx;pos[cA*3+4]=0;pos[cA*3+5]=0;}
    sg.geo.attributes.position.needsUpdate=true;if(s.todo)sg.geo.computeBoundingSphere();
  }
  s.i0=s.j0=1e9;s.i1=s.j1=-1;s.todo=false;
}

/* ---- la huella de la fresa en el mapa ----
   Cada tramo de corte se aplica como un barrido: lo que queda es lo más bajo que pasó la fresa a lo largo de todo el
   tramo, no una fila de estampas. Así no aparecen ondas entre estampa y estampa y cuesta lo mismo con tramos largos. */
const SIMP=new Map();
/* Altura del filo según la distancia al centro, en una tabla. La tabla no va pareja en la distancia sino en
   u = raíz(1 − d/R): así caben muchos puntos junto a la orilla, donde una bola sube casi vertical. */
function simPerfil(tl){
  const firma=[tl.type,tl.D,tl.r,tl.angle,tl.tipD,tl.taper,tl.fluteLen].join('|');let p=SIMP.get(tl.id);if(p&&p.firma===firma)return p;
  const R=tl.D/2,N=1024,lut=new Float32Array(N+2);let plano=true;
  for(let k=0;k<=N;k++){const u=k/N,h=toolH(tl,Math.max(0,R*(1-u*u)));lut[k]=h;if(h>1e-6)plano=false;}
  lut[N+1]=lut[N];
  p={firma,R,R2:R*R,iR:1/R,N,lut,plano,bola:tl.type==='ball'&&tl.fluteLen>=R,pend:new Map()};SIMP.set(tl.id,p);return p;
}
/* En un tramo inclinado, el punto de la fresa que más baja sobre una celda no es el que le pasa más cerca. Se busca una
   vez por pendiente (256 escalones de 0 a 90°) y por distancia lateral, y se guarda como fracción de la media cuerda de
   la fresa a esa distancia (0 = el punto más cercano, 1 = la orilla). Con fresa plana o de bola sale de una fórmula. */
function simPend(p,am){
  const key=Math.min(254,Math.round(Math.atan(am)*162.9746617));let t=p.pend.get(key);if(t)return t;
  const NQ=96,m=Math.tan(key/162.9746617),lut=p.lut,N=p.N,R=p.R;t=new Float32Array(NQ+2);
  const g=(q2,w)=>{const v=1-Math.sqrt(q2+w*w)*p.iR,u=v>0?Math.sqrt(v)*N:0,i=u|0;return lut[i]+(lut[i+1]-lut[i])*(u-i)-m*w;};
  for(let qi=0;qi<NQ;qi++){const q=R*qi/NQ,q2=q*q,wm=Math.sqrt(p.R2-q2);let a=0,b=wm;
    for(let n=0;n<40;n++){const c=a+(b-a)*0.381966,d=a+(b-a)*0.618034;if(g(q2,c)<g(q2,d))b=d;else a=c;}
    t[qi]=(a+b)/(2*wm);}
  t[NQ]=t[NQ+1]=t[NQ-1];p.pend.set(key,t);return t;
}
function estampaTop(sg,p,cx,cy,cz){
  const R=p.R,nx=sg.nx,i0=Math.max(0,Math.ceil((cx-R-sg.x0)/sg.rx)),i1=Math.min(nx-1,Math.floor((cx+R-sg.x0)/sg.rx)),
    j0=Math.max(0,Math.ceil((cy-R-sg.y0)/sg.ry)),j1=Math.min(sg.ny-1,Math.floor((cy+R-sg.y0)/sg.ry));if(i0>i1||j0>j1)return;
  const H=sg.H,lut=p.lut,N=p.N,iR=p.iR,R2=p.R2,zb=sg.zb,plano=p.plano;let toco=false;
  for(let j=j0;j<=j1;j++){const yy=sg.y0+j*sg.ry-cy,y2=yy*yy;
    for(let i=i0;i<=i1;i++){const xx=sg.x0+i*sg.rx-cx,d2=xx*xx+y2;if(d2>R2)continue;
      let z=cz;if(!plano){const v=1-Math.sqrt(d2)*iR,u=v>0?Math.sqrt(v)*N:0,ui=u|0;z+=lut[ui]+(lut[ui+1]-lut[ui])*(u-ui);}
      const k=j*nx+i;if(z<H[k]){H[k]=z<zb?zb:z;toco=true;}}}
  if(toco)ensucia(sg,i0,i1,j0,j1);
}
/* 3 ejes, fresa vertical, de (ax,ay,az) a (bx,by,bz). Para cada celda dentro del «estadio» del tramo se toma la posición
   de la fresa que más baja ahí: w es qué tan adelante del centro de la fresa queda la celda en ese momento. */
function barrerTop(sg,p,ax,ay,az,bx,by,bz){
  const dx=bx-ax,dy=by-ay,L=Math.hypot(dx,dy);
  if(L<1e-7){estampaTop(sg,p,ax,ay,Math.min(az,bz));return;} // sólo baja o sube: queda la huella en lo más hondo
  const R=p.R,R2=p.R2,nx=sg.nx,rx=sg.rx,x0=sg.x0,H=sg.H,zb=sg.zb,lut=p.lut,N=p.N,iR=p.iR,plano=p.plano;
  const ux=dx/L,uy=dy/L,m=(bz-az)/L,am=Math.abs(m),llano=am<=0.012,bola=p.bola,sm=m/Math.sqrt(1+m*m),tabla=!llano&&!plano&&!bola?simPend(p,am):null,kq=96/R;
  const i0=Math.max(0,Math.ceil((Math.min(ax,bx)-R-x0)/rx)),i1=Math.min(nx-1,Math.floor((Math.max(ax,bx)+R-x0)/rx)),
    j0=Math.max(0,Math.ceil((Math.min(ay,by)-R-sg.y0)/sg.ry)),j1=Math.min(sg.ny-1,Math.floor((Math.max(ay,by)+R-sg.y0)/sg.ry));if(i0>i1||j0>j1)return;
  let ti0=nx,ti1=-1,tj0=-1,tj1=-1;
  for(let j=j0;j<=j1;j++){
    const yy=sg.y0+j*sg.ry-ay;let a=i0,b=i1;
    // de la fila, sólo la franja que queda a menos de un radio de la línea del centro
    if(uy>1e-9||uy<-1e-9){const c=yy*ux,x1=(c-R)/uy,x2=(c+R)/uy;a=Math.max(a,Math.ceil((ax+Math.min(x1,x2)-x0)/rx));b=Math.min(b,Math.floor((ax+Math.max(x1,x2)-x0)/rx));}
    else if(Math.abs(yy)>R)continue;
    let toco=false,xx=x0+a*rx-ax,k=j*nx+a;
    for(let i=a;i<=b;i++,xx+=rx,k++){
      const q=yy*ux-xx*uy,q2=q*q;if(q2>R2)continue;
      const s=xx*ux+yy*uy,wm=Math.sqrt(R2-q2);let lo=s-L,hi=s;if(lo<-wm)lo=-wm;if(hi>wm)hi=wm;if(lo>hi)continue;
      let w=0;
      if(!llano){if(plano)w=m>0?wm:-wm;else if(bola)w=wm*sm;else{const t=(q<0?-q:q)*kq,ti=t|0;w=(tabla[ti]+(tabla[ti+1]-tabla[ti])*(t-ti))*wm;if(m<0)w=-w;}}
      if(w<lo)w=lo;else if(w>hi)w=hi;
      let z=az+m*(s-w);
      if(!plano){const v=1-Math.sqrt(q2+w*w)*iR,u=v>0?Math.sqrt(v)*N:0,ui=u|0;z+=lut[ui]+(lut[ui+1]-lut[ui])*(u-ui);}
      if(z<H[k]){H[k]=z<zb?zb:z;toco=true;}
    }
    if(toco){if(a<ti0)ti0=a;if(b>ti1)ti1=b;if(tj0<0)tj0=j;tj1=j;}
  }
  if(tj1>=0)ensucia(sg,ti0,ti1,tj0,tj1);
}
/* 4.º eje con la fresa apuntando al eje de giro: punta en la posición tx, a radio rt y ángulo th.
   Una celda que no queda justo bajo el eje de la fresa se acerca a él conforme baja su radio (su distancia de lado es
   radio × seno del ángulo), así que el radio final se busca repitiendo la cuenta hasta que ya no cambia. */
function estampaRot(sg,p,tx,rt,th){
  const R=p.R,nt=sg.nt,rx=sg.rx,Rg=sg.Rg,dT=sg.dT;
  const i0=Math.max(0,Math.ceil((tx-R-sg.x0)/rx)),i1=Math.min(sg.nx-1,Math.floor((tx+R-sg.x0)/rx));if(i0>i1)return;
  let tn=th%6.283185307179586;if(tn<0)tn+=6.283185307179586;
  const jc=Math.round(tn/dT),de=jc*dT-tn,sd=Math.sin(de),cd=Math.cos(de);
  const w=Math.min((nt>>1)-1,Math.ceil(Math.asin(Math.min(1,R/Math.max(rt,R)))/dT)+1);
  const lut=p.lut,N=p.N,iR=p.iR,R2=p.R2,plano=p.plano;let toco=false;
  for(let dj=-w;dj<=w;dj++){
    const a=dj<0?-dj:dj,s0=dj<0?-sg.sn[a]:sg.sn[a],c0=sg.cs[a],sD=s0*cd+c0*sd,cD=c0*cd-s0*sd;if(cD<0.05)continue;
    const sD2=sD*sD,icD=1/cD,j=((jc+dj)%nt+nt)%nt;let k=i0*nt+j,dx=sg.x0+i0*rx-tx;
    for(let i=i0;i<=i1;i++,k+=nt,dx+=rx){
      const r0=Rg[k],dx2=dx*dx;if(dx2+r0*r0*sD2>R2)continue;
      let rn=rt*icD;
      if(!plano){rn=r0;
        for(let it=0;it<12;it++){const v=1-Math.sqrt(dx2+rn*rn*sD2)*iR,u=v>0?Math.sqrt(v)*N:0,ui=u|0,nv=(rt+lut[ui]+(lut[ui+1]-lut[ui])*(u-ui))*icD;
          if(nv>=rn)break;if(rn-nv<4e-4){rn=nv;break;}rn=nv;}}
      if(rn<r0){Rg[k]=rn>0?rn:0;toco=true;}
    }
  }
  if(toco){if(jc-w<0||jc+w>=nt)ensucia(sg,0,nt-1,i0,i1);else ensucia(sg,jc-w,jc+w,i0,i1);}
}
/* La pieza gira bajo la fresa casi sin avanzar: entre los dos ángulos queda el perfil de la fresa, sin ondas. */
function barrerRotA(sg,p,xa,ra,tha,xb,rb,thb){
  if(thb<tha){let t=tha;tha=thb;thb=t;t=xa;xa=xb;xb=t;t=ra;ra=rb;rb=t;}
  const dT=sg.dT,nt=sg.nt,ja=Math.ceil(tha/dT),jb=Math.min(Math.floor(thb/dT),ja+nt-1);if(jb<ja)return;
  const R=p.R,rx=sg.rx,Rg=sg.Rg,nx1=sg.nx-1,lut=p.lut,N=p.N,iR=p.iR,plano=p.plano,span=thb-tha;let toco=false;
  for(let jj=ja;jj<=jb;jj++){
    const f=span>1e-12?(jj*dT-tha)/span:0,x=xa+(xb-xa)*f,rt=ra+(rb-ra)*f,j=((jj%nt)+nt)%nt;
    const i0=Math.max(0,Math.ceil((x-R-sg.x0)/rx)),i1=Math.min(nx1,Math.floor((x+R-sg.x0)/rx));
    for(let i=i0;i<=i1;i++){const k=i*nt+j;let rn=rt;
      if(!plano){let d=sg.x0+i*rx-x;if(d<0)d=-d;const v=1-d*iR,u=v>0?Math.sqrt(v)*N:0,ui=u|0;rn+=lut[ui]+(lut[ui+1]-lut[ui])*(u-ui);}
      if(rn<Rg[k]){Rg[k]=rn>0?rn:0;toco=true;}}
  }
  if(toco){const i0=Math.max(0,Math.ceil((Math.min(xa,xb)-R-sg.x0)/rx)),i1=Math.min(nx1,Math.floor((Math.max(xa,xb)+R-sg.x0)/rx));
    const a=((ja%nt)+nt)%nt,b=((jb%nt)+nt)%nt;if(a<=b&&jb-ja<nt-1)ensucia(sg,a,b,i0,i1);else ensucia(sg,0,nt-1,i0,i1);}
}
/* 4.º eje, caso general: la fresa (apuntando al eje de giro) va de (x1, radio r1, ángulo t1) a (x2, r2, t2) girando,
   avanzando y cambiando de radio a la vez. Alrededor de cada celda la superficie se «desenrolla» (largo × arco) y ahí es
   el mismo barrido que en 3 ejes; se prueban dos posiciones de la fresa —la que le pasa más cerca y la que más baja por
   la pendiente del tramo— y se toma la más honda. Como el arco depende del radio de la celda, se repite hasta que el
   radio ya no cambia. */
function barrerRot(sg,p,x1,r1,t1,x2,r2,t2){
  const dth=t2-t1,trozos=Math.ceil(Math.abs(dth)/0.1); // de 6° en 6°: desenrollar sólo vale para ángulos chicos
  if(trozos>1){for(let k=0;k<trozos;k++){const a=k/trozos,b=(k+1)/trozos;barrerRot(sg,p,x1+(x2-x1)*a,r1+(r2-r1)*a,t1+dth*a,x1+(x2-x1)*b,r1+(r2-r1)*b,t1+dth*b);}return;}
  const dxm=x2-x1,dr=r2-r1,rmin=Math.min(r1,r2);
  if(Math.abs(dxm)<1e-7&&Math.abs(dth)*Math.max(r1,r2)<1e-7){estampaRot(sg,p,x1,rmin,t1);return;} // sólo entra o sale: queda la huella en lo más hondo
  const R=p.R,R2=p.R2,nt=sg.nt,rx=sg.rx,Rg=sg.Rg,dT=sg.dT,lut=p.lut,N=p.N,iR=p.iR,plano=p.plano,bola=p.bola,kq=96/R;
  const i0=Math.max(0,Math.ceil((Math.min(x1,x2)-R-sg.x0)/rx)),i1=Math.min(sg.nx-1,Math.floor((Math.max(x1,x2)+R-sg.x0)/rx));if(i0>i1)return;
  const alc=Math.asin(Math.min(1,R/Math.max(rmin,R))),ja=Math.floor((Math.min(t1,t2)-alc)/dT),jb=Math.min(Math.ceil((Math.max(t1,t2)+alc)/dT),ja+nt-1);
  let toco=false,tabla=null,tam=-1;
  for(let jj=ja;jj<=jb;jj++){
    const D1=jj*dT-t1,sD1=Math.sin(D1),j=((jj%nt)+nt)%nt;if(Math.cos(D1)<0.05)continue;
    let k=i0*nt+j,X=sg.x0+i0*rx-x1;
    for(let i=i0;i<=i1;i++,k+=nt,X+=rx){
      const r0=Rg[k];if(r0<=rmin)continue;
      let r=r0;
      for(let it=0;it<10;it++){
        // el tramo y la celda sobre la superficie desenrollada a este radio: s a lo largo del tramo, q de lado
        const La=r*dth,L=Math.sqrt(dxm*dxm+La*La),A=r*sD1,ux=dxm/L,ua=La/L,q=A*ux-X*ua,q2=q*q;if(q2>R2)break;
        const s=X*ux+A*ua,wm=Math.sqrt(R2-q2);let lo=s-L,hi=s;if(lo<-wm)lo=-wm;if(hi>wm)hi=wm;if(lo>hi)break;
        const m=dr/L,am=m<0?-m:m;let nv=Infinity;
        for(let c=0;c<2;c++){
          let w=0; // c=0: la posición que le pasa más cerca
          if(c){if(am<=0.012)break; // c=1: la que más baja por la pendiente
            if(plano)w=m>0?wm:-wm;else if(bola)w=wm*m/Math.sqrt(1+m*m);
            else{if(tam!==am){tabla=simPend(p,am);tam=am;}const t=(q<0?-q:q)*kq,ti=t|0;w=(tabla[ti]+(tabla[ti+1]-tabla[ti])*(t-ti))*wm;if(m<0)w=-w;}}
          if(w<lo)w=lo;else if(w>hi)w=hi;
          const f=(s-w)/L,D=D1-f*dth,D2=D*D,sD=D*(1-D2/6+D2*D2/120),cD=1-D2/2+D2*D2/24,dx=X-f*dxm,y=r*sD;let d2=dx*dx+y*y;
          if(d2>R2){if(d2>R2*1.04)continue;d2=R2;} // el desenrollado no es exacto (arco contra cuerda): un pelo fuera de la orilla cuenta como orilla
          let v=r1+dr*f;if(!plano){const e=1-Math.sqrt(d2)*iR,u=e>0?Math.sqrt(e)*N:0,ui=u|0;v+=lut[ui]+(lut[ui+1]-lut[ui])*(u-ui);}
          v/=cD;if(v<nv)nv=v;
        }
        if(nv>=r)break;if(r-nv<4e-4){r=nv;break;}r=nv;
      }
      if(r<r0){Rg[k]=r>0?r:0;toco=true;}
    }
  }
  if(toco){const a=((ja%nt)+nt)%nt,b=((jb%nt)+nt)%nt;if(a<=b&&jb-ja<nt-1)ensucia(sg,a,b,i0,i1);else ensucia(sg,0,nt-1,i0,i1);}
}
/* Fresa inclinada (5 ejes) o que no apunta al eje de giro (caras indexadas): estampas con la punta aproximada por esferas. */
function cutAt(T,a,tl=tool()){
  const sg=S.sg;const R=tl.D/2;const {R:Re}=cutterRadii(tl);let dirty=false;
  if(sg.type==='top'){
    if(a[2]>0.9995){estampaTop(sg,simPerfil(tl),T[0],T[1],T[2]);return false;}
    const re=Math.max(Re,R*0.5);const nk=Math.max(1,Math.min(10,Math.ceil(Math.max(0,sg.z0-T[2])/re)+1));
    for(let s=0;s<nk;s++){const C=V.madd(T,a,re*(1+s));const i0=Math.max(0,Math.floor((C[0]-re-sg.x0)/sg.rx)),i1=Math.min(sg.nx-1,Math.ceil((C[0]+re-sg.x0)/sg.rx)),j0=Math.max(0,Math.floor((C[1]-re-sg.y0)/sg.ry)),j1=Math.min(sg.ny-1,Math.ceil((C[1]+re-sg.y0)/sg.ry));
      let toco=false;
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const x=sg.x0+i*sg.rx,y=sg.y0+j*sg.ry;const d2=(x-C[0])**2+(y-C[1])**2;if(d2>re*re)continue;const z=C[2]-Math.sqrt(re*re-d2);const k=j*sg.nx+i;if(z<sg.H[k]){sg.H[k]=Math.max(z,sg.zb);toco=true;}}
      if(toco){ensucia(sg,i0,i1,j0,j1);dirty=true;}}
  }else{
    const re=Math.max(Re,R*0.5);const rt=Math.hypot(T[1],T[2]),rStock=S.stock.r;const nk=Math.max(1,Math.min(12,Math.ceil(Math.max(0,rStock-rt)/re)+1));
    for(let sI=0;sI<nk;sI++){const C=V.madd(T,a,re*(1+sI));const rc=Math.hypot(C[1],C[2]),thc=Math.atan2(C[1],C[2]);
      const i0=Math.max(0,Math.floor((C[0]-re-sg.x0)/sg.rx)),i1=Math.min(sg.nx-1,Math.ceil((C[0]+re-sg.x0)/sg.rx));const w=Math.min((sg.nt>>1)-1,Math.ceil(Math.asin(Math.min(1,re/Math.max(rc,re)))/sg.dT)+1);const jc=Math.round(((thc%(2*Math.PI))+2*Math.PI)%(2*Math.PI)/sg.dT);
      let toco=false;
      for(let i=i0;i<=i1;i++){const x=sg.x0+i*sg.rx;for(let dj=-w;dj<=w;dj++){const j=((jc+dj)%sg.nt+sg.nt)%sg.nt;const k=i*sg.nt+j;const th=j*sg.dT,s=Math.sin(th),c=Math.cos(th);
        const b=-(C[1]*s+C[2]*c);const w0=(x-C[0])**2+C[1]**2+C[2]**2-re*re;const disc=b*b-w0;if(disc<0)continue;const sq=Math.sqrt(disc);const rin=-b-sq;const r0=sg.Rg[k];if(rin<r0&&(a[1]*s+a[2]*c)>0.2){sg.Rg[k]=Math.max(rin,0);toco=true;}}}
      if(toco){if(jc-w<0||jc+w>=sg.nt)ensucia(sg,0,sg.nt-1,i0,i1);else ensucia(sg,jc-w,jc+w,i0,i1);dirty=true;}}
  }
  return dirty;
}
/* Corta el tramo de A a B entre las fracciones fa y fb, con el barrido que le toca. */
const SIMC={i:-1,f:0,tid:null,tl:null};
function cortarTramo(A,B,fa,fb,idx){
  const sg=S.sg;if(SIMC.tid!==B.tid||!SIMC.tl){SIMC.tid=B.tid;SIMC.tl=toolById(B.tid);}
  const tl=SIMC.tl,p=simPerfil(tl),seguido=(SIMC.i===idx&&Math.abs(SIMC.f-fa)<1e-9)||(SIMC.i===idx-1&&SIMC.f>=1&&fa<=0);SIMC.i=idx;SIMC.f=fb;
  const pa=A.p,pb=B.p;
  if(sg.type==='top'){
    if(A.a[2]>0.9995&&B.a[2]>0.9995){
      barrerTop(sg,p,pa[0]+(pb[0]-pa[0])*fa,pa[1]+(pb[1]-pa[1])*fa,pa[2]+(pb[2]-pa[2])*fa,pa[0]+(pb[0]-pa[0])*fb,pa[1]+(pb[1]-pa[1])*fb,pa[2]+(pb[2]-pa[2])*fb);return;}
  }else{
    const ra=Math.hypot(pa[1],pa[2]),rb=Math.hypot(pb[1],pb[2]);
    const radial=(q,r)=>Math.abs(q.a[0])<0.02&&(r<1e-6||(q.a[1]*q.p[1]+q.a[2]*q.p[2])/r>0.999);
    if(radial(A,ra)&&radial(B,rb)){
      // la máquina mueve X, el radio y el ángulo en línea recta: se interpola igual
      const ta=ra<1e-6?Math.atan2(pb[1],pb[2]):Math.atan2(pa[1],pa[2]);let dth=rb<1e-6||ra<1e-6?0:Math.atan2(pb[1],pb[2])-ta;dth=Math.atan2(Math.sin(dth),Math.cos(dth));
      const x1=pa[0]+(pb[0]-pa[0])*fa,x2=pa[0]+(pb[0]-pa[0])*fb,r1=ra+(rb-ra)*fa,r2=ra+(rb-ra)*fb,t1=ta+dth*fa,t2=ta+dth*fb;
      const rr=Math.max(r1,r2,p.R),arco=Math.abs(t2-t1)*rr,ax=Math.abs(x2-x1);
      // gira casi sin avanzar ni cambiar de radio (lo normal al tornear en espiral): entre los dos ángulos queda el perfil de la fresa
      if(ax<=0.35*sg.rx&&arco>1e-7&&Math.abs(r2-r1)<=0.012*arco){if(!seguido)estampaRot(sg,p,x1,r1,t1);barrerRotA(sg,p,x1,r1,t1,x2,r2,t2);estampaRot(sg,p,x2,r2,t2);}
      else barrerRot(sg,p,x1,r1,t1,x2,r2,t2);
      return;}
  }
  const paso=Math.max(cutterRadii(tl).R*0.45,tl.D*0.15,0.2),L=Math.max(B.len||0,V.dist(pa,pb))*(fb-fa),n=Math.max(1,Math.ceil(L/paso));
  for(let k=seguido?1:0;k<=n;k++){const f=fa+(fb-fa)*k/n;cutAt(V.lerp(pa,pb,f),V.norm(V.lerp(A.a,B.a,f)),tl);}
}

/* ---- trayectoria visual ---- */
function buildPathObjects(){
  while(pathGroup.children.length){const c=pathGroup.children.pop();c.geometry.dispose();c.material.dispose();}
  const mv=S.moves;if(!mv||!mv.length)return;
  const cPath=new THREE.Color(cssVar('--path')),cRough=new THREE.Color(cssVar('--rough')),cWarn=new THREE.Color(cssVar('--warn')),cBad=new THREE.Color(cssVar('--bad')),cRapid=new THREE.Color(cssVar('--rapid'));
  const fp=[],fc=[],rp=[];
  for(let i=1;i<mv.length;i++){const a=mv[i-1].p,b=mv[i].p;
    if(mv[i].t==='R'){rp.push(...a,...b);continue;}
    const s=mv[i].st;const col=mv[i].kfail||s>=2?cBad:s===1?cWarn:mv[i].rough?cRough:cPath;fp.push(...a,...b);fc.push(col.r,col.g,col.b,col.r,col.g,col.b);}
  const g1=new THREE.BufferGeometry();g1.setAttribute('position',new THREE.Float32BufferAttribute(fp,3));g1.setAttribute('color',new THREE.Float32BufferAttribute(fc,3));
  pathGroup.add(new THREE.LineSegments(g1,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0.9})));
  const g2=new THREE.BufferGeometry();g2.setAttribute('position',new THREE.Float32BufferAttribute(rp,3));
  const rl=new THREE.LineSegments(g2,new THREE.LineDashedMaterial({color:cRapid,dashSize:1.5,gapSize:1.5,transparent:true,opacity:0.55}));rl.computeLineDistances();pathGroup.add(rl);
  // agujas de eje
  if(needleObj){workGroup.remove(needleObj);needleObj.geometry.dispose();}
  const feedIdx=[];for(let i=0;i<mv.length;i++)if(mv[i].t==='F')feedIdx.push(i);
  const every=Math.max(1,Math.ceil(feedIdx.length/1400));const np=[],nc=[];const Ln=Math.max(4,(S.M?.diag||100)*0.05);
  for(let q=0;q<feedIdx.length;q+=every){const m=mv[feedIdx[q]];const col=m.st===1?cWarn:m.st>=2?cBad:cPath;np.push(...m.p,...V.madd(m.p,m.a,Ln));nc.push(col.r,col.g,col.b,col.r,col.g,col.b);}
  const g3=new THREE.BufferGeometry();g3.setAttribute('position',new THREE.Float32BufferAttribute(np,3));g3.setAttribute('color',new THREE.Float32BufferAttribute(nc,3));
  needleObj=new THREE.LineSegments(g3,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:0.7}));workGroup.add(needleObj);
  applyVisibility();
}
function buildToolMesh(tl=tool()){
  while(toolGroup.children.length){const c=toolGroup.children.pop();c.geometry.dispose();}
  SIM.shown=tl.id;const R=tl.D/2;const pts=[];const n=24;
  for(let i=0;i<=n;i++){const d=R*i/n;const h=toolH(tl,d);pts.push(new THREE.Vector2(Math.max(d,0.001),h));}
  pts.push(new THREE.Vector2(R,tl.fluteLen));pts.push(new THREE.Vector2(0.001,tl.fluteLen));
  const cut=new THREE.Mesh(new THREE.LatheGeometry(pts,40),MAT.cutter);cutterMesh=cut;toolGroup.add(cut);
  const shL=Math.max(0.5,tl.stickout-tl.fluteLen);const sh=new THREE.Mesh(new THREE.CylinderGeometry(tl.shankD/2,tl.shankD/2,shL,32),MAT.shank);sh.position.y=tl.fluteLen+shL/2;toolGroup.add(sh);
  const hg=new THREE.CylinderGeometry(tl.holderD/2,tl.holderD/2*0.72,tl.holderLen,40);holderMesh=new THREE.Mesh(hg,MAT.holder);holderMesh.position.y=tl.stickout+tl.holderLen/2;toolGroup.add(holderMesh);
  // cuerpo del husillo con las medidas de la máquina (las mismas que usa la revisión de choques)
  const mq=S.machine||{};const spD=mq.spD===undefined?80:+mq.spD||0,spL=mq.spL===undefined?120:+mq.spL||0;const sR=spD>tl.holderD?spD/2:tl.holderD*0.75,sL=spD>tl.holderD&&spL>0?spL:40;
  const sp=new THREE.Mesh(new THREE.CylinderGeometry(sR,sR,sL,40),MAT.fixture);sp.position.y=tl.stickout+tl.holderLen+sL/2;toolGroup.add(sp);
  toolGroup.userData.holder=[holderMesh,sp];
  applyVisibility();
}
/* Mapa de colores de lo cortado contra la pieza: verde = igual a la pieza, azul = sobra material (más azul, más
   sobra; tope a 2 mm), rojo = el programa cortó de más. Se dibuja sobre lo cortado, con los datos de cutCompare. */
let cmpMesh=null;
function buildCompareMesh(){
  if(cmpMesh){workGroup.remove(cmpMesh);cmpMesh.geometry.dispose();cmpMesh.material.dispose();cmpMesh=null;}
  const mp=S.cmp&&S.cmp.checked&&S.cmp.map;if(!mp)return;
  const{gx,gy,dev,alt,cyl}=mp;const pos=new Float32Array(gx*gy*3),col=new Float32Array(gx*gy*3),idx=[];
  for(let j=0;j<gy;j++)for(let i=0;i<gx;i++){const c=j*gx+i,h=alt[c]+0.06,x=mp.x0+i*mp.step+mp.off; // apenas encima, para que no parpadee con el material
    if(cyl){const th=j*mp.dT;pos[c*3]=x;pos[c*3+1]=h*Math.sin(th);pos[c*3+2]=h*Math.cos(th);}else{pos[c*3]=x;pos[c*3+1]=mp.y0+j*mp.step+mp.off;pos[c*3+2]=h;}
    const d=dev[c];let r=0.16,g=0.72,b=0.38;
    if(d<0){r=0.93;g=0.18;b=0.16;}else if(d>0){const u=0.35+0.65*Math.min(1,d/2);r=0.16+0.02*u;g=0.72-0.34*u;b=0.38+0.57*u;}
    col[c*3]=r;col[c*3+1]=g;col[c*3+2]=b;}
  const ok=c=>!Number.isNaN(dev[c]);const jn=cyl?gy:gy-1;
  for(let j=0;j<jn;j++)for(let i=0;i<gx-1;i++){const a=j*gx+i,b2=a+1,c=((j+1)%gy)*gx+i,d=c+1;if(ok(a)&&ok(b2)&&ok(c)&&ok(d))idx.push(a,b2,d,a,d,c);}
  if(!idx.length)return;
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setAttribute('color',new THREE.BufferAttribute(col,3));geo.setIndex(new THREE.Uint32BufferAttribute(idx,1));
  geo.computeVertexNormals(); // con luz, para que se siga leyendo la forma de la pieza
  cmpMesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));cmpMesh.renderOrder=3;workGroup.add(cmpMesh);applyVisibility();
}
/* ---------------- Dos caras: la pieza terminada (lo que dejan la cara A y la cara B juntas) ----------------
   Al calcular la cara A se guarda lo que quedó del material visto desde arriba. Al calcular la cara B se voltea ese mapa
   (pasa a ser el lado de abajo) y se junta con el de la cara B: lo que queda entre los dos es la pieza con su marco y puentes. */
let dosMesh=null;
function dosFirma(dos){const k=S.stock;return[S.partName,k.min.map(v=>v.toFixed(2)),k.max.map(v=>v.toFixed(2)),dos.eje,dos.plano,S.scale,S.rotSeq.join('')].join('|');}
function dosGuardarOArmar(G){ // G: rejilla del material que dejó esta cara
  if(dosMesh){workGroup.remove(dosMesh);dosMesh.geometry.dispose();dosMesh.material.dispose();dosMesh=null;}
  const bt=document.querySelector('#viewToggles [data-v="dos"]');const fin=()=>{if(bt){bt.hidden=!dosMesh;if(!dosMesh){VIS.dos=false;bt.classList.remove('on');}}applyVisibility();};
  const dos=S.strat.kind==='top3'&&S.dosInfo?dosOf(S.strat):null;if(!dos||!G||!S.stock||S.stock.type!=='box'){if(!dos)S.dosA=null;return fin();}
  const firma=dosFirma(dos);
  if(dos.lado==='A'){S.dosA={H:Float32Array.from(G.Hx||G.H),nx:G.nx,ny:G.ny,firma};return fin();}
  const A=S.dosA;if(!A||A.firma!==firma||A.nx!==G.nx||A.ny!==G.ny)return fin();
  const nx=G.nx,ny=G.ny,n=nx*ny,zT=S.stock.max[2],zB=S.stock.min[2],ejeY=dos.eje==='y';
  const top=new Float32Array(n),bot=new Float32Array(n),hay=new Uint8Array(n);
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,ca=ejeY?j*nx+(nx-1-i):(ny-1-j)*nx+i;
    let t=Math.min(zT,Math.max(zB,(G.Hx||G.H)[c])),b=Math.min(zT,Math.max(zB,zT+zB-A.H[ca])); // los barrenos de registro pasan del material hacia la cama: aquí sólo cuenta lo que queda dentro del bloque
    if(t>b+0.05)hay[c]=1;else t=b=(t+b)/2; // donde las dos caras se encontraron no queda material: las dos pieles se juntan ahí
    top[c]=t;bot[c]=b;}
  const pos=new Float32Array(n*6),idx=[];
  for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){const c=j*nx+i,x=G.x0+(i+0.5)*G.cell,y=G.y0+(j+0.5)*G.cell;
    pos[c*3]=x;pos[c*3+1]=y;pos[c*3+2]=top[c];pos[(n+c)*3]=x;pos[(n+c)*3+1]=y;pos[(n+c)*3+2]=bot[c];}
  for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const a=j*nx+i,b=a+1,c=a+nx,d=c+1;if(!(hay[a]||hay[b]||hay[c]||hay[d]))continue;
    idx.push(a,b,d,a,d,c,n+a,n+d,n+b,n+a,n+c,n+d);}
  // orillas del bloque: se cierran con paredes
  const pared=(a,b)=>{if(hay[a]||hay[b])idx.push(a,n+a,n+b,a,n+b,b);};
  for(let i=0;i<nx-1;i++){pared(i,i+1);pared((ny-1)*nx+i+1,(ny-1)*nx+i);}for(let j=0;j<ny-1;j++){pared((j+1)*nx,j*nx);pared(j*nx+nx-1,(j+1)*nx+nx-1);}
  if(!idx.length)return fin();
  const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(pos,3));geo.setIndex(new THREE.Uint32BufferAttribute(idx,1));geo.computeVertexNormals();
  dosMesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({color:0xc9a26b,side:THREE.DoubleSide}));workGroup.add(dosMesh);
  let celdas=0;for(let c=0;c<n;c++)celdas+=hay[c];S.dosVista={celdas,total:n};
  fin();}
const VIS={part:true,stock:true,path:true,needles:false,holder:true,machine:false,compare:false,dos:false};
function applyVisibility(){
  // con «Comparar» encendido se esconden la pieza y el bruto: taparían el mapa (el bruto empieza entero) o se encimarían con él
  const dosOn=VIS.dos&&!!dosMesh,cmpOn=(VIS.compare&&!!cmpMesh)||dosOn;
  if(partMesh)partMesh.visible=VIS.part&&!cmpOn;if(stockMesh)stockMesh.visible=VIS.stock&&!cmpOn;if(cmpMesh)cmpMesh.visible=VIS.compare&&!dosOn;if(dosMesh)dosMesh.visible=dosOn;
  {const leyCmp=VIS.compare&&!!cmpMesh&&!dosOn;document.querySelectorAll('#legend span').forEach(e=>{e.hidden=e.hasAttribute('data-cmp')?!leyCmp:leyCmp;});}pathGroup.visible=VIS.path;if(needleObj)needleObj.visible=VIS.needles;
  (toolGroup.userData.holder||[]).forEach(o=>o.visible=VIS.holder);
}
function fitKeep(){
  const M=S.M,c=S.frame==='top'?[0,0,M.bmin[2]/2]:[0,0,0],k=S.camDiag>0?M.diag/S.camDiag:1;
  const v=camera.position.clone().sub(controls.target).multiplyScalar(k);controls.target.set(...c);camera.position.copy(controls.target).add(v);controls.update();
}
function fitView(kind){
  if(!S.M)return;const M=S.M;const c=S.frame==='top'?[0,0,(M.bmin[2])/2]:[0,0,0];const d=M.diag*1.35+40;
  const dirs={iso:[0.62,-0.78,0.55],top:[0,-0.0001,1],front:[0,-1,0.12],side:[1,0,0.12]};if(typeof rotYOn==='function'&&rotYOn())dirs.iso=[0.9,-0.4,0.5]; // pieza a lo largo de Y: se mira de costado para que el mandril no la tape
  const v=V.norm(dirs[kind]||dirs.iso),lejos=d*(typeof MONTAR!=='undefined'?MONTAR.lejos:1); // con la barra de montar abierta la pieza se aleja un poco para caber arriba de ella
  camera.position.set(c[0]+v[0]*lejos,c[1]+v[1]*lejos,c[2]+v[2]*lejos);controls.target.set(...c);controls.update();
}

/* =========================================================
   SIMULACIÓN
   ========================================================= */
const SIM={t:0,playing:false,mult:60,cutIdx:0,cutFrac:0,resetting:false,alFinal:false};
function simTotal(){return S.moves&&S.moves.length?S.moves[S.moves.length-1].cum:0;}
function moveAt(t){const mv=S.moves;let lo=1,hi=mv.length-1;if(t<=0)return 0;while(lo<hi){const m=(lo+hi)>>1;if(mv[m].cum<t)lo=m+1;else hi=m;}return lo;}
function poseAt(t){
  const mv=S.moves;const i=moveAt(t);if(i===0)return{p:mv[0].p,a:mv[0].a,ang:mv[0].ang,i:0,f:1};
  const A=mv[i-1],B=mv[i];const dur=B.cum-A.cum;const f=dur>0?clamp((t-A.cum)/dur,0,1):1;
  return{p:V.lerp(A.p,B.p,f),a:V.norm(V.lerp(A.a,B.a,f)),ang:B.ang.map((v,q)=>A.ang[q]+(v-A.ang[q])*f),i,f};
}
function advanceCut(ti,tf,ms){
  // aplica remoción desde (cutIdx,cutFrac) hasta (ti,tf); «ms» es el tiempo que puede gastar en este cuadro.
  // Devuelve false si se le acabó el tiempo: en el siguiente cuadro sigue donde se quedó.
  const mv=S.moves,t0=now();let n=0,fin=true;
  while(SIM.cutIdx<ti||(SIM.cutIdx===ti&&SIM.cutFrac<tf-1e-9)){
    const i=SIM.cutIdx;if(i<=0||i>=mv.length){SIM.cutIdx=Math.max(1,i+1);SIM.cutFrac=0;if(i>=mv.length)break;continue;}
    const B=mv[i],end=i<ti?1:tf;
    if(B.t!=='R')cortarTramo(mv[i-1],B,SIM.cutFrac,end,i); // cada tramo quita material con su propia fresa
    if(end>=1){SIM.cutIdx++;SIM.cutFrac=0;}else{SIM.cutFrac=end;break;}
    if((++n&7)===0&&now()-t0>ms){fin=false;break;}
  }
  syncStockGeo(false);return fin;
}
function resetStockCut(){const sg=S.sg;if(sg.H)sg.H.fill(S.stock.max?.[2]??0);if(sg.Rg)fillStockR(sg);SIM.cutIdx=1;SIM.cutFrac=0;SIMC.i=-1;syncStockGeo(true);}
/* Después de calcular: si la fresa o el paso piden otro tamaño de mapa se arma de nuevo; si no, sólo se limpia. */
function simPreparar(){const m=simMedidas(),g=S.sg;if(!g||g.nx!==m.nx||(g.type==='top'?g.ny!==m.ny:g.nt!==m.nt)){buildStock();applyVisibility();}else resetStockCut();}
let lastFrame=now();
let rootG=null;
/* Rotativo paralelo a Y (routers 1325 largos): la trayectoria se calcula con la pieza a lo largo de X y el
   posprocesador la gira 90° (X sale como −Y, Y como X). La vista hace el mismo giro, así la pieza, el mandril
   y el contrapunto se ven a lo largo de Y, igual que en la máquina, y los ejes de colores son los del programa. */
const rotYOn=()=>S.machine.kin==='xyza'&&!!S.machine.rotY;
function syncRotY(){
  const on=rotYOn();const want=on?Math.PI/2:0;
  if(rootG&&rootG.rotation.z!==want){rootG.rotation.z=want;rootG.updateMatrixWorld(true);fitView('iso');} // al cambiar, la cámara se vuelve a acomodar
  if(axesHelper){const z=zeroOff();if(on)axesHelper.position.set(-z[1],z[0],z[2]);else axesHelper.position.set(z[0],z[1],z[2]);}
}
let lastBusyRender=0;
function frame(){
  const t=now();
  if(S.busy){if(t-lastBusyRender<600)return;lastBusyRender=t;}
  if(SIM.alFinal){if(t-lastBusyRender<300)return;lastBusyRender=t;lastFrame=t;controls.update();renderer.render(scene,camera);return;} // «ir al final»: sólo se enseña cómo va
  const real=t-lastFrame,dt=Math.min(0.1,real/1000);lastFrame=t;let trabajo=0;
  if(S.moves&&S.moves.length>1){
    const tot=simTotal();
    if(SIM.playing){SIM.t=Math.min(tot,SIM.t+dt*SIM.mult/60);if(SIM.t>=tot)setPlaying(false);}
    const pose=poseAt(SIM.t);
    advanceCut(pose.i,pose.f,SIM.playing?10:26);trabajo=now()-t;
    placeTool(pose);updateDRO(pose);
    if(!SIM.scrubbing)$('#simScrub').value=Math.round(SIM.t/tot*1000)||0;
    $('#simTime').textContent=`${fmtTime(SIM.t)} / ${fmtTime(tot)}`;
  }
  syncRotY();controls.update();const d0=now();renderer.render(scene,camera);simVigila(real,trabajo,now()-d0);
}
function placeTool(pose){
  const m=S.machine;let p=pose.p,a=pose.a;
  if(VIS.machine&&pose.ang&&m.kin!=='xyz'){
    const mm=kinMats(m.kin,pose.ang);const c=m.rc;const R=mm.R;
    const M4=new THREE.Matrix4().set(R[0],R[1],R[2],0,R[3],R[4],R[5],0,R[6],R[7],R[8],0,0,0,0,1);
    const T1=new THREE.Matrix4().makeTranslation(c[0],c[1],c[2]),T2=new THREE.Matrix4().makeTranslation(-c[0],-c[1],-c[2]);
    workGroup.matrix.copy(T1.multiply(M4).multiply(T2));p=V.add(m3v(R,V.sub(p,c)),c);a=mm.ha;
  }else workGroup.matrix.identity();
  workGroup.matrixWorldNeedsUpdate=true;
  toolGroup.position.set(p[0],p[1],p[2]);toolGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(a[0],a[1],a[2]));
  const mv=S.moves[pose.i];const hot=mv&&(mv.st>=2||mv.kfail)&&mv.t!=='R';
  if(mv&&mv.tid!==undefined&&SIM.shown!==mv.tid)buildToolMesh(toolById(mv.tid)); // la fresa que se ve es la del tramo
  if(cutterMesh)cutterMesh.material=hot?MAT.hot:MAT.cutter;if(holderMesh)holderMesh.material=hot?MAT.hot:MAT.holder;
}
function updateDRO(pose){
  const m=S.machine,tl=toolById(S.moves[pose.i]?.tid),fd=feedsCalc(tl);const axes=KIN_AXES[m.kin];const tcp=useTCP();
  const mm=kinMats(m.kin,pose.ang||[]);const pm=linearOut({p:pose.p,R:mm.R,ha:mm.ha},m,tl,tcp);
  const ry=rotYOn(); // las coordenadas se muestran como salen en el programa
  const rows=[['X',ry?-pm[1]:pm[0]],['Y',ry?pm[0]:pm[1]],['Z',pm[2]],...axes.map((a,q)=>[ry?(m.rotLetter==='B'?'B':'A'):a,(pose.ang?.[q]||0)*(m.inv[q]?-1:1)])];
  const mv=S.moves[pose.i];const F=mv?.t==='R'?'RÁPIDO':(mv?.t==='P'?fd.plunge:fd.feed);
  rows.push(['F',F],['S',fd.rpm]);
  $('#droTable').innerHTML=rows.map(([k,v])=>`<tr><td class="ax">${k}</td><td class="v">${typeof v==='number'?(!Number.isFinite(v)?'—':k==='F'||k==='S'?v:v.toFixed(3)):v}</td></tr>`).join('');
  $('#droMode').textContent=`T${tl.num} · ${tcp?'TCP':'MÁQ'}`;
  const lo=S.gcode&&S.gcode.lineOf,ln=lo&&lo.length===S.moves.length?lo[pose.i]+1:0; // línea del archivo en la que va
  {// qué hace la máquina en este punto y, debajo, la línea del programa: en un solo renglón se cortaba («G0 · traslad…»)
    const dl=$('#droLine'),a=mv?(mv.t==='R'?'G0 · traslado rápido':mv.t==='P'?'G1 · entrada':'G1 · corte'):'—',b=mv&&ln?`línea ${ln.toLocaleString('es-MX')}`:'',k=a+'|'+b;
    if(dl.dataset.k!==k){dl.dataset.k=k;dl.textContent=a;if(b){dl.appendChild(document.createElement('br'));dl.appendChild(document.createTextNode(b));}}}
  const gl=$('#simLine');if(gl&&ln&&document.activeElement!==gl){gl.value=ln;gl.classList.remove('bad');}
}
function setPlaying(on){SIM.playing=on;$('#playIco').innerHTML=on?'<path d="M3 2h4v12H3zM9 2h4v12H9z"/>':'<path d="M4 2l10 6-10 6z"/>';
  if(on&&S.stock&&VIS.stock){MAT.stock.opacity=1;MAT.stock.transparent=false;MAT.stock.depthWrite=true;MAT.stock.needsUpdate=true;}}
function stockSolid(on){MAT.stock.opacity=on?1:0.22;MAT.stock.transparent=!on;MAT.stock.depthWrite=on;MAT.stock.needsUpdate=true;}

/* =========================================================
   FLUJO: calcular, verificar, informe
   ========================================================= */
function setBusy(txt,f){const b=$('#busy');if(txt===null){b.hidden=true;return;}b.hidden=false;$('#busyText').textContent=S.cancelar&&S.cancelable?'Cancelando…':txt;$('#busyBar').style.width=Math.round(clamp(f,0,1)*100)+'%';
  const c=$('#busyCancel');if(c)c.hidden=!S.cancelable;}
function compatError(){
  const k=S.strat.kind,kin=S.machine.kin;
  if((k==='rot4'||k==='idx4')&&!['xyza','ab_mixed'].includes(kin))return'La estrategia de 4 ejes necesita un eje rotativo A sobre X. Elige "4 ejes · rotativo A" o "5 ejes · rotativo A + cabezal B" en Máquina.';
  if(esCincoEjes(k)&&(kin==='xyz'||kin==='xyza'))return'Las estrategias de 5 ejes necesitan una máquina de 5 ejes. Cambia la cinemática en Máquina.';
  if((k==='top5'||k==='rot5')&&(tool().type==='vbit'||tool().type==='drill'))return'Para 5 ejes simultáneos usa una herramienta de bola, plana, toroidal o cónica de bola.';
  return null;
}
/* ---------------- Cálculo en un hilo aparte ----------------
   El cálculo corre en un Web Worker (lab-calculo-hilo.js): la pantalla no se congela, «Cancelar» es inmediato aunque el
   cálculo esté a media cuenta, y una pieza que no quepa en memoria no se lleva la página. Si el navegador no puede abrir
   el hilo, se calcula aquí mismo, como antes. */
const HILO={w:null,listo:false,no:false,pieza:null,id:0,falla:null};
function hiloCierra(){if(HILO.w)HILO.w.terminate();HILO.w=null;HILO.listo=false;HILO.pieza=null;}
function hiloAbre(){
  if(HILO.w)return Promise.resolve();
  return new Promise((ok,mal)=>{
    const src=n=>{const e=$(`script[src^="${n}"]`);return encodeURIComponent(e?e.getAttribute('src'):'');};
    const w=new Worker(`lab-calculo-hilo.js?v=r1&motor=${src('lab-01-motor')}&estrategias=${src('lab-02-estrategias')}`);HILO.w=w;
    const reloj=setTimeout(()=>mal(new Error('El hilo de cálculo no abrió.')),15000);
    HILO.falla=e=>{clearTimeout(reloj);mal(e);};
    w.onmessage=e=>{if(e.data.t==='listo'){clearTimeout(reloj);HILO.listo=true;HILO.falla=null;ok();}};
    w.onerror=e=>{if(e.preventDefault)e.preventDefault();clearTimeout(reloj);mal(new Error('El hilo de cálculo no abrió.'));};
  });
}
async function calculaAparte(){
  S.cancelar=false;S.cancelable=true;setBusy('Preparando el cálculo…',0.4);
  if(!HILO.no&&typeof Worker==='function'){
    let abierto=false;
    try{await hiloAbre();abierto=true;}
    catch(e){if(e&&e.message===CANCELADO)throw e;console.warn('Se calcula sin hilo aparte:',e);hiloCierra();HILO.no=true;}
    if(abierto){
      const w=HILO.w,id=++HILO.id,m={id,datos:datosDelCalculo()},pieza=HILO.pieza!==S.M;if(pieza)m.pieza=piezaDelCalculo();
      try{return await new Promise((ok,mal)=>{
          HILO.falla=mal;
          w.onmessage=e=>{const d=e.data;if(d.t==='avance')setBusy(d.txt,d.f);else if(d.id!==id)return;else if(d.t==='fin')ok(d.r);else if(d.t==='error'){const x=new Error(d.mensaje);x.name=d.nombre;mal(x);}};
          w.onerror=e=>{if(e.preventDefault)e.preventDefault();hiloCierra();mal(new Error('El cálculo no cupo en la memoria del navegador. Revisa que la medida de la pieza esté en milímetros, o usa un paso lateral más grande.'));};
          w.postMessage(m);HILO.pieza=S.M;});
      }catch(e){if(!e||e.name!=='Error')hiloCierra();throw e;} // tras un error raro se empieza con un hilo limpio
      finally{HILO.falla=null;}
    }
  }
  return armarTrabajo();
}
function cancelaCalculo(){
  if(!S.cancelable)return;S.cancelar=true;$('#busyText').textContent='Cancelando…';
  if(HILO.w){const f=HILO.falla;hiloCierra();HILO.falla=null;if(f)f(new Error(CANCELADO));}
}
async function compute(){
  if(S.busy||!S.rawPos)return;const err=compatError();if(err){renderIssues([{sev:'err',title:'No se puede calcular',cause:err,fix:''}]);toast('No se puede calcular. '+err);return;}
  S.busy=true;$$('#btnCompute,#btnCompute2').forEach(b=>b.disabled=true);setPlaying(false);
  if(typeof montarModo==='function'&&MONTAR.on)montarModo(false); // al calcular vuelve la barra de simulación
  try{
    if(!S.M||S.frame!==frameOf(S.strat.kind)||S.partDirty||!sujecionAlDia()){await preparePart();S.partDirty=false;}
    const firma=firmaDelCalculo();
    const r=await calculaAparte();
    // desde aquí se guarda el resultado: antes de este punto no se tocó nada de la trayectoria anterior
    if(r.mapa&&!r.cmp.map)Object.defineProperty(r.cmp,'map',{enumerable:false,value:r.mapa});
    S.moves=r.moves;S.job={res:r.res,kind:r.kind,ms:r.ms,toolId:r.toolId};S.jobStats=r.jobStats;S.cmp=r.cmp;S.hold=r.hold;S.registro=r.registro;S.dosInfo=r.dosInfo;
    S.rtool=r.rtool?S.tools.find(t=>t.id===r.rtool)||null:null;
    if(r.kind==='top3'&&S.dosInfo&&S.dosInfo.falta){const f=S.dosInfo.falta;toast(`Dos caras: el plano de unión deja ${nf(f.area/100,1)} cm² sin maquinar. Prueba con ${nf(f.pct,1)} %.`);}
    if(typeof syncExtrasUI==='function')try{syncExtrasUI();}catch(e){}
    try{dosGuardarOArmar(r.rejilla);}catch(e){console.error(e);}
    buildCompareMesh();{const bt=document.querySelector('#viewToggles [data-v="compare"]');if(bt)bt.hidden=!(S.cmp&&S.cmp.checked);}
    S.gcode=null;S.outs={};
    buildPathObjects();buildToolMesh();simPreparar();stockSolid(false);SIM.t=0;
    const movido=firmaDelCalculo()!==firma; // ¿cambió algo mientras se calculaba?
    S.stale=movido;refreshOutputs();renderReport();
    if(movido)toast('Cambiaste algo mientras se calculaba: esta trayectoria es con los valores anteriores. Pulsa Calcular trayectoria otra vez.');
    else{askPreview();avisaResultado();}
  }catch(e){if(e&&e.message===CANCELADO)toast(S.moves?'Cálculo cancelado. Se queda la trayectoria que ya tenías.':'Cálculo cancelado.');
    else{console.error(e);const causa=e&&e.name==='Error'&&e.message?e.message:'El programa no pudo terminar el cálculo con esta pieza y estos parámetros.'; // un error del navegador en inglés no ayuda a nadie
      renderIssues([{sev:'err',title:'No se pudo calcular',cause:causa,fix:'Revisa la malla y los parámetros. Si el archivo es muy grande, simplifícalo.'}]);toast('No se pudo calcular. '+causa);}}
  finally{S.cancelable=false;S.cancelar=false;setBusy(null);S.busy=false;$$('#btnCompute,#btnCompute2').forEach(b=>b.disabled=false);updateStale();}
}
/* Al terminar de calcular: un aviso con el resultado y, en celular, la vista 3D a la vista. En celular la página mide
   casi 3,000 px: quien pulsaba «Calcular» desde el paso 5 no veía ni el resultado ni la simulación (quedaban arriba,
   fuera de la pantalla) y parecía que el botón no había hecho nada. */
function avisaResultado(){
  const mal=$$('#issues li.err').length,ojo=$$('#issues li.warn').length,t=S.jobStats?fmtTime(S.jobStats.total):'';
  if(typeof acomodoResultado==='function')acomodoResultado();
  toast(mal?`Trayectoria calculada, pero hay ${mal===1?'un problema':mal+' problemas'} por revisar antes de cortar.`
    :`Trayectoria lista${t?' · '+t+' de maquinado':''}${ojo?` · ${ojo===1?'un aviso':ojo+' avisos'} por revisar`:''}`);
  try{if(matchMedia('(max-width:860px)').matches){const v=$('.view');if(v){const r=v.getBoundingClientRect();if(r.top<-40||r.top>innerHeight*0.45)v.scrollIntoView({block:'start',behavior:'smooth'});}}}catch(e){}
}
function refreshPost(){if(!S.moves)return;S.jobStats=annotateMoves(S.moves);S.jobStats.rapid=rapidCheck(S.moves,S.strat);S.gcode=null;S.outs={};refreshOutputs();renderReport();askPreview();}
function renderReport(){
  if(!S.M||!S.moves)return; // llegó una vista previa vieja mientras se cargaba otra pieza
  const js=S.jobStats,res=S.job?.res,m=S.machine,tl=tool(),fd=feedsCalc(),st=S.strat;if(!js||!res)return;
  const s5=res.stats5;const axes=KIN_AXES[m.kin];const feedPts=S.moves.filter(x=>x.t==='F').length;
  const collPts=S.moves.filter(x=>x.t!=='R'&&x.st>=2).length+ (st.skip&&s5?s5.coll:0);
  // en 4 ejes los choques con el plato o el contrapunto se explican aparte; aquí quedan los que son contra la pieza
  const suj=res.suj&&res.suj.checked?res.suj:null,choca=suj?suj.otros:res.choques;
  const k=[];
  if(typeof syncDinUI==='function')syncDinUI();
  k.push({l:'Tiempo real estimado',v:fmtTime(js.total)});
  if(js.totalPapel>0)k.push({l:'Distancia ÷ avance',v:fmtTime(js.totalPapel)});
  if(js.changes)k.push({l:'Cambios de fresa',v:String(js.changes)});
  k.push({l:'Corte',v:`${nf(js.lenCut/1000,1)} m`});
  k.push({l:'Puntos de corte',v:feedPts.toLocaleString('es-MX')});
  k.push({l:'Líneas G-code',v:S.gcode?S.gcode.total.toLocaleString('es-MX'):'…'});
  if(js.rapid)k.push({l:'Rápidos contra pieza',v:js.rapid.hits?String(js.rapid.hits):'Libre',c:js.rapid.hits?'bad':'ok'});
  if(res.rest){const r=res.rest;k.push({l:'Restos repasados',v:r.cells?`${nf(r.pct,1)} % · hasta ${nf(r.maxLeft,1)} mm`:'No había',c:'ok'});}
  // vueltas extra que la fresa da al pie de cada hombro para no dejar la cuña pegada a la pared (4.º eje continuo)
  if(res.costado)k.push({l:'Ejes a la vez',v:'X Y Z A',c:'ok'});
  if(res.cierres)k.push({l:'Cierre al pie de hombros',v:`${res.cierres} ${res.cierres===1?'anillo':'anillos'}`,c:'ok'});
  const cmp=S.cmp;
  if(cmp&&cmp.checked){k.push({l:'Cortó de más',v:cmp.gougeMax>0?`${nf(cmp.gougeMax,cmp.gougeMax<1?2:1)} mm`:'No',c:cmp.gougeMax>=0.2?'bad':cmp.gougeMax>0?'warn':'ok'});k.push({l:'Sobrante (95 %)',v:`${nf(cmp.excessP95,2)} mm`,c:cmp.excessP95>Math.max(0.5,(st.allow||0)+0.5)?'warn':'ok'});}
  if(S.hold&&S.hold.checked)k.push({l:'Porta contra material',v:S.hold.hits?String(S.hold.hits):'Libre',c:S.hold.hits?'bad':'ok'});
  if(js.rapid&&js.rapid.stock&&js.rapid.stock.checked)k.push({l:'Rápidos contra material',v:js.rapid.stock.hits?String(js.rapid.stock.hits):'Libre',c:js.rapid.stock.hits?'bad':'ok'});
  if(s5){k.push({l:'Reorientados',v:s5.adjusted.toLocaleString('es-MX'),c:s5.adjusted?'warn':'ok'});k.push({l:'Colisión sin resolver',v:(s5.coll).toLocaleString('es-MX'),c:s5.coll?'bad':'ok'});}
  else{const cc=choca;k.push({l:'Zanco / porta',v:cc?`${cc} pts`:'Libre',c:cc?'bad':'ok'});k.push({l:'Sin alcanzar',v:`${nf(res.unreachedPct,1)} %`,c:res.unreachedPct>2?'warn':'ok'});}
  const sinPlato=suj&&!(+m.plaD>0),sinPunto=suj&&!(+m.cpA>0),faltaBarra=suj?Math.max(suj.plato,suj.punto):0;
  if(suj){const duda=(sinPlato&&suj.cabePlato>0)||(sinPunto&&suj.cabePunto>0);k.push({l:'Plato y contrapunto',v:faltaBarra>0?`Faltan ${nf(faltaBarra,0)} mm`:duda?'Sin medir':'Libre',c:faltaBarra>0?'bad':duda?'warn':'ok'});}
  axes.forEach((a,q)=>{const r=js.rng[q];k.push({l:`Rango ${a}`,v:Number.isFinite(r[0])?`${r[0].toFixed(0)}…${r[1].toFixed(0)}°`:'—'});});
  $('#kpis').innerHTML=k.map(x=>`<div class="kpi ${x.c||''}"><small>${x.l}</small><strong>${x.v}</strong></div>`).join('');
  const I=[];
  if(S.stockWarn)I.push({sev:'err',title:'La pieza no cabe en el material',cause:S.stockWarn,fix:'En Material agranda el bloque, cambia la posición de la pieza o vuelve a medidas automáticas.'});
  if(!S.M.closed&&!S.supportN)I.push({sev:'warn',title:'La malla tiene bordes abiertos',cause:`${S.M.open} aristas sin cerrar${S.M.nonman?` y ${S.M.nonman} no-manifold`:''}. Los rayos pueden atravesar huecos.`,fix:'En Pieza pulsa "Revisar y reparar la malla", o expórtala otra vez como sólido cerrado.'});
  const WHY={spindle:'el cuerpo del husillo',cutter:'el cortador (desbaste de la pieza)',flute:'la zona de filos',shank:'el zanco',holder:'el portaherramienta o la sujeción',sujecion:'el plato o el contrapunto',rough:'el zanco o el porta durante el desbaste con la herramienta recta'};
  if(s5&&s5.coll)I.push({sev:'err',title:`${s5.coll} puntos con colisión sin resolver`,cause:`Toca ${Object.entries(s5.why||{}).map(([k,v])=>`${WHY[k]||k} (${v})`).join(', ')} aun inclinando hasta ${st.maxTilt}°.`,fix:`${st.skip?'Se omitieron del G-code. ':''}Aumenta el voladizo, usa un porta más delgado, sube la inclinación máxima o usa herramienta de cuello largo.`});
  if(s5&&s5.adjusted)I.push({sev:'info',title:`${s5.adjusted} puntos reorientados automáticamente`,cause:`Desvío promedio ${nf(s5.devSum/Math.max(1,s5.adjusted),1)}° respecto a la normal para librar la pieza.`,fix:'Revisa la zona en amarillo durante la simulación.'});
  if(s5&&s5.lim)I.push({sev:'err',title:`${s5.lim} puntos fuera de los límites rotativos`,cause:`La orientación requerida excede ${axes.map((a,q)=>`${a} ${m.rot[q][0]}…${m.rot[q][1]}°`).join(', ')}.`,fix:'Reduce la inclinación máxima, cambia la cinemática o reposiciona la pieza.'});
  if(!s5){const cc=choca;if(cc)I.push({sev:'err',title:`Zanco o portaherramienta tocan en ${cc} puntos`,cause:`La herramienta vertical no alcanza la profundidad sin que el zanco o el porta toquen material o sujeción.${st.skip?' Esos puntos se quitaron del programa: ahí queda material sin cortar.':''}`,fix:'Aumenta el voladizo o usa una herramienta más larga. En 4 ejes revisa la distancia al plato.'});
    if(res.unreachedPct>0.5)I.push({sev:'warn',title:`${nf(res.unreachedPct,1)} % de la superficie no se alcanza`,cause:`El diámetro de ${tl.D} mm no cabe en detalles más finos.`,fix:'Programa un repaso con una herramienta de menor diámetro o cónica de bola.'});}
  if(res.maxDepth>tl.fluteLen+0.1)I.push({sev:'warn',title:`Profundidad de ${nf(res.maxDepth,1)} mm mayor que la longitud de corte (${tl.fluteLen} mm)`,cause:'El zanco puede rozar las paredes en zonas profundas.',fix:'Usa desbaste por niveles y una herramienta con más longitud de corte.'});
  if(suj){const N={cutter:'la fresa',shank:'el zanco',holder:'la tuerca o el porta',spindle:'el husillo'},di=o=>Object.keys(o||{}).map(q=>N[q]).join(', '),largo=S.stock.x1-S.stock.x0;
    if(faltaBarra>0){const c=[];
      if(suj.plato>0)c.push(`Del lado del plato pega ${di(suj.quien.plato)}: faltan ${nf(suj.plato,1)} mm para librar un plato de Ø${nf(S.fixtures[0].r*2,0)} mm${sinPlato?' (supuesto: no has escrito el tuyo)':''}.`);
      if(suj.punto>0)c.push(`Del lado del contrapunto pega ${di(suj.quien.punto)}: faltan ${nf(suj.punto,1)} mm.`);
      I.push({sev:'err',title:'La herramienta pega con la sujeción de la barra',cause:c.join(' ')+(st.skip&&res.choques?' Lo que pega se quitó del programa: ahí queda material sin cortar.':''),fix:`Deja más barra libre: en Material elige «Mis medidas» y sube el largo de ${nf(largo,0)} a ${Math.ceil((largo+2*faltaBarra+1)/5)*5} mm o más, con la pieza al centro. También ayuda sacar más la fresa de la boquilla. Si las medidas no son las reales, corrígelas en Máquina → «Plato y contrapunto».`});}
    else if((sinPlato&&suj.cabePlato>0)||(sinPunto&&suj.cabePunto>0)){const c=[];
      if(sinPlato&&suj.cabePlato>0)c.push(`La tuerca o el husillo pasan por encima del plato: este programa libra uno de hasta Ø${Math.floor(suj.cabePlato*2)} mm, contando las mordazas.`);
      if(sinPunto&&suj.cabePunto>0)c.push(`Del otro lado, lo que esté a más de ${nf(+m.cpL||PUNTA_L,0)} mm de la barra no debe subir más de ${Math.floor(suj.cabePunto)} mm sobre el centro de giro.`);
      I.push({sev:'warn',title:'Falta medir tu plato y tu contrapunto',cause:c.join(' '),fix:'Mídelos y escríbelos en Máquina → «Plato y contrapunto»: así se revisan los choques con lo que tienes montado.'});}}
  if(js.rapid&&js.rapid.suj)I.push({sev:'err',title:`${js.rapid.suj} movimientos rápidos pegan con el plato o el contrapunto`,cause:'En un rápido (G0) la fresa, la tuerca o el husillo pasan por donde está la sujeción de la barra.',fix:'Deja más barra libre entre la pieza y la sujeción. No cortes hasta que desaparezca este aviso.'});
  if(js.rapid&&js.rapid.hits>(js.rapid.suj||0))I.push({sev:'err',title:`${js.rapid.hits-(js.rapid.suj||0)} movimientos rápidos atraviesan la pieza`,cause:`En un rápido (G0) la máquina no corta: ${Object.entries(js.rapid.why).filter(([k])=>k!=='sujecion').map(([k,v])=>`${WHY[k]||k} (${v})`).join(', ')} pasan por dentro de la pieza terminada.`,fix:'Sube la altura segura, usa enlaces con retiro completo o revisa el cero de pieza. No cortes hasta que desaparezca este aviso.'});
  if(S.hold&&S.hold.hits){const h=S.hold,N={shank:'el zanco de la fresa',holder:'el portaherramienta',spindle:'el cuerpo del husillo'};
    const lo=S.gcode&&S.gcode.lineOf,ln=lo&&lo.length===S.moves.length&&h.first>=0?lo[h.first]+1:0;
    I.push({sev:'err',title:`${h.hits} movimientos donde el porta pega con material sin cortar`,cause:`La fresa cabe en el corte, pero ${Object.keys(h.why).map(k=>N[k]||k).join(', ')} es más ancho y choca con el material en bruto que todavía queda alrededor (hasta ${nf(h.depth,1)} mm).${ln?` La primera vez es en la línea ${ln.toLocaleString('es-MX')}: escríbela en «Línea» para verla.`:''}`,fix:'Saca más la fresa del porta (más voladizo) o usa una fresa más larga; o desbasta primero más ancho con una fresa de filo largo. Revisa en Herramienta que el voladizo y el diámetro del porta sean los reales.'});}
  if(js.rapid&&js.rapid.stock&&js.rapid.stock.hits)I.push({sev:'err',title:`${js.rapid.stock.hits} movimientos rápidos entran en material sin cortar`,cause:`Un rápido (G0) baja hasta ${nf(js.rapid.stock.depth,1)} mm dentro del material en bruto que todavía no se ha quitado.`,fix:'Activa el desbaste, sube la altura segura o revisa las medidas y el cero del material. No cortes hasta que desaparezca este aviso.'});
  if(cmp&&cmp.checked&&cmp.gougeMax>0){const g=cmp.gougeMax,mm=nf(g,g<1?2:1),pct=cmp.gougePct<0.1?'menos del 0.1':nf(cmp.gougePct,1);
    const donde=`En ${pct} % de la superficie lo cortado queda dentro de la pieza${cmp.gougeAt?` (el peor punto está cerca de X ${nf(cmp.gougeAt[0],0)}, ${cmp.cyl?`a ${nf(cmp.gougeAt[1],0)}° de giro`:`Y ${nf(cmp.gougeAt[1],0)}`})`:''}. Con «Comparar» se ve en rojo.`;
    if(g>=0.2)I.push({sev:'err',title:`El programa corta ${mm} mm de más`,cause:donde,fix:'Revisa la fresa elegida (forma y diámetro), el sobrematerial y el cero de pieza. No cortes hasta que desaparezca este aviso.'});
    else I.push({sev:'warn',title:`El programa corta ${mm} mm de más en algunas partes`,cause:donde,fix:'En una talla casi no se nota; en una pieza que ensambla, sí. Prueba con otra fresa y vuelve a calcular, o corta primero una prueba en material barato.'});}
  if(cmp&&cmp.checked&&!cmp.gougeMax&&cmp.excessMax>Math.max(1,(st.allow||0)+1))I.push({sev:'info',title:`Queda material sobrante de hasta ${nf(cmp.excessMax,1)} mm`,cause:`El 95 % de la superficie queda a ${nf(cmp.excessP95,2)} mm o menos de la pieza; el resto son rincones y paredes donde esta fresa no cabe.`,fix:'Si necesitas esos detalles, programa un repaso con una fresa más delgada o cónica de bola.'});
  // Avance: demasiado para la fresa, o recortado por el tope de la máquina
  for(const t of [tl,...(st.rough&&st.roughTool?[toolById(st.roughTool)]:[])]){const q=feedsCalc(t),ref=cortePorMaterial(t),fz=q.feed/(q.rpm*t.flutes),mil=v=>Math.round(v).toLocaleString('es-MX');
    if(fz>ref.fzMax*1.5)I.push({sev:'warn',title:`Avance alto para T${t.num} ${esc(t.name)}`,cause:`Va a ${mil(q.feed)} mm/min. En ${MATERIALS[S.feeds.mat].name} esa fresa aguanta hasta unos ${mil(ref.fzMax*q.rpm*t.flutes)}: más rápido se puede romper.`,fix:q.own?'Baja el avance propio de la fresa en su ficha, o borra sus tres campos para usar el automático.':'En Herramienta → Datos de corte marca «Avance automático».'});
    else if(q.clampedFeed)I.push({sev:'info',title:`T${t.num} va al avance máximo de tu máquina: ${mil(q.feed)} mm/min`,cause:`La fresa aguanta más (${mil(q.pedido)}), así que manda el tope capturado en Máquina.`,fix:'Confirma que tu router da ese avance cortando sin perder pasos. Con motores a pasos lo normal es cerca de 3,000 mm/min.'});}
  if(refrigerante()!=='none'&&MADERAS.includes(S.feeds.mat)&&!CTRL[S.post.ctrl].noCool)I.push({sev:'warn',title:'El programa enciende el refrigerante y vas a cortar madera',cause:'El agua hincha la madera y el MDF, y daña la cama.',fix:'En G-code → Refrigerante elige «Según el material» o «Sin refrigerante».'});
  // Mach3 con 4.º eje: el ajuste del control tiene que coincidir con el del programa o el avance sale mal
  {const rm=radioMach3();if(S.post.ctrl==='mach3'&&m.kin==='xyza'&&st.kind==='rot4'){syncRadioMach3();I.push({sev:'info',title:rm?`En Mach3: Rotation Radius del eje A = ${rm}`:'En Mach3: «Use Radius for Feedrate» apagado',
    cause:rm?`Este programa se calculó con «Use Radius for Feedrate» encendido (Config → Toolpath) y «Rotation Radius» del eje A en ${rm} (pantalla Settings, arriba a la derecha).`:'Este programa se calculó con esa casilla apagada (Config → Toolpath).',
    fix:'Si en tu Mach3 está distinto, cámbialo en Máquina → Avance del eje A en Mach3 antes de descargar: si no coinciden, el avance sale más rápido o más lento.'});}}
  // 4 ejes moviendo también Y: qué tanto se inclinó y qué hay que cuidar en la máquina
  if(st.kind==='rot4'&&res.costado){const c=res.costado;I.push({sev:'info',title:`Y también se mueve: se corre hasta ${nf(c.y,1)} mm`,
    cause:c.pct>98?`En el acabado la fresa va ${nf(c.g,0)}° de costado, para no cortar con la punta de la bola.`:`En el ${nf(c.pct,0)} % del acabado la fresa va ${nf(c.g,0)}° de costado. En lo demás va menos inclinada, porque el cono, el zanco o el portaherramienta pegarían con la pieza.`,
    fix:`Pon Y en cero justo sobre el centro de giro: medio milímetro de error cambia el diámetro ${nf(Math.sin(c.g*DEG),2)} mm. Comprueba también hacia dónde gira A con «Descargar programa de prueba», en Máquina: si gira al revés, lo que no sea redondo sale deformado.`});}
  // 4.º eje continuo con el eje giratorio de cuello de botella: se dice cuánto cuesta y qué se puede hacer
  if(js.rot&&st.kind==='rot4'&&js.rotPide>feedPts*0.5&&js.total>js.totalPapel*1.3){const mil=v=>Math.round(v).toLocaleString('es-MX');
    I.push({sev:'info',title:'El eje giratorio es el que marca el tiempo de este trabajo',
      cause:`El programa pide girar hasta ${mil(js.rotMax)} °/min y el eje que tienes capturado da ${mil(js.rotTope)} °/min: por eso tarda ${fmtTime(js.total)} y no ${fmtTime(js.totalPapel)}.`,
      fix:'Cronometra una vuelta completa de tu eje y captura su velocidad en Máquina → «Velocidad y aceleración de tu máquina»: si da más, el tiempo baja solo.'+(st.pattern!=='lines'?' Con un eje lento, en piezas largas suele tardar menos el patrón «Líneas en X» con «Meandro (ida y vuelta)» y el desbaste «Líneas a lo largo del eje»: la fresa corre a lo largo a todo su avance y el eje sólo gira entre pasada y pasada.':'')});}
  if(js.jumps)I.push({sev:'warn',title:`${js.jumps} saltos de eje rotativo mayores a 30°`,cause:'Paso cerca de una singularidad (herramienta paralela a un eje rotativo) o cambio de solución cinemática.',fix:'Activa el suavizado, agrega inclinación lateral o gira la pieza 90°.'});
  const lin=m.kin==='xyza'&&m.rotY?[[-js.lin[1][1],-js.lin[1][0]],js.lin[0],js.lin[2]]:js.lin; // rotativo paralelo a Y: el programa sale girado 90°
  const out=[];['x','y','z'].forEach((a,c)=>{const L=m.lim[a],r=lin[c];if(r[0]<L[0]-1e-6||r[1]>L[1]+1e-6)out.push(`${a.toUpperCase()} ${nf(r[0],1)}…${nf(r[1],1)} (límite ${L[0]}…${L[1]})`);});
  {const cc=clearanceCheck();for(const p of cc.problems){
    if(p.k==='table')I.push({sev:'err',title:'El material pega con la mesa al girar',cause:`Al dar la vuelta, el material llega a ${nf(p.need,1)} mm del centro del rotativo${S.stock.sq?' (la diagonal de la barra cuadrada)':''}, y el centro está a ${nf(p.have,1)} mm sobre la mesa.`,fix:'Usa un material más delgado, sube el rotativo con calzas o corrige la «Altura del centro del rotativo» en Máquina si la medida no es la real.'});
    else I.push({sev:'err',title:'El material no pasa bajo el puente',cause:`El material llega a ${nf(p.need,1)} mm sobre la mesa y el claro bajo el puente es de ${nf(p.have,1)} mm.`,fix:'Usa un material más bajo o corrige el «Claro bajo el puente» en Máquina si la medida no es la real.'});}}
  if(out.length)I.push({sev:'err',title:'Movimientos fuera de recorrido',cause:out.join(' · '),fix:'Mueve el cero de pieza, revisa el pivote / centro de giro o usa una máquina con más recorrido.'});
  if(js.limFail)I.push({sev:'err',title:`${js.limFail} movimientos sin solución cinemática`,cause:'La orientación pedida no existe en esta máquina.',fix:'Cambia de cinemática o reduce la inclinación.'});
  if(fd.clampedRPM)I.push({sev:S.feeds.auto?'info':'warn',title:`RPM limitadas a ${m.maxRPM}`,cause:`La Vc pedida requiere más velocidad que la del husillo.`,fix:'El avance se recalculó con las RPM reales para mantener la carga por diente.'});
  if(axes.length>CTRL[S.post.ctrl].maxAxes-3)I.push({sev:'err',title:`${CTRL[S.post.ctrl].name} no controla tantos ejes`,cause:`Este trabajo usa ${axes.join(' y ')}.`,fix:'Elige un control que maneje ejes rotativos: FluidNC / grblHAL, Mach3 o LinuxCNC.'});
  if(axes.length&&!useTCP())I.push({sev:'info',title:'Coordenadas de máquina calculadas por el post',cause:`${CTRL[S.post.ctrl].name}${m.tcp?' no ofrece TCP en este post':' sin TCP'}: X, Y, Z ya incluyen ${isHeadKin(m.kin)?`el pivote (${m.pivot+tl.stickout+tl.holderLen} mm)`:'el centro de giro'}.`,fix:'Si cambias de herramienta o voladizo, vuelve a generar el G-code.'});
  if(!I.some(x=>x.sev==='err'||x.sev==='warn'))I.unshift({sev:'ok',title:'Sin problemas detectados',cause:`Calculado en ${nf(S.job.ms/1000,1)} s con ${S.cloudN.toLocaleString('es-MX')} puntos de verificación.`,fix:''});
  {const orden={err:0,warn:1,ok:2,info:3};I.sort((a,b)=>orden[a.sev]-orden[b.sev]);} // primero lo que impide cortar
  renderIssues(I);
  const ok=!I.some(x=>x.sev==='err');$('#jobState').className='pill '+(ok?(I.some(x=>x.sev==='warn')?'warn':'ok'):'bad');$('#jobState').textContent=ok?'Trayectoria lista':'Revisar antes de cortar';
}
function renderIssues(I){$('#issues').innerHTML=I.map(x=>`<li class="${x.sev}"><b>${x.title}</b>${x.cause?`<p>${x.sev==='info'?'':'<em>Causa</em>'}${x.cause}</p>`:''}${x.fix?`<p><em>Corrección</em>${x.fix}</p>`:''}</li>`).join('');} // un aviso informativo no lleva «Causa»: «CAUSA Pulsa Calcular trayectoria» no es una causa
function updateStale(){const b=[$('#btnCompute'),$('#btnCompute2')];b.forEach(x=>x.classList.toggle('stale',S.stale));
  /* Sin trayectoria la barra de simulación tenía un botón de reproducir que no hacía nada, el tiempo del trabajo anterior
     («0:00 / 6:03») y un cuadro de coordenadas vacío. Ahora dice que falta calcular y ofrece el botón. */
  {const sin=!S.moves,sb=$('.simbar'),v=$('#simVacia');if(sb)sb.classList.toggle('vacia',sin);if(v)v.hidden=!sin;document.body.classList.toggle('sinruta',sin);}if(S.stale&&S.moves){$('#jobState').className='pill warn';$('#jobState').textContent='Parámetros cambiados · recalcula';}else if(S.stale&&S.rawPos&&!S.moves){$('#jobState').className='pill';$('#jobState').textContent='Sin calcular';}}
function markStale(){S.stale=true;updateStale();}
