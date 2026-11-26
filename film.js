'use strict';
const $ = selector => document.querySelector(selector);
const film = $('.film');
const stage = $('.stage');
const scenes = [...document.querySelectorAll('.chapter')];
const nav = [...document.querySelectorAll('[data-index]')];
const auto = $('.autoplay');
const sound = $('.sound');
const score = $('#score');
const canvas = $('.effects');
const ctx = canvas.getContext('2d');
const quiet = matchMedia('(prefers-reduced-motion: reduce)');
const cues = [0, 4.7, 9.8, 15.2, 20.1, 25.1, 31.2];
const effects = new Map();
const image = src => Object.assign(new Image(), {src});
const petal = image('./petal.svg');
const blur = image('./blur.webp');
const peony = image('./peony.webp');
const kiss = image('./kiss.svg');
const now = () => performance.now();
const random = (a,b) => a + (b-a)*Math.random();
const clamp = (n,a,b) => Math.max(a,Math.min(n,b));
const smooth = n => (n=clamp(n,0,1),n*n*(3-2*n));
const state = {index:0, time:0, entered:now(), running:false, audio:false, muted:false, secret:false, longing:0, kisses:0};
const particles = [], blooms = [], ripples = [], prints = [];
let w,h,stars,letters,frameID,lastFrame,lastPaint,hold,timer,drag,hiddenAt,lastBloom=0,lastWheel=-1000,ambient=0;
const aim = {x:0,y:0,drag:0};
const camera = {x:0,y:0,drag:0,velocity:0};

