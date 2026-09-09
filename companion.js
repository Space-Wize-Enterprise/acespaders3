/* ═══════════════════════════════════════════════════════════════
   LITTLE ACE — the canvas companion and his chat panel.

   He walks the page: the script measures real elements every frame and
   treats their top edges as platforms, so he perches on the cards and
   trays that are actually on screen. physics.js does the ballistics,
   knowledge.js answers the questions. Everything runs locally — the
   chat never makes a network request.

   Depends on window.AceKnowledge and window.AcePhysics; if either script
   failed to load, this one does nothing rather than half-building a
   companion that cannot move or talk.
   ═══════════════════════════════════════════════════════════════ */
(() => {
'use strict';
const knowledge=window.AceKnowledge,physics=window.AcePhysics;if(!knowledge||!physics)return;

/* The walkable strip. state.x is his centre, so he has to stop this far
   short of either edge or half of him leaves the viewport. Named because
   the run logic below has to test against the same number it clamps to —
   that mismatch is what used to leave him running into the wall. */
const EDGE=40;
const clampX=x=>Math.max(EDGE,Math.min(innerWidth-EDGE,x));

const pet=document.createElement('button');pet.type='button';pet.className='ace-companion ace-loading';pet.setAttribute('aria-label','Ask Little Ace about Ace, the services, or events');pet.setAttribute('aria-controls','ace-chat');pet.setAttribute('aria-expanded','false');
const canvas=document.createElement('canvas');canvas.width=224;canvas.height=264;canvas.setAttribute('aria-hidden','true');pet.append(canvas);document.body.append(pet);
const shadow=document.createElement('div');shadow.className='ace-shadow';shadow.ariaHidden='true';document.body.append(shadow);
const launcher=document.createElement('button');launcher.type='button';launcher.className='ace-launcher';launcher.innerHTML='<span aria-hidden="true">♠</span><span>Ask Little Ace</span>';launcher.setAttribute('aria-controls','ace-chat');launcher.setAttribute('aria-expanded','false');document.body.append(launcher);
const panel=document.createElement('section');panel.id='ace-chat';panel.className='ace-chat';panel.hidden=true;panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','false');panel.setAttribute('aria-labelledby','ace-chat-title');panel.innerHTML='<div class="ace-chat-head"><span class="ace-chat-symbol" aria-hidden="true">♠</span><div><h2 id="ace-chat-title">Little Ace</h2><p>Your guide to Ace Spaders</p></div><button type="button" class="ace-chat-close" aria-label="Close chat">×</button></div><div class="ace-chat-messages" role="log" aria-live="polite" aria-relevant="additions" aria-label="Conversation"></div><div class="ace-chat-suggestions" aria-label="Suggested questions"><button type="button">Advisory fees</button><button type="button">About Ace</button><button type="button">Upcoming events</button></div><form class="ace-chat-form"><label class="ace-sr" for="ace-question">Ask about Ace or the website</label><input id="ace-question" name="question" maxlength="600" autocomplete="off" placeholder="Ask about Ace, services, events…" required><button type="submit" aria-label="Send question">↑</button></form><div class="ace-chat-foot"><span>Published-site answers · stays in your browser</span><button class="ace-park" type="button">Park Little Ace</button></div>';document.body.append(panel);
const log=panel.querySelector('.ace-chat-messages'),input=panel.querySelector('input'),close=panel.querySelector('.ace-chat-close'),parkButton=panel.querySelector('.ace-park');

/* Reduced motion parks him by default rather than hiding him: the chat is
   the point, and the walking is the part that has to yield. */
const calm=matchMedia('(prefers-reduced-motion: reduce)');
let open=false,lastTopic=null,previousFocus=null,parked=false,motionPaused=calm.matches,ready=false;
try{parked=sessionStorage.getItem('ace-parked')==='yes';}catch{}
calm.addEventListener('change',e=>{motionPaused=e.matches;if(!motionPaused){state.ground=null;state.vy=0;nextDecision=clock+.8;}});

function addMessage(text,who,links=[]){const el=document.createElement('div');el.className='ace-message '+who;const label=document.createElement('span');label.className='speaker';label.textContent=who==='user'?'YOU':'LITTLE ACE';const p=document.createElement('p');p.textContent=text;el.append(label,p);if(links.length){const list=document.createElement('div');list.className='ace-message-links';for(const [title,href] of links){const a=document.createElement('a');a.textContent=title+' ↗';a.href=href;if(href.startsWith('https:')){a.target='_blank';a.rel='noopener';}list.append(a);}el.append(list);}log.append(el);while(log.children.length>50)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;}
addMessage('Hi, I’m Little Ace, the automated site guide. I can explain Ace’s work, compare the services, or find your next gathering. I answer from published site information; for personal advice, speak with Ace.','bot');

function showChat(){previousFocus=document.activeElement;open=true;panel.hidden=false;launcher.hidden=true;pet.classList.add('is-chatting');pet.setAttribute('aria-expanded','true');launcher.setAttribute('aria-expanded','true');shadow.style.opacity='0';input.focus({preventScroll:true});log.scrollTop=log.scrollHeight;}
function hideChat(){open=false;panel.hidden=true;launcher.hidden=false;pet.classList.remove('is-chatting');pet.setAttribute('aria-expanded','false');launcher.setAttribute('aria-expanded','false');(previousFocus?.isConnected?previousFocus:launcher).focus({preventScroll:true});state.x=clampX(state.x);if(state.y<0||state.y>innerHeight){state.y=innerHeight-70;state.ground=null;state.vy=0;}nextDecision=clock+1;}
pet.addEventListener('click',showChat);launcher.addEventListener('click',showChat);close.addEventListener('click',hideChat);panel.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();hideChat();}});
function ask(q){q=q.trim();if(!q)return;addMessage(q,'user');const a=knowledge.answer(q,lastTopic);lastTopic=a.id;addMessage(a.text,'bot',a.links);input.value='';input.focus({preventScroll:true});}
panel.querySelector('form').addEventListener('submit',e=>{e.preventDefault();ask(input.value);});panel.querySelectorAll('.ace-chat-suggestions button').forEach(b=>b.addEventListener('click',()=>ask(b.textContent)));
function updatePark(){parkButton.textContent=parked?'Let Little Ace roam':'Park Little Ace';}
parkButton.addEventListener('click',()=>{parked=!parked;try{sessionStorage.setItem('ace-parked',parked?'yes':'no');}catch{}updatePark();if(!parked){state.ground=null;state.vy=0;nextDecision=clock+.5;}});updatePark();

