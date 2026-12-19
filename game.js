(() => {
  'use strict';
  const canvas = document.querySelector('#game');
  const ctx = canvas.getContext('2d', { alpha: false });
  const mapCanvas = document.querySelector('#map');
  const mapCtx = mapCanvas.getContext('2d');
  const shell = document.querySelector('#game-shell');
  const $ = s => document.querySelector(s);
  const mobile = matchMedia('(pointer: coarse)').matches || innerWidth < 650;
  if (mobile) shell.classList.add('mobile');

  const rawMap = [
    '####################','....................','....##..............','....##...###........','.........###........',
    '....................','..............##....','..###.........##....','..###...............','....................',
    '...........###......','...........###......','....................','.....##.............','.....##.....###.....',
    '............###.....','....................','........##..........','........##..........','####################'
  ];
  const grid = rawMap.map(row => row.split('').map(c => c === '#' ? 1 : 0));
  const MAP = 20, FOV = Math.PI * .39, WALL = 1;
  const startPoints = [[3,2],[8,2],[15,3],[17,7],[3,11],[8,15],[15,17],[17,12]];
  const lootPoints = [[2.5,5.5],[12.5,2.5],[17.5,10],[3.5,16.5],[10,8.5],[14.5,13.5]];
  let player, bots, loot, time, kills, gameState, lastFrame, lastShot, firing, reloading, zoneRadius, zoneClock, toastClock, soundOn=true, audio;
  const keys = new Set();
  const clamp = (n,a,b)=>Math.max(a,Math.min(b,n));
  const dist = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const wrap = a => { while(a>Math.PI)a-=Math.PI*2; while(a< -Math.PI)a+=Math.PI*2; return a; };
  const isWall=(x,y)=>x<0||y<0||x>=MAP||y>=MAP||grid[Math.floor(y)]?.[Math.floor(x)]===WALL;
  const resize=()=>{const d=Math.min(devicePixelRatio||1,1.65);canvas.width=Math.floor(innerWidth*d);canvas.height=Math.floor(innerHeight*d);ctx.setTransform(d,0,0,d,0,0);};
  addEventListener('resize',resize);resize();
  function reset(){
    player={x:9.5,y:9.5,a:-Math.PI/2,hp:100,mag:30,reserve:90};
    bots=startPoints.map(([x,y],i)=>({x:x+.5,y:y+.5,hp:100,alive:true,id:i,angle:Math.random()*6.28,think:Math.random()*2,cool:1+Math.random()*2,hit:0}));
    loot=lootPoints.map(([x,y],i)=>({x,y,taken:false,id:i}));time=0;kills=0;lastShot=0;firing=false;reloading=false;zoneRadius=11;zoneClock=0;gameState='playing';
    $('#start-screen').classList.add('hidden');$('#end-screen').classList.add('hidden');$('#phase-label').textContent='安全区收缩中';
    showToast('部署成功 · 搜索补给并留在安全区内');
    if(!mobile && canvas.requestPointerLock) canvas.requestPointerLock();
  }
  function showToast(text){const el=$('#toast');el.textContent=text;el.classList.add('visible');toastClock=2.3;}
  function sound(freq=95,duration=.065,type='sawtooth',gain=.045){if(!soundOn)return;try{audio ||= new AudioContext();if(audio.state==='suspended')audio.resume();const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(freq,audio.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(35,freq*.45),audio.currentTime+duration);g.gain.setValueAtTime(gain,audio.currentTime);g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);o.connect(g);g.connect(audio.destination);o.start();o.stop(audio.currentTime+duration);}catch(_){}}
  function ray(px,py,a,max=24){let d=0;for(;d<max;d+=.035){if(isWall(px+Math.cos(a)*d,py+Math.sin(a)*d))return d;}return max;}
  function moveActor(actor,dx,dy,r=.19){if(!isWall(actor.x+dx+r*Math.sign(dx),actor.y))actor.x+=dx;if(!isWall(actor.x,actor.y+dy+r*Math.sign(dy)))actor.y+=dy;}
  function shoot(){if(gameState!=='playing'||reloading)return;if(player.mag<=0){showToast('弹匣已空 · 按 R 换弹');return;}const now=performance.now();if(now-lastShot<115)return;lastShot=now;player.mag--;sound(115,.075,'sawtooth',.035);let target=null,score=.09;
    for(const b of bots){if(!b.alive)continue;const dx=b.x-player.x,dy=b.y-player.y,d=Math.hypot(dx,dy),da=Math.abs(wrap(Math.atan2(dy,dx)-player.a));const accuracy=.042+Math.min(.047,d*.004);if(da<accuracy&&d<ray(player.x,player.y,Math.atan2(dy,dx),d+.1)&&da<score){target=b;score=da;}}
    if(target){target.hp-=34;target.hit=.18;sound(440,.045,'sine',.025);if(target.hp<=0){target.alive=false;kills++;$('#kills').textContent=kills;showToast('对手已淘汰');if(!bots.some(b=>b.alive))finish(true);}}
    if(player.mag===0&&player.reserve>0)showToast('弹匣已空 · 按 R 换弹');updateHud();
  }
  function reload(){if(gameState!=='playing'||reloading||player.mag===30||player.reserve===0)return;reloading=true;showToast('正在更换弹匣…');setTimeout(()=>{if(gameState!=='playing')return;const n=Math.min(30-player.mag,player.reserve);player.mag+=n;player.reserve-=n;reloading=false;updateHud();sound(360,.12,'triangle',.025);},1050);}
  function updateHud(){ $('#mag').textContent=player.mag;$('#reserve').textContent=player.reserve;$('#health-text').textContent=Math.ceil(player.hp);$('#health-bar').style.width=clamp(player.hp,0,100)+'%';$('#alive').textContent=1+bots.filter(b=>b.alive).length; }
  function finish(win){if(gameState!=='playing')return;gameState=win?'won':'lost';document.exitPointerLock?.();$('#end-title').textContent=win?'大吉大利，今晚吃鸡':'你已被淘汰';$('#end-kicker').textContent=win?'WINNER WINNER':'MATCH COMPLETE';$('#end-copy').textContent=win?'你成为了荒野中最后的幸存者。':'安全区已经关闭，整装再战。';$('#end-kills').textContent=kills;$('#end-time').textContent=formatTime(time);$('#end-screen').classList.remove('hidden');}
  function formatTime(t){return `${String(Math.floor(t/60)).padStart(2,'0')}:${String(Math.floor(t%60)).padStart(2,'0')}`;}
  function update(dt){if(gameState!=='playing')return;time+=dt;zoneClock+=dt;zoneRadius=Math.max(3.5,11-Math.max(0,time-28)*.032);$('#timer').textContent=formatTime(time);$('#zone-label').textContent=time<28?'安全区稳定':`安全区 ${Math.ceil(zoneRadius)}m`;
    let f=(keys.has('w')||keys.has('arrowup')?1:0)-(keys.has('s')||keys.has('arrowdown')?1:0),s=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0);
    f+=touchMove.y;s+=touchMove.x;const mag=Math.hypot(f,s);if(mag){f/=Math.max(1,mag);s/=Math.max(1,mag);const speed=3.25*dt,dx=(Math.cos(player.a)*f-Math.sin(player.a)*s)*speed,dy=(Math.sin(player.a)*f+Math.cos(player.a)*s)*speed;moveActor(player,dx,dy);}
    if(firing||keys.has(' '))shoot();
    const center={x:9.5,y:9.5};if(dist(player,center)>zoneRadius){player.hp-=7*dt;if(zoneClock>1.5){showToast('正在安全区外 · 生命值持续下降');zoneClock=0;}if(player.hp<=0){player.hp=0;updateHud();finish(false);return;}}
    for(const b of bots){if(!b.alive)continue;b.think-=dt;b.cool-=dt;b.hit=Math.max(0,b.hit-dt);const d=dist(b,player),a=Math.atan2(player.y-b.y,player.x-b.x);if(b.think<=0){b.think=.7+Math.random()*1.3;if(d<8)b.angle=a+(Math.random()-.5)*.6;else b.angle+= (Math.random()-.5)*1.7;}
      const moveA=d<7?a:b.angle;if(d>2.25){const v=(d<7?1.1:.55)*dt;moveActor(b,Math.cos(moveA)*v,Math.sin(moveA)*v,.2);}else if(d>1.3){moveActor(b,Math.cos(moveA+1.5)*dt*.65,Math.sin(moveA+1.5)*dt*.65,.2);}
      if(d<9&&b.cool<=0&&Math.abs(wrap(a-b.angle))<1.15&&ray(b.x,b.y,a,d+.1)>=d){b.cool=1.25+Math.random()*1.7;if(Math.random()<.57){player.hp-=7+Math.random()*7;$('#health-bar').style.background='#cf765b';setTimeout(()=>$('#health-bar').style.background='',180);sound(68,.09,'triangle',.016);if(player.hp<=0){player.hp=0;updateHud();finish(false);return;}}}
    }
    for(const l of loot){if(!l.taken&&dist(l,player)<.8){l.taken=true;player.reserve=Math.min(180,player.reserve+30);player.hp=Math.min(100,player.hp+10);showToast('拾取补给 · +30 弹药 · +10 生命');sound(520,.13,'sine',.025);}}
    if(toastClock>0){toastClock-=dt;if(toastClock<=0)$('#toast').classList.remove('visible');}updateHud();
  }
  function draw(){const w=innerWidth,h=innerHeight,horizon=h*.49;const sky=ctx.createLinearGradient(0,0,0,horizon);sky.addColorStop(0,'#637b78');sky.addColorStop(.72,'#b1a986');sky.addColorStop(1,'#dfc58e');ctx.fillStyle=sky;ctx.fillRect(0,0,w,horizon);ctx.fillStyle='rgba(247,218,150,.55)';ctx.beginPath();ctx.arc(w*.76,h*.20,30,0,7);ctx.fill();
    ctx.fillStyle='#777b60';ctx.beginPath();ctx.moveTo(0,horizon);for(let x=0;x<=w;x+=w/12){const y=horizon-16-Math.sin(x*.009+1)*14;ctx.lineTo(x,y);}ctx.lineTo(w,horizon);ctx.fill();const floor=ctx.createLinearGradient(0,horizon,0,h);floor.addColorStop(0,'#7a7755');floor.addColorStop(.35,'#4b5039');floor.addColorStop(1,'#202b25');ctx.fillStyle=floor;ctx.fillRect(0,horizon,w,h-horizon);
    const strip=Math.max(2,Math.floor(w/550));const depths=[];for(let x=0;x<w;x+=strip){const camera=(x/w-.5)*FOV,a=player.a+camera,d=ray(player.x,player.y,a,22)*Math.cos(camera);depths.push({x,d,a});const wallH=Math.min(h*1.5,h*.86/Math.max(.12,d));const top=horizon-wallH/2;const side=Math.abs(Math.sin(a*1.55));const shade=clamp(116-d*4-side*24,36,116);ctx.fillStyle=`rgb(${shade*.91},${shade},${shade*.72})`;ctx.fillRect(x,top,strip+1,wallH);ctx.fillStyle=`rgba(19,23,18,${clamp(.06+d*.018,.08,.43)})`;ctx.fillRect(x,top,strip+1,wallH);const tile=Math.floor((x/strip)*.67)%7;if(tile===0){ctx.fillStyle='rgba(195,185,137,.09)';ctx.fillRect(x,top+wallH*.18,strip+1,2);}}
    const objects=[];for(const b of bots)if(b.alive)objects.push({...b,kind:'bot',d:dist(b,player)});for(const l of loot)if(!l.taken)objects.push({...l,kind:'loot',d:dist(l,player)});objects.sort((a,b)=>b.d-a.d);
    for(const o of objects){const a=wrap(Math.atan2(o.y-player.y,o.x-player.x)-player.a);if(Math.abs(a)>FOV*.62||o.d<.25)continue;const sx=(.5+a/FOV)*w,sz=Math.min(h*.56,h*.56/o.d),sy=horizon+sz*.15,visibleDepth=ray(player.x,player.y,Math.atan2(o.y-player.y,o.x-player.x),o.d);if(visibleDepth<o.d-.25)continue;if(o.kind==='bot')drawBot(sx,sy,sz,o);else drawLoot(sx,sy,sz);}
    drawGun(w,h);drawMap();if(player.hp>0&&dist(player,{x:9.5,y:9.5})>zoneRadius){ctx.strokeStyle='rgba(213,65,48,.5)';ctx.lineWidth=7;ctx.strokeRect(3,3,w-6,h-6);}
  }
  function drawBot(x,y,s,b){const ww=s*.30,hh=s*.81;ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(0,0,0,.28)';ctx.beginPath();ctx.ellipse(0,hh*.48,ww*.8,hh*.11,0,0,7);ctx.fill();const color=b.hit?'#ead6bb':'#555e4c';ctx.fillStyle=color;ctx.fillRect(-ww*.42,-hh*.13,ww*.84,hh*.52);ctx.fillStyle='#383d33';ctx.fillRect(-ww*.35,hh*.3,ww*.27,hh*.24);ctx.fillRect(ww*.08,hh*.3,ww*.27,hh*.24);ctx.fillStyle='#b7a77e';ctx.beginPath();ctx.arc(0,-hh*.27,ww*.25,0,7);ctx.fill();ctx.fillStyle='#343b32';ctx.fillRect(-ww*.29,-hh*.39,ww*.58,hh*.13);ctx.fillStyle='#272a22';ctx.fillRect(ww*.3,-hh*.04,ww*.58,hh*.07);if(b.hit){ctx.fillStyle='#f0d871';ctx.fillRect(-2,-hh*.55,4,3);}ctx.restore();}
  function drawLoot(x,y,s){const z=Math.max(5,s*.13);ctx.save();ctx.translate(x,y);ctx.fillStyle='rgba(0,0,0,.32)';ctx.beginPath();ctx.ellipse(0,z*.75,z*1.5,z*.35,0,0,7);ctx.fill();ctx.fillStyle='#84965c';ctx.fillRect(-z,-z*.5,z*2,z);ctx.strokeStyle='#e6d48c';ctx.lineWidth=1.2;ctx.strokeRect(-z,-z*.5,z*2,z);ctx.fillStyle='#e4cc76';ctx.fillRect(-z*.23,-z*.27,z*.46,z*.54);ctx.restore();}
  function drawGun(w,h){const x=w*.68,y=h*1.04;ctx.save();ctx.translate(x,y);ctx.fillStyle='#171b19';ctx.beginPath();ctx.moveTo(-w*.08,0);ctx.lineTo(-w*.055,-h*.12);ctx.lineTo(w*.115,-h*.1);ctx.lineTo(w*.16,0);ctx.closePath();ctx.fill();ctx.fillStyle='#343b35';ctx.beginPath();ctx.moveTo(-w*.04,-h*.11);ctx.lineTo(-w*.015,-h*.20);ctx.lineTo(w*.08,-h*.20);ctx.lineTo(w*.12,-h*.1);ctx.closePath();ctx.fill();ctx.fillStyle='#151917';ctx.fillRect(w*.045,-h*.23,w*.018,h*.1);ctx.fillStyle='#727664';ctx.fillRect(w*.02,-h*.218,w*.065,h*.012);ctx.fillStyle='#1d211d';ctx.fillRect(-w*.065,-h*.14,w*.1,h*.025);ctx.restore();}
  function drawMap(){const w=mapCanvas.width,cell=w/MAP;mapCtx.clearRect(0,0,w,w);mapCtx.fillStyle='#4c5946';mapCtx.fillRect(0,0,w,w);for(let y=0;y<MAP;y++)for(let x=0;x<MAP;x++)if(grid[y][x]){mapCtx.fillStyle='#62675a';mapCtx.fillRect(x*cell,y*cell,cell,cell);}mapCtx.strokeStyle='#d4d8a3';mapCtx.lineWidth=1.5;mapCtx.beginPath();mapCtx.arc(9.5*cell,9.5*cell,zoneRadius*cell,0,7);mapCtx.stroke();for(const l of loot)if(!l.taken){mapCtx.fillStyle='#ddc477';mapCtx.fillRect(l.x*cell-2,l.y*cell-2,4,4);}for(const b of bots)if(b.alive){mapCtx.fillStyle='#d58a61';mapCtx.beginPath();mapCtx.arc(b.x*cell,b.y*cell,2,0,7);mapCtx.fill();}mapCtx.fillStyle='#f1ebca';mapCtx.beginPath();mapCtx.arc(player.x*cell,player.y*cell,3.5,0,7);mapCtx.fill();mapCtx.strokeStyle='#f1ebca';mapCtx.lineWidth=2;mapCtx.beginPath();mapCtx.moveTo(player.x*cell,player.y*cell);mapCtx.lineTo((player.x+Math.cos(player.a)*.8)*cell,(player.y+Math.sin(player.a)*.8)*cell);mapCtx.stroke();}
  function frame(now){const dt=Math.min(.04,(now-lastFrame)/1000||0);lastFrame=now;update(dt);draw();requestAnimationFrame(frame);}requestAnimationFrame(frame);
  $('#start-btn').addEventListener('click',reset);$('#again-btn').addEventListener('click',reset);$('#sound-btn').addEventListener('click',()=>{soundOn=!soundOn;$('#sound-btn').textContent=soundOn?'♫':'♪';showToast(soundOn?'音效已开启':'音效已关闭');});
  addEventListener('keydown',e=>{const k=e.key.toLowerCase();keys.add(k);if(k==='r')reload();if(k===' '){e.preventDefault();}});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  canvas.addEventListener('click',()=>{if(gameState==='playing'&&!mobile&&!document.pointerLockElement)canvas.requestPointerLock?.();});document.addEventListener('mousemove',e=>{if(gameState==='playing'&&document.pointerLockElement===canvas)player.a+=e.movementX*.0022;});canvas.addEventListener('mousedown',e=>{if(e.button===0){firing=true;shoot();}});addEventListener('mouseup',()=>firing=false);canvas.addEventListener('touchstart',e=>{if(mobile&&gameState==='playing'){const t=e.changedTouches[0];if(t.clientX>innerWidth*.32)lookTouch={id:t.identifier,x:t.clientX,y:t.clientY};}},{passive:false});canvas.addEventListener('touchmove',e=>{if(!lookTouch)return;for(const t of e.changedTouches)if(t.identifier===lookTouch.id){player.a+=(t.clientX-lookTouch.x)*.006;lookTouch.x=t.clientX;lookTouch.y=t.clientY;}e.preventDefault();},{passive:false});canvas.addEventListener('touchend',e=>{for(const t of e.changedTouches)if(lookTouch&&t.identifier===lookTouch.id)lookTouch=null;});let lookTouch=null;let touchMove={x:0,y:0};
  const stick=$('#stick-zone'),knob=$('#stick-knob');let stickId=null;stick.addEventListener('pointerdown',e=>{stickId=e.pointerId;stick.setPointerCapture(stickId);setStick(e);});stick.addEventListener('pointermove',e=>{if(stickId===e.pointerId)setStick(e);});const stopStick=()=>{stickId=null;touchMove={x:0,y:0};knob.style.transform='translate(0,0)';};stick.addEventListener('pointerup',stopStick);stick.addEventListener('pointercancel',stopStick);function setStick(e){const r=stick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),m=Math.hypot(dx,dy),lim=48,n=Math.min(1,m/lim);touchMove={x:dx/(m||1)*n,y:-dy/(m||1)*n};knob.style.transform=`translate(${dx/(m||1)*n*lim}px,${dy/(m||1)*n*lim}px)`;}
  const fire=$('#fire-touch');fire.addEventListener('pointerdown',e=>{e.preventDefault();firing=true;shoot();});['pointerup','pointercancel','pointerleave'].forEach(ev=>fire.addEventListener(ev,()=>firing=false));$('#reload-touch').addEventListener('pointerdown',e=>{e.preventDefault();reload();});
})();