function startSound() {
  if (!state.audio) {
    state.audio=true;
    score.volume=.73;
  }
  if (!state.muted && score.paused) score.play().catch(()=>{});
}
function chime(name, volume=.34) {
  if (state.muted || !state.audio) return;
  if (!effects.has(name)) effects.set(name,new Audio('./'+name+'.mp3'));
  const clip=effects.get(name);
  clip.volume=volume;
  clip.currentTime=0;
  clip.play().catch(()=>{});
}
function playing(on) {
  state.running=on;
  auto.setAttribute('aria-pressed',String(on));
  auto.setAttribute('aria-label',on?'Остановить автопоказ':'Запустить автопоказ');
}
function move(index, manual=true) {
  if (manual) {startSound();playing(false);}
  index=clamp(index,0,5);
  if (state.index===index) return;
  const direction=Math.sign(index-state.index);
  const old=scenes[state.index];
  const focused=old.contains(document.activeElement);
  old.inert=true;
  old.setAttribute('aria-hidden','true');
  old.classList.remove('active');
  nav[state.index].removeAttribute('aria-current');
  state.index=index;
  state.entered=now();
  film.dataset.scene=index;
  scenes[index].inert=false;
  scenes[index].removeAttribute('aria-hidden');
  scenes[index].classList.add('active');
  nav[index].setAttribute('aria-current','step');
  if (focused) nav[index].focus({preventScroll:true});
  $('.counter strong').textContent=String(index+1).padStart(2,'0');
  $('[data-action=prev]').disabled=index===0;
  $('[data-action=next]').disabled=index===5;
  clearTimeout(hold);
  clearTimeout(timer);
  film.classList.remove('hugging','garden-wide','gifted');
  $('.before-gift').hidden=false;
  $('.after-gift').hidden=true;
  $('.kiss-result').textContent='';
  blooms.length=ripples.length=prints.length=0;
  gust(direction);
  chime('pass',.19);
  if (index===4 || index===5) timer=setTimeout(()=>garden(index===5?13:6,true),index===4&&!quiet.matches?2200:160);
}
function start(replay=false) {
  startSound();
  if (replay) {
    move(0,false);
    state.entered=now();
    state.secret=false;
    state.longing=state.kisses=0;
    blooms.length=prints.length=0;
    film.classList.remove('garden-wide');
    for (const selector of ['.longing-result','.kiss-result','.hug-result','.secret-result']) $(selector).textContent='';
  }
  state.time=cues[state.index];
  if (score.readyState) score.currentTime=state.time;
  else score.addEventListener('loadedmetadata',()=>{if(state.running)score.currentTime=state.time;},{once:true});
  playing(true);
}
function bloom(x,y,r,delay=0,stay=false) {
  if (blooms.length>=26) blooms.shift();
  blooms.push({x,y,r,start:now()+delay,angle:random(-1.6,1.6),stay});
}
function garden(count,edge=false) {
  for(let i=0;i<count;i++) {
    const a=random(0,Math.PI*2), d=random(.76,1.05);
    let x=edge?w*(.5+Math.cos(a)*.49*d):w*random(.08,.92);
    let y=edge?h*(.5+Math.sin(a)*.47*d):h*random(.08,.92);
    const portraitScene=state.index===0||state.index===5;
    const mobile=w<650;
    if(portraitScene&&edge){
      // Keep the portrait and the lines of the letter clear as the garden grows.
      if(mobile&&y<h*.43&&x>w*.18&&x<w*.85) x=w*(x>w*.5?.99:.02);
      if(mobile&&y>=h*.43&&y<h*.83&&x<w*.88) y=h*random(.88,.99);
      if(!mobile&&y<h*.66&&x>w*.55&&x<w*.85) y=h*random(.80,.98);
    }
    const maxRadius=Math.min(mobile?57:77,w*.17);
    bloom(x,y,random(20,maxRadius),random(0,650),edge&&state.index===5);
  }
}
function ripple(x,y,power=1) {
  if(ripples.length>=6) ripples.shift();
  ripples.push({x,y,power,start:now()});
}
function reveal() {
  if(state.index!==2 || state.secret) return;
  state.secret=true;
  state.secretAt=now();
  $('.secret-result').textContent='Официально самая прекрасная всраточка.';
  chime('bloom',.46);
}
const longing=['Вот настолько.','Нет, даже больше.','Ладно. Очень сильно.','Юленька, ну иди уже обниму.'];
function hug() {
  playing(false);
  $('.hug-result').textContent='';
  film.classList.remove('hugging');
  void film.offsetWidth;
  film.classList.add('hugging');
  garden(15,true);
  chime('hug',.52);
  clearTimeout(timer);
  timer=setTimeout(()=>{$('.hug-result').textContent='Обнимашки доставлены';},quiet.matches?0:1000);
}
function gift() {
  playing(false);
  film.classList.add('gifted');
  garden(19,true);
  gust(-1,1.6);
  ripple(w*.68,h*.56,1.7);
  chime('gift',.54);
  clearTimeout(timer);
  timer=setTimeout(()=>{
    $('.before-gift').hidden=true;
    $('.after-gift').hidden=false;
    $('.after-gift button').focus({preventScroll:true});
  },quiet.matches?0:930);
}
film.addEventListener('click',e=>{
  const button=e.target.closest('button');
  if(!button||button.disabled) return;
  if(button===sound) {
    state.muted=!state.muted;
    sound.setAttribute('aria-pressed',String(!state.muted));
    sound.setAttribute('aria-label',state.muted?'Включить звук':'Выключить звук');
    $('.sound-label').textContent=state.muted?'Звук выкл.':'Звук вкл.';
    if(state.muted) { score.pause();effects.forEach(clip=>clip.pause()); }
    else { startSound();if(state.running&&score.readyState)score.currentTime=state.time;score.play().catch(()=>{}); }
    return;
  }
  startSound();
  if(button.dataset.index!==undefined) {move(Number(button.dataset.index));return;}
  switch(button.dataset.action) {
    case 'start': start(true); break;
    case 'replay': start(true); nav[0].focus({preventScroll:true});break;
    case 'auto': state.running?playing(false):start();break;
    case 'prev': move(state.index-1);break;
    case 'next': move(state.index+1);break;
    case 'hug': hug();break;
    case 'gift': gift();break;
    case 'longing':
      playing(false);
      state.longing=Math.min(state.longing+1,4);
      $('.longing-result').textContent=longing[state.longing-1];
      garden(4+state.longing*5,true);
      film.classList.toggle('garden-wide',state.longing>=3);
      chime('bloom',.45);
      break;
  }
  if(button.classList.contains('portrait-touch')) {
    playing(false);
    if(++state.kisses>=3) {
      $('.kiss-result').textContent='Ну всё, зацеловала.';
      for(let i=0;i<5;i++) {
        if(prints.length>=12)prints.shift();
        prints.push({x:w*random(w<650?.22:.58,.88),y:h*random(.13,w<650?.42:.67),a:random(-.7,.7),start:now()+i*100});
      }
      chime('touch');
    }
  }
});
const secret=$('.secret-word');
function holdSecret() {startSound();playing(false);clearTimeout(hold);hold=setTimeout(reveal,700);}
secret.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0)return;
  secret.setPointerCapture(e.pointerId);
  holdSecret();
});
for(const name of ['pointerup','pointercancel','lostpointercapture','blur'])secret.addEventListener(name,()=>clearTimeout(hold));
secret.addEventListener('contextmenu',e=>e.preventDefault());
secret.addEventListener('keydown',e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();if(!e.repeat)holdSecret();}});
secret.addEventListener('keyup',e=>{if(['Enter',' '].includes(e.key))clearTimeout(hold);});
document.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat)return;
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(state.index+(e.key==='ArrowRight'?1:-1));}
});
film.addEventListener('wheel',e=>{
  const delta=Math.abs(e.deltaX)>Math.abs(e.deltaY)?e.deltaX:e.deltaY;
  if(e.ctrlKey||Math.abs(delta)<(e.deltaMode?1:9))return;
  e.preventDefault();
  if(now()-lastWheel<720)return;
  lastWheel=now();
  move(state.index+Math.sign(delta));
},{passive:false});
function position(e) {
  const bounds=stage.getBoundingClientRect();
  return {x:e.clientX-bounds.left,y:e.clientY-bounds.top};
}
stage.addEventListener('pointerdown',e=>{
  if(!e.isPrimary || e.button!==0)return;
  if(e.pointerType!=='mouse'&&(e.clientX<23||e.clientX>innerWidth-23))return;
  const button=e.target.closest('button');
  if(button&&!button.classList.contains('portrait-touch'))return;
  startSound();
  const p=position(e);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,started:now(),dx:0,moving:false};
  ripple(p.x,p.y);
  if(state.index===1){playing(false);bloom(p.x,p.y,random(37,62));chime('bloom',.25);}
  else chime('touch',.16);
});
stage.addEventListener('pointermove',e=>{
  const p=position(e);
  aim.x=(p.x/w-.5)*24;
  aim.y=(p.y/h-.5)*19;
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(!drag.moving&&Math.abs(dx)>11&&Math.abs(dx)>Math.abs(dy)*1.2){
    drag.moving=true;
    stage.setPointerCapture(e.pointerId);
    film.classList.add('dragging');
    playing(false);
  }
  if(drag.moving){
    drag.dx=dx;
    const edge=(state.index===0&&dx>0)||(state.index===5&&dx<0);
    aim.drag=clamp(dx*(edge?.19:1),-w*.52,w*.52);
  }
  if(now()-lastBloom>105&&Math.hypot(dx,dy)>12){
    if(state.index===1)bloom(p.x,p.y,random(19,34));
    if(drag.moving&&!quiet.matches)spawn(p.x,p.y,Math.sign(dx),false,true);
    lastBloom=now();
  }
});
function release(e) {
  if(!drag||drag.id!==e.pointerId)return;
  const {dx,moving,started}=drag;
  drag=null;
  aim.drag=0;
  film.classList.remove('dragging');
  const distance=Math.abs(dx);
  if(e.type==='pointerup'&&moving&&(distance>Math.min(w*.18,91)||(distance>25&&distance/(now()-started)>.55)))move(state.index-Math.sign(dx));
}
window.addEventListener('pointerup',release);
window.addEventListener('pointercancel',release);
stage.addEventListener('pointerleave',()=>{aim.x=aim.y=0;});

