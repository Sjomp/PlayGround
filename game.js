const canvas=document.getElementById('world'),ctx=canvas.getContext('2d');
let W,H,dpr,scale=.82,cx=0,cy=36,tool='inspect',cash=12500,pop=148,houses=0,frame=0;
let cameraInitialized=false;
let SIZE=21,tile=48,grid=[];
function makeGrid(){
 const previous=grid;
 grid=Array.from({length:SIZE},(_,z)=>Array.from({length:SIZE},(_,x)=>previous[z]?.[x]||{x,z,owned:false,building:null,road:false,water:false}));
 for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){
  const c=grid[z][x];
  if(!previous[z]?.[x])c.water=x>=16||((z>16&&x<4)||(z<3&&x>17));
  if(!c.water&&(x===10||z===11))c.road=true;
 }
 if(!previous.length){
  for(let z=9;z<=13;z++)for(let x=9;x<=12;x++)grid[z][x].owned=true;
  grid[10][9].building='house';grid[10][11].building='shop';grid[12][12].building='house';houses=2;
 }
}
makeGrid();
const vehicles=[];for(let i=0;i<10;i++)vehicles.push({lane:i%2?11:10,dir:i%2?1:-1,pos:(i*2.2)%SIZE,speed:.004+(i%4)*.0012,color:['#dc6657','#d6ad4e','#668d91','#e9e3cf','#5d6d82'][i%5]});
const rivals=[{x:5,z:7,dx:.5,dz:.2,c:'#b95d58'},{x:15,z:14,dx:-.35,dz:.28,c:'#d2a03e'}];
function fitMap(){scale=Math.max(.48,Math.min(.82,(W-60)/(2*(SIZE-1)*tile*.88),(H-230)/(2*(SIZE-1)*tile*.44)));cx=0;cy=H/2-170-(SIZE-1)*tile*.44*scale}
function resize(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;canvas.width=W*dpr;canvas.height=H*dpr;ctx.setTransform(dpr,0,0,dpr,0,0);if(!cameraInitialized){fitMap();cameraInitialized=true}}addEventListener('resize',resize);resize();
function iso(x,z){return{x:W/2+(x-z)*tile*.88*scale+cx,y:170+(x+z)*tile*.44*scale+cy}}
function roundedRect(x,y,w,h,r){ctx.beginPath();ctx.roundRect(x,y,w,h,r)}
function draw(){frame++;ctx.clearRect(0,0,W,H);
 let sky=ctx.createLinearGradient(0,0,0,H);sky.addColorStop(0,'#aac8c2');sky.addColorStop(.55,'#cbd9c9');sky.addColorStop(1,'#91ac98');ctx.fillStyle=sky;ctx.fillRect(0,0,W,H);
 ctx.fillStyle='#789e91';ctx.fillRect(0,0,W,155);ctx.fillStyle='#91afa1';for(let i=0;i<18;i++){let h=18+(i*37)%55;ctx.fillRect(i*100-20,155-h,65,h)}
 for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++)drawTile(iso(x,z),x,z);
 vehicles.forEach(v=>{v.pos+=v.speed*v.dir;if(v.pos>SIZE)v.pos=-1;if(v.pos<-1)v.pos=SIZE;drawCar(iso(v.pos,v.lane),v)});
 rivals.forEach(r=>{r.x+=r.dx*.004;r.z+=r.dz*.004;if(r.x>SIZE-2||r.x<1)r.dx*=-1;if(r.z>SIZE-2||r.z<1)r.dz*=-1;drawPerson(iso(r.x,r.z),r.c)});
 requestAnimationFrame(draw)}
function drawTile(p,x,z){const c=grid[z][x],tw=tile*.88*scale,th=tile*.44*scale;
 ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+tw,p.y+th);ctx.lineTo(p.x,p.y+th*2);ctx.lineTo(p.x-tw,p.y+th);ctx.closePath();
 if(c.water){ctx.fillStyle=(x+z)%3?'#70adb1':'#78b8b7'}else if(c.road){ctx.fillStyle='#6f7774'}else{let g=(x*7+z*3)%4;ctx.fillStyle=c.owned?'#7fa06e':['#91ad7f','#8ea978','#94b184','#88a476'][g]}ctx.fill();ctx.strokeStyle='rgba(224,224,200,.22)';ctx.stroke();
 if(c.road){ctx.strokeStyle='rgba(235,213,145,.72)';ctx.setLineDash([6*scale,8*scale]);ctx.beginPath();ctx.moveTo(p.x-tw*.45,p.y+th*1.0);ctx.lineTo(p.x+tw*.45,p.y+th*1.0);ctx.stroke();ctx.setLineDash([])}
 if(c.owned&&!c.road&&c.building)drawBuilding(p,c.building,x,z);else if(c.owned&&!c.road)drawParcelMark(p);}