/* Source atlas is composited using a chroma key at runtime. Nothing is uploaded from the visitor. */
const img=new Image();const frames=[];const ctx=canvas.getContext('2d');let lastFrame=-1,lastFacing=0;
img.onload=()=>{
 try{const atlas=document.createElement('canvas');atlas.width=img.width;atlas.height=img.height;const ac=atlas.getContext('2d',{willReadFrequently:true});ac.drawImage(img,0,0);const data=ac.getImageData(0,0,img.width,img.height);const d=data.data;for(let i=0;i<d.length;i+=4){const r=d[i],g=d[i+1],b=d[i+2];const chroma=Math.min(r,b)-g;if(chroma>65&&r>90&&b>90){d[i+3]=0;}else if(chroma>25&&r>60&&b>60){const a=1-(chroma-25)/40;d[i+3]=Math.round(255*a);d[i]=Math.min(r,g+25);d[i+2]=Math.min(b,g+25);}}ac.putImageData(data,0,0);
 const rows=[0,330,627,922,1254].map(v=>Math.round(v*img.height/1254));
 for(let row=0;row<4;row++)for(let col=0;col<4;col++){const left=Math.round(col*img.width/4),right=Math.round((col+1)*img.width/4);let x0=right,y0=rows[row+1],x1=left,y1=rows[row];for(let y=rows[row];y<rows[row+1];y++)for(let x=left;x<right;x++){if(d[(y*img.width+x)*4+3]>150){x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);}}frames.push({image:atlas,x:x0,y:y0,w:x1-x0+1,h:y1-y0+1});}
 ready=true;pet.classList.remove('ace-loading');pet.classList.add('intro');setTimeout(()=>pet.classList.remove('intro'),6500);renderSprite(14,1);
 }catch{pet.hidden=true;shadow.hidden=true;}
};img.onerror=()=>{pet.hidden=true;shadow.hidden=true;};img.src='assets/images/ace-animation-atlas.png';
function renderSprite(index,facing){if(!ready||(lastFrame===index&&lastFacing===facing))return;lastFrame=index;lastFacing=facing;const f=frames[index];const scale=.35*1254/img.height;ctx.clearRect(0,0,224,264);ctx.save();ctx.scale(2,2);ctx.translate(56,128);if(facing<0&&index>=4&&index<=13)ctx.scale(-1,1);ctx.drawImage(f.image,f.x,f.y,f.w,f.h,-f.w*scale/2,-f.h*scale,f.w*scale,f.h*scale);ctx.restore();}