function resize() {
  const box=stage.getBoundingClientRect();
  w=box.width;h=box.height;
  const ratio=Math.min(devicePixelRatio||1,w<650?1.15:1.45);
  canvas.width=Math.round(w*ratio);
  canvas.height=Math.round(h*ratio);
  ctx.setTransform(ratio,0,0,ratio,0,0);
  stars=Array.from({length:w<650?98:150},()=>({x:Math.random(),y:Math.random(),r:random(.45,1.7),phase:random(0,6.28),delay:random(0,.7)}));
  const sample=document.createElement('canvas');
  sample.width=245;sample.height=74;
  const paper=sample.getContext('2d',{willReadFrequently:true});
  paper.font='70px Georgia';
  paper.textAlign='center';
  paper.fillText('ЮЛЯ',122,64);
  const pixels=paper.getImageData(0,0,245,74).data;
  letters=[];
  for(let y=8;y<66;y+=4)for(let x=0;x<245;x+=4)if(pixels[(y*245+x)*4+3]>150)letters.push([x-122,y-40]);
}
new ResizeObserver(resize).observe(stage);
resize();

function spawn(x,y,direction,transition=false,gesture=false) {
  if(particles.length>=(w<650?54:89))particles.shift();
  const z=random(.27,1);
  particles.push({x,y,z,size:(transition?random(33,145):random(11,39))*z,age:0,
    life:transition?random(.48,1.14):random(3,7),a:random(-3,3),spin:random(-2,2),
    vx:transition?direction*random(170,800)*z:gesture?direction*random(50,110):random(-26,14),
    vy:transition?random(-160,165):random(13,37),transition});
}
function gust(direction,multiplier=1) {
  if(quiet.matches)return;
  for(let i=0;i<(w<650?28:48)*multiplier;i++){
    const x=direction>0?random(.38,1.12)*w:random(-.12,.62)*w;
    spawn(x,random(-.16,1.16)*h,-direction,true);
  }
}
function drawPetals(dt) {
  for(let i=particles.length-1;i>=0;i--){
    const p=particles[i];
    p.age+=dt;
    if(p.age>=p.life){particles.splice(i,1);continue;}
    p.x+=(p.vx+Math.sin(p.age*4+p.a)*27)*dt;
    p.y+=(p.vy+Math.cos(p.age*3)*13)*dt;
    p.a+=p.spin*dt;
    const sprite=p.z>.82?blur:petal;
    if(!sprite.complete||!sprite.naturalWidth)continue;
    ctx.save();
    ctx.globalAlpha=Math.min(1,p.age*12,(p.life-p.age)*3)*(p.transition?.91:.46);
    ctx.translate(p.x+camera.x*p.z,p.y+camera.y*p.z);
    ctx.rotate(p.a);
    ctx.scale(.45+.55*Math.abs(Math.sin(p.age*3+p.a)),1);
    ctx.drawImage(sprite,-p.size*.5,-p.size*.65,p.size,p.size*1.3);
    ctx.restore();
  }
}
function flower(x,y,r,progress,angle,alpha) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.globalAlpha=alpha;
  const hasTexture=peony.complete&&peony.naturalWidth;
  if(progress>=1&&hasTexture){
    ctx.drawImage(peony,-r,-r,r*2,r*2);
    ctx.restore();
    return;
  }
  const bud=1-smooth(progress*2.4);
  if(bud>0){
    ctx.fillStyle='#c983a0';
    ctx.beginPath();ctx.ellipse(0,0,r*.14,r*.19,0,0,Math.PI*2);ctx.fill();
  }
  for(let ring=0;ring<3;ring++){
    const count=7-ring;
    for(let i=0;i<count;i++){
      const open=smooth((progress-ring*.1-i*.031)*1.55);
      if(!open)continue;
      const l=r*(.81-ring*.19)*open;
      ctx.save();
      ctx.rotate(i*Math.PI*2/count+ring*.54);
      ctx.translate(0,-r*(.07+open*.09));
      const gradient=ctx.createLinearGradient(0,0,0,-l);
      gradient.addColorStop(0,'#8f4061');
      gradient.addColorStop(.65,['#ce819e','#ed9dae','#f1adbf'][ring]);
      gradient.addColorStop(1,['#eab0c2','#ffd0d7','#ffdbd7'][ring]);
      ctx.fillStyle=gradient;
      ctx.beginPath();
      ctx.moveTo(0,0);
      ctx.bezierCurveTo(-l*.50,-l*.28,-l*.65,-l*.89,-l*.12,-l);
      ctx.bezierCurveTo(l*.06,-l*1.05,l*.13,-l*.91,l*.30,-l*.95);
      ctx.bezierCurveTo(l*.60,-l*.89,l*.48,-l*.32,0,0);
      ctx.fill();
      ctx.restore();
    }
  }
  if(progress>.58&&hasTexture){
    ctx.globalAlpha*=smooth((progress-.58)*2.55)*.95;
    ctx.drawImage(peony,-r,-r,r*2,r*2);
  }
  ctx.restore();
}
function drawBlooms(ms) {
  for(let i=blooms.length-1;i>=0;i--){
    const b=blooms[i], age=(ms-b.start)/1000;
    if(age<0)continue;
    if(age>5.2&&!b.stay){blooms.splice(i,1);continue;}
    flower(b.x+camera.x*1.2,b.y+camera.y,b.r,quiet.matches?1:Math.min(1,age/.91),b.angle,b.stay?.85:clamp((5.2-age)/1.2,0,.86));
  }
}
function atmosphere(ms,t) {
  const space=state.index===2, small=w<650;
  const cx=w*(small?.5:.74),cy=h*(small?.33:.49);
  if(space){
    const glow=ctx.createRadialGradient(cx+(quiet.matches?0:Math.sin(ms/5200)*29),cy,0,cx,cy,Math.min(w,h)*.65);
    glow.addColorStop(0,'#a768a55b');
    glow.addColorStop(.45,'#62427837');
    glow.addColorStop(1,'#3c294800');
    ctx.fillStyle=glow;
    ctx.fillRect(0,0,w,h);
  }
  ctx.fillStyle=space?'#ffe2cd':'#f5cc86';
  for(const s of stars){
    const y=space||quiet.matches?s.y*h:((s.y*h-ms*.008*(1+s.r*.3))%h+h)%h;
    const pulse=quiet.matches?.65:.54+Math.sin(ms/880+s.phase)*.31;
    ctx.globalAlpha=pulse*(space?.83:.37);
    ctx.beginPath();
    ctx.arc(s.x*w+camera.x*.27,y+camera.y*.22,s.r*(space?1:.65),0,Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha=1;
  if(!space)return;
  const scale=Math.min(w*(small?.39:.165),h*.31);
  const morph=quiet.matches?1:smooth((t-1.6)/1.7);
  const outline=Array.from({length:55},(_,i)=>{
    const a=i/55*Math.PI*2, r=scale*(.62+.27*Math.cos(5*a));
    return [cx+r*Math.cos(a),cy+r*Math.sin(a)];
  });
  ctx.strokeStyle='#f5cc86';
  ctx.globalAlpha=(1-morph)*smooth(t/.8)*.54;
  ctx.beginPath();
  outline.forEach(([x,y],i)=>i===0?ctx.moveTo(x,y):ctx.lineTo(x,y));
  ctx.closePath();
  ctx.stroke();
  letters.forEach(([x,y],i)=>{
    const s=stars[i%stars.length], [ox,oy]=outline[i%outline.length];
    const gather=quiet.matches?1:smooth((t-s.delay)/1.25);
    const mix=quiet.matches?1:smooth((t-1.43-s.delay*.73)/1.54);
    const px=(s.x*w*(1-gather)+ox*gather)*(1-mix)+(cx+x*scale/102)*mix+camera.x*.65;
    const py=(s.y*h*(1-gather)+oy*gather)*(1-mix)+(cy+y*scale/102)*mix+camera.y*.65;
    ctx.fillStyle=i%5===0?'#f7adc3':'#ffd6a2';
    ctx.globalAlpha=(.36+.56*gather)*(state.secret?.86:1);
    ctx.beginPath();ctx.arc(px,py,i%7===0?1.65:.96,0,Math.PI*2);ctx.fill();
    if(state.secret&&i%9===0)flower(px,py,4+i%6,quiet.matches?1:smooth((ms-state.secretAt)/800),i,.75);
  });
  ctx.globalAlpha=1;
}
function drawTouch(ms) {
  for(let i=ripples.length-1;i>=0;i--){
    const p=ripples[i], t=(ms-p.start)/850;
    if(t>=1){ripples.splice(i,1);continue;}
    const r=(20+Math.min(w,h)*.29*(quiet.matches?1:smooth(t)))*p.power;
    const glow=ctx.createRadialGradient(p.x,p.y,0,p.x,p.y,r);
    glow.addColorStop(0,'#ffe19a70');
    glow.addColorStop(.42,'#ffc9a644');
    glow.addColorStop(1,'#e9a6b800');
    ctx.globalAlpha=(1-t)*.9;
    ctx.fillStyle=glow;
    ctx.fillRect(p.x-r,p.y-r,r*2,r*2);
  }
  ctx.globalAlpha=1;
  if(!kiss.complete||!kiss.naturalWidth)return;
  for(const p of prints){
    const t=(ms-p.start)/1000;
    if(t<0||t>5.2)continue;
    ctx.save();
    ctx.globalAlpha=smooth(t*3)*clamp(5.2-t,0,.91);
    ctx.translate(p.x,p.y-(quiet.matches?0:t*5));
    ctx.rotate(p.a);
    ctx.drawImage(kiss,-18,-10,36,20);
    ctx.restore();
  }
}
function setFilmStyle(name,value) {
  if(film.style.getPropertyValue(name)!==value)film.style.setProperty(name,value);
}
function loop(ms) {
  const elapsed=(ms-(lastFrame||ms))/1000;
  lastFrame=ms;
  if(state.running&&!drag){
    state.time+=elapsed;
    if(state.time>=cues[6])playing(false);
    else if(state.index<5&&state.time>=cues[state.index+1])move(state.index+1,false);
  }
  const t=(ms-state.entered)/1000;
  if(state.audio&&!state.muted){
    const volume=state.index===4?.13+.60*smooth((t-1.72)/1.5):state.index===2?.83:.73;
    score.volume+=(volume-score.volume)*.05;
  }
  if(!quiet.matches){
    camera.x+=(aim.x-camera.x)*.09;
    camera.y+=(aim.y-camera.y)*.09;
    camera.velocity=(camera.velocity+(aim.drag-camera.drag)*.15)*.72;
    camera.drag+=camera.velocity;
    setFilmStyle('--mx',camera.x.toFixed(1)+'px');
    setFilmStyle('--my',camera.y.toFixed(1)+'px');
    setFilmStyle('--drag',camera.drag.toFixed(1)+'px');
    if(ms-ambient>(w<650?280:180)&&state.index!==2){
      ambient=ms;
      spawn(random(0,w),random(-34,2),1);
    }
    if(state.index===3||state.index===5)setFilmStyle('--pulse',(.77+Math.sin((score.currentTime||ms/1000)*Math.PI*2/2.58)*.14).toFixed(2));
  }else{
    particles.length=0;
    camera.x=camera.y=camera.drag=0;
    for(const name of ['--mx','--my','--drag'])setFilmStyle(name,'0px');
  }
  const paintInterval=w<650||quiet.matches?30:0;
  if(!lastPaint||ms-lastPaint>=paintInterval){
    const dt=Math.min((ms-(lastPaint||ms))/1000,.15);
    lastPaint=ms;
    ctx.clearRect(0,0,w,h);
    atmosphere(ms,t);
    if(!quiet.matches)drawPetals(dt);
    drawBlooms(ms);
    drawTouch(ms);
  }
  frameID=requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){
    hiddenAt=now();
    score.pause();
    effects.forEach(clip=>clip.pause());
    cancelAnimationFrame(frameID);
  }else{
    if(hiddenAt)state.entered+=now()-hiddenAt;
    hiddenAt=0;
    lastFrame=lastPaint=0;
    if(state.audio&&!state.muted)score.play().catch(()=>{});
    frameID=requestAnimationFrame(loop);
  }
});
frameID=requestAnimationFrame(loop);