function drawParcelMark(p){ctx.fillStyle='rgba(53,92,64,.22)';ctx.beginPath();ctx.arc(p.x,p.y+22*scale,3*scale,0,7);ctx.fill()}
function drawBuilding(p,type,x,z){const s=scale*(.82+(x+z)%3*.04);if(type==='house')drawHouse(p,s,x,z);if(type==='shop')drawShop(p,s);if(type==='office')drawOffice(p,s);if(type==='park')drawPark(p,s);if(type==='port')drawPort(p,s)}
function isoBox(p,w,h,d,front,right,top){ctx.fillStyle=right;ctx.beginPath();ctx.moveTo(p.x,p.y-h);ctx.lineTo(p.x+w/2,p.y-h+d/2);ctx.lineTo(p.x+w/2,p.y+d/2);ctx.lineTo(p.x,p.y+d);ctx.closePath();ctx.fill();ctx.fillStyle=front;ctx.beginPath();ctx.moveTo(p.x-w/2,p.y-h+d/2);ctx.lineTo(p.x,p.y-h);ctx.lineTo(p.x,p.y+d);ctx.lineTo(p.x-w/2,p.y+d/2);ctx.closePath();ctx.fill();ctx.fillStyle=top;ctx.beginPath();ctx.moveTo(p.x-w/2,p.y-h+d/2);ctx.lineTo(p.x,p.y-h);ctx.lineTo(p.x+w/2,p.y-h+d/2);ctx.lineTo(p.x,p.y-h+d);ctx.closePath();ctx.fill();ctx.strokeStyle='rgba(35,54,55,.28)';ctx.stroke()}
function drawHouse(p,s,x,z){ctx.fillStyle='rgba(30,50,38,.12)';ctx.beginPath();ctx.ellipse(p.x,p.y+9*s,24*s,7*s,0,0,7);ctx.fill();isoBox(p,34*s,27*s,12*s,'#c7a978','#d6bf91','#eee1bd');ctx.fillStyle='#3f5d63';ctx.beginPath();ctx.moveTo(p.x-21*s,p.y-29*s);ctx.lineTo(p.x,p.y-42*s);ctx.lineTo(p.x+21*s,p.y-29*s);ctx.lineTo(p.x,p.y-20*s);ctx.closePath();ctx.fill();ctx.fillStyle='#78604c';ctx.fillRect(p.x-5*s,p.y-20*s,10*s,16*s);ctx.fillStyle='#b9d1c7';ctx.fillRect(p.x+9*s,p.y-19*s,7*s,7*s)}
function drawShop(p,s){isoBox(p,42*s,31*s,14*s,'#b7a071','#d1bc8d','#eee1b6');ctx.fillStyle='#4d7775';ctx.fillRect(p.x-16*s,p.y-25*s,32*s,10*s);ctx.fillStyle='#b95c4d';for(let i=-15;i<16;i+=10)ctx.fillRect(p.x+i*s,p.y-13*s,8*s,5*s)}
function drawOffice(p,s){isoBox(p,40*s,51*s,16*s,'#879fa2','#aabbbc','#d1dcda');ctx.fillStyle='#4b6970';for(let r=-38;r<=-15;r+=11)for(let i=-12;i<=12;i+=12)ctx.fillRect(p.x+i*s,p.y+r*s,7*s,6*s)}
function drawPark(p,s){ctx.fillStyle='#45704a';ctx.beginPath();ctx.arc(p.x,p.y-10*s,13*s,0,7);ctx.fill();ctx.fillStyle='#36583a';ctx.beginPath();ctx.arc(p.x-5*s,p.y-16*s,8*s,0,7);ctx.fill();ctx.fillStyle='#77604a';ctx.fillRect(p.x-2*s,p.y-8*s,4*s,21*s);ctx.fillStyle='#a65d43';ctx.fillRect(p.x-14*s,p.y+11*s,28*s,3*s)}
function drawPort(p,s){ctx.fillStyle='#987b58';ctx.fillRect(p.x-25*s,p.y-3*s,50*s,8*s);ctx.fillStyle='#41585d';ctx.beginPath();ctx.moveTo(p.x-13*s,p.y-4*s);ctx.lineTo(p.x,p.y-26*s);ctx.lineTo(p.x+13*s,p.y-4*s);ctx.fill();ctx.strokeStyle='#f1dda8';ctx.lineWidth=2*s;ctx.beginPath();ctx.moveTo(p.x,p.y-26*s);ctx.lineTo(p.x,p.y+7*s);ctx.stroke();ctx.lineWidth=1}
function drawCar(p,v){ctx.save();ctx.translate(p.x,p.y+12*scale);ctx.fillStyle='rgba(20,35,36,.14)';ctx.beginPath();ctx.ellipse(0,5*scale,13*scale,5*scale,0,0,7);ctx.fill();ctx.fillStyle=v.color;ctx.beginPath();ctx.moveTo(-12*scale,-5*scale);ctx.lineTo(-7*scale,-11*scale);ctx.lineTo(7*scale,-11*scale);ctx.lineTo(12*scale,-5*scale);ctx.lineTo(10*scale,4*scale);ctx.lineTo(-10*scale,4*scale);ctx.closePath();ctx.fill();ctx.fillStyle='#34484d';ctx.fillRect(-6*scale,-9*scale,12*scale,5*scale);ctx.restore()}
function drawPerson(p,c){ctx.fillStyle='rgba(20,35,36,.12)';ctx.beginPath();ctx.ellipse(p.x,p.y+3*scale,7*scale,3*scale,0,0,7);ctx.fill();ctx.fillStyle=c;ctx.beginPath();ctx.arc(p.x,p.y-22*scale,4*scale,0,7);ctx.fill();ctx.fillRect(p.x-3*scale,p.y-18*scale,6*scale,13*scale);ctx.strokeStyle='#5b4036';ctx.beginPath();ctx.moveTo(p.x,p.y-5*scale);ctx.lineTo(p.x-4*scale,p.y+3*scale);ctx.moveTo(p.x,p.y-5*scale);ctx.lineTo(p.x+4*scale,p.y+3*scale);ctx.stroke()}
const costs={buy:800,house:2200,shop:3800,office:6500,park:1200,port:9000,road:500};
function hitTest(mx,my){let hit=null,dist=999;for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){const p=iso(x,z),d=Math.abs(p.x-mx)+Math.abs(p.y-my);if(d<dist){dist=d;hit={x,z}}}return dist<125*scale?hit:null}
canvas.addEventListener('click',e=>{if(wasDragging)return;const h=hitTest(e.clientX,e.clientY);if(h)act(h.x,h.z)});
function act(x,z){const c=grid[z][x];if(!c)return;if(tool==='port'&&![[x-1,z],[x+1,z],[x,z-1],[x,z+1]].some(([nx,nz])=>grid[nz]?.[nx]?.water)){toast('Een haven moet naast water liggen');return}if(c.water&&tool!=='inspect'){toast('Koop een aangrenzend stuk land om te bouwen');return}if(tool==='inspect'){showInfo(c);return}if(tool==='buy'){if(c.owned)toast('Dit vakje is al van jou');else if(cash>=costs.buy){cash-=costs.buy;c.owned=true;updateStats();toast('Grond gekocht · −€ 800')}else toast('Niet genoeg geld');return}if(tool==='road'){if(!c.owned){toast('Koop eerst deze grond');return}if(cash>=costs.road){cash-=costs.road;c.road=true;c.building=null;updateStats();toast('Weg aangelegd · −€ 500')}else toast('Niet genoeg geld');return}if(tool==='bulldoze'){if(!c.building&&!c.road&&!c.owned){toast('Dit vakje is leeg');return}if(cash<250){toast('Sloop kost € 250');return}cash-=250;const old=c.building;if(old==='house')houses=Math.max(0,houses-1);c.building=null;c.road=false;c.owned=false;pop-=old==='house'?6:0;updateStats();quest();updateStats();toast('Sloop voltooid · −€ 250');return}if(!c.owned){toast('Koop eerst dit vakje · € 800');return}if(c.road){toast('Weg verwijderen met SLOOP');return}if(c.building){toast('Er staat al een gebouw');return}if(cash>=costs[tool]){cash-=costs[tool];c.building=tool;if(tool==='house'){houses++;pop+=6}updateStats();quest();toast(names(tool)+' gebouwd · −€ '+costs[tool].toLocaleString('nl-NL'))}else toast('Niet genoeg geld')}
function names(t){return{house:'Huis',shop:'Winkel',office:'Kantoor',park:'Park',port:'Haven',road:'Weg'}[t]||t}
function updateStats(){document.getElementById('cash').textContent='€ '+cash.toLocaleString('nl-NL');let income=0,maint=0;for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){const b=grid[z][x].building;if(b==='house')income+=180;if(b==='shop')income+=320;if(b==='office')income+=480;if(b==='port')income+=700;if(b)maint+=40}document.getElementById('income').textContent='+€ '+(income-maint).toLocaleString('nl-NL');document.getElementById('pop').textContent=pop}
function quest(){document.getElementById('questCount').textContent=houses+' / 3';document.getElementById('questBar').style.width=Math.min(houses/3*100,100)+'%';if(houses>=3){document.getElementById('questTitle').textContent='Uitbreiding beschikbaar';document.getElementById('questText').textContent='De kaart wordt groter';if(SIZE===21){SIZE=25;makeGrid();cy+=20;toast('Nieuw stadsgebied ontgrendeld')}}}
function showInfo(c){const el=document.getElementById('info');el.classList.remove('hidden');document.getElementById('infoName').textContent='Vakje '+(c.x+1)+' · '+(c.z+1);document.getElementById('infoType').textContent=c.building?names(c.building).toUpperCase():c.owned?'JOUW GROND':c.water?'WATER':'BESCHIKBAAR';document.getElementById('infoText').textContent=c.building?'Dit gebouw genereert inkomsten en vereist onderhoud.':c.owned?'Deze grond is van jou. Kies een gebouw om te bouwen.':'Koop dit stuk grond om het te ontwikkelen.';document.getElementById('infoValue').innerHTML=c.building?'<b>Onderhoud:</b> € 40 / 30 sec':'<b>Koopprijs:</b> € 800'}
document.querySelectorAll('.tool').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tool').forEach(n=>n.classList.remove('active'));b.classList.add('active');tool=b.dataset.tool;document.getElementById('info').classList.add('hidden')});
document.getElementById('closeInfo').onclick=()=>document.getElementById('info').classList.add('hidden');
const originalQuest=quest;
quest=function(){originalQuest();if(SIZE===25&&cameraInitialized)fitMap()};
function toast(s){const e=document.getElementById('toast');e.textContent=s;e.classList.add('show');clearTimeout(toast.t);toast.t=setTimeout(()=>e.classList.remove('show'),1800)}
// Mouse wheel and pinch zoom
function setZoom(next){scale=Math.max(.48,Math.min(1.55,next));const level=document.getElementById('zoomLevel');if(level)level.textContent=Math.round(scale*100)+'%'}
document.getElementById('zoomIn').onclick=()=>setZoom(scale+.12);document.getElementById('zoomOut').onclick=()=>setZoom(scale-.12);canvas.addEventListener('wheel',e=>{e.preventDefault();setZoom(scale+(e.deltaY<0?.08:-.08))},{passive:false});
// Drag camera, with no arrow-pad UI
let drag=false,wasDragging=false,lastX=0,lastY=0;canvas.addEventListener('pointerdown',e=>{drag=true;wasDragging=false;lastX=e.clientX;lastY=e.clientY;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!drag)return;const dx=e.clientX-lastX,dy=e.clientY-lastY;if(Math.abs(dx)+Math.abs(dy)>4)wasDragging=true;cx+=dx;cy+=dy;lastX=e.clientX;lastY=e.clientY});canvas.addEventListener('pointerup',()=>{drag=false;setTimeout(()=>wasDragging=false,80)});
let pinch0=0;canvas.addEventListener('touchstart',e=>{if(e.touches.length===2)pinch0=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY)});canvas.addEventListener('touchmove',e=>{if(e.touches.length===2){const d=Math.hypot(e.touches[0].clientX-e.touches[1].clientX,e.touches[0].clientY-e.touches[1].clientY);if(pinch0)setZoom(scale*d/pinch0);pinch0=d}});
addEventListener('keydown',e=>{if(e.key==='+'||e.key==='=')setZoom(scale+.12);if(e.key==='-'||e.key==='_')setZoom(scale-.12);if(e.key==='ArrowLeft')cx+=35;if(e.key==='ArrowRight')cx-=35;if(e.key==='ArrowUp')cy+=35;if(e.key==='ArrowDown')cy-=35});
setInterval(()=>{let income=0,maint=0;for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){const b=grid[z][x].building;if(b==='house')income+=180;if(b==='shop')income+=320;if(b==='office')income+=480;if(b==='port')income+=700;if(b)maint+=40}cash+=income-maint;updateStats()},30000);updateStats();quest();setZoom(scale);draw();