/* What he is allowed to stand on. Our own surfaces: the pricing cards and
   their trays, the testimonial quotes, the gold band, the notes panels,
   the secondary-service tiles, the activities plaque and the portrait.

   Filtered rather than scoped to `main`, because only index.html has one —
   scoping that way left him with nothing but the floor on every subpage.
   The filter keeps him out of the chrome: the fixed header, the mobile
   menu, the footer, and his own chat panel. */
const elements=[...document.querySelectorAll('.tier,.tiers,.quote,.quotes,.tiernotes,.circle__band,.alsotile,.plaque,.portrait,.form,.cta__copy')]
  .filter(el=>!el.closest('.site-head,.mnav,.foot,#ace-chat'));
elements.forEach((el,i)=>el.dataset.acePerch=String(i));
let surfaces=[],clock=0,last=0,nextDecision=1.8,lastSurfaceUpdate=-1,scroll=scrollY,landingUntil=0,crouchUntil=0,pendingJump=null,target=null,facing=-1,runGoal=null;
const state={x:Math.max(70,innerWidth-160),y:innerHeight-20,vx:0,vy:0,ground:'floor'};
let cursorX=innerWidth/2;document.addEventListener('pointermove',e=>{cursorX=e.clientX;},{passive:true});
function scan(){surfaces=[];for(let i=0;i<elements.length;i++){const el=elements[i],r=el.getBoundingClientRect();if(r.width>85&&r.top>150&&r.top<innerHeight-60&&r.right>60&&r.left<innerWidth-60){surfaces.push({id:String(i),left:Math.max(20,r.left),right:Math.min(innerWidth-20,r.right),y:r.top,el});}}surfaces.push({id:'floor',left:0,right:innerWidth,y:innerHeight-16});}
function currentSurface(){if(state.ground==='floor')return {id:'floor',left:0,right:innerWidth,y:innerHeight-16};if(state.ground===null)return null;const el=elements[Number(state.ground)];if(!el)return null;const r=el.getBoundingClientRect();return {id:state.ground,left:r.left,right:r.right,y:r.top,el};}
function choose(){
 const choices=surfaces.filter(p=>p.id!==state.ground&&state.y-p.y<220&&p.y-state.y<470&&p.right-p.left>75);
 /* Nowhere to jump to, so wander. The destination is clamped into the
    walkable strip: an unclamped one sits outside the range state.x can
    reach, |dx| never falls under the arrival threshold, and he jogs on
    the spot against the edge of the window until the page is reloaded. */
 if(!choices.length){runGoal=clampX(state.x+(Math.random()<.5?-1:1)*(90+Math.random()*90));nextDecision=clock+2;return;}
 const scored=choices.map(p=>({p,score:Math.abs((p.left+p.right)/2-state.x)+Math.abs(p.y-state.y)*.5+Math.random()*120+(p.id==='floor'?80:0)})).sort((a,b)=>a.score-b.score);
 const p=scored[Math.min(scored.length-1,Math.random()<.2?1:0)].p;
 const x=Math.max(p.left+35,Math.min(p.right-35,state.x+(Math.random()-.5)*90));
 target={id:p.id,x,y:p.y};
 const distance=Math.abs(x-state.x);const ground=currentSurface();
 /* Too far to jump: walk to the near end of the current surface first.
    Clamped for the same reason — on the floor, ground.left is 0, so the
    unclamped run-up target was 35px off the left of the screen. */
 if(distance>230&&ground){runGoal=clampX(ground.id==='floor'?Math.max(ground.left+45,Math.min(ground.right-45,x)):(x>state.x?ground.right+35:ground.left-35));nextDecision=clock+.7;return;}
 pendingJump=target;crouchUntil=clock+.16;runGoal=null;
}
function tick(ts){const dt=Math.min(.035,(ts-last)/1000||.016);last=ts;if(document.hidden){requestAnimationFrame(tick);return;}clock+=dt;
 if(!open&&ready){
  const stationary=parked||motionPaused;
  if(stationary){state.x=innerWidth-85;state.y=innerHeight-68;state.vx=0;state.vy=0;state.ground=null;renderSprite(0,1);}
  else{
   const dy=scrollY-scroll;scroll=scrollY;
   if(clock-lastSurfaceUpdate>.12||dy){scan();lastSurfaceUpdate=clock;}
   let ground=currentSurface();
   if(ground){state.y=ground.y;if(state.y<120||state.y>innerHeight+30||state.x<ground.left+6||state.x>ground.right-6){state.ground=null;state.y=Math.max(-15,Math.min(innerHeight-20,state.y));state.vy=100;ground=null;runGoal=null;pendingJump=null;}}
   else if(dy){state.y=Math.max(-15,Math.min(innerHeight-35,state.y-dy));if(Math.abs(dy)>60){state.vy=Math.max(100,state.vy);pendingJump=null;}}
   if(pendingJump&&clock>=crouchUntil){const p=surfaces.find(p=>p.id===pendingJump.id);if(p){const tx=Math.max(p.left+30,Math.min(p.right-30,pendingJump.x));physics.jump(state,{x:tx,y:p.y});facing=Math.sign(state.vx)||facing;}pendingJump=null;ground=null;}
   if(state.ground!==null){
    if(runGoal!==null&&!pendingJump){
     const dx=runGoal-state.x;state.vx=Math.sign(dx)*155;facing=Math.sign(dx)||facing;
     /* Clamped here, where the move happens, rather than only by the
        blanket clamp further down — so the arrival test below sees the
        position he was actually allowed to take. */
     state.x=clampX(state.x+state.vx*dt);
     const pinned=state.x<=EDGE||state.x>=innerWidth-EDGE;
     if(Math.abs(runGoal-state.x)<8||pinned){runGoal=null;state.vx=0;nextDecision=clock+.35;}
    }else state.vx=0;
    if(clock>=nextDecision&&!pendingJump&&runGoal===null){choose();nextDecision=clock+2+Math.random()*2;}
   }else{const hit=physics.step(state,dt,surfaces,innerWidth);if(hit){landingUntil=clock+.23;nextDecision=clock+.8+Math.random()*1.4;target=null;}}
   if(state.y>innerHeight+60){state.y=innerHeight-16;state.ground='floor';state.vy=state.vx=0;nextDecision=clock+.5;}
   state.x=clampX(state.x);
   let index=0;
   if(pendingJump)index=8;
   else if(clock<landingUntil)index=clock<landingUntil-.11?12:13;
   else if(state.ground===null)index=state.vy<-180?9:state.vy<100?10:11;
   else if(Math.abs(state.vx)>1)index=4+Math.floor(clock*10)%4;
   else {const phase=clock%8;index=phase<.2?3:phase>6.8?14:phase>6.2?2:Math.abs(cursorX-state.x)>150?1:0;if(phase<.5)facing=cursorX>state.x?1:-1;}
   renderSprite(index,facing);
  }
  pet.style.transform=`translate3d(${(state.x-56).toFixed(1)}px,${(state.y-128).toFixed(1)}px,0)`;
  const shadowY=state.ground!==null?state.y:innerHeight-16;const distance=Math.max(0,shadowY-state.y);shadow.style.opacity=stationary?'0':String(Math.max(.08,.6-distance/450));shadow.style.transform=`translate3d(${state.x-26}px,${shadowY-3}px,0) scale(${Math.max(.35,1-distance/600)},1)`;
 }else scroll=scrollY;
 requestAnimationFrame(tick);
}
/* A narrower window can leave his goal outside the new walkable strip, so
   it is dropped rather than carried across the resize. */
window.addEventListener('resize',()=>{scan();state.x=clampX(state.x);runGoal=null;if(state.y>innerHeight)state.y=innerHeight-16;});
scan();requestAnimationFrame(tick);
})();
