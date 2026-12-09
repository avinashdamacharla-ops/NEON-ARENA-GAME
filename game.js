const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const bestEl = document.getElementById("best");
const livesEl = document.getElementById("lives");
const overlay = document.getElementById("overlay");
const titleEl = document.getElementById("overlay-title");
const copyEl = document.getElementById("overlay-copy");
const startBtn = document.getElementById("start");

const W = canvas.width, H = canvas.height;
const keys = {};
const pointer = { x: W / 2, y: H / 2, down: false };
let player, shots, drones, particles, orbs, score, lives, running, lastTime, spawnTimer, fireTimer, dashTimer;
let best = Number(localStorage.getItem("neonArenaBest") || 0);
bestEl.textContent = best;

function reset() {
  player = { x: W / 2, y: H / 2, r: 14, speed: 245, invuln: 0 };
  shots = []; drones = []; particles = []; orbs = [];
  score = 0; lives = 3; spawnTimer = 0; fireTimer = 0; dashTimer = 0;
  updateHud();
}
function updateHud() {
  scoreEl.textContent = score;
  livesEl.textContent = lives;
}
function startGame() {
  reset(); running = true; lastTime = performance.now();
  overlay.classList.add("hidden");
  requestAnimationFrame(loop);
}
startBtn.addEventListener("click", startGame);

window.addEventListener("keydown", e => {
  keys[e.key.toLowerCase()] = true;
  if (["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"," "].includes(e.key)) e.preventDefault();
  if (e.code === "Space" && running && dashTimer <= 0) {
    dashTimer = 1.2; player.invuln = Math.max(player.invuln, .35);
    const dx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
    const dy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
    const len = Math.hypot(dx,dy) || 1;
    player.x = clamp(player.x + dx / len * 95, 20, W - 20);
    player.y = clamp(player.y + dy / len * 95, 20, H - 20);
    burst(player.x, player.y, "#4de8ff", 12);
  }
});
window.addEventListener("keyup", e => keys[e.key.toLowerCase()] = false);
canvas.addEventListener("mousemove", e => {
  const r = canvas.getBoundingClientRect();
  pointer.x = (e.clientX - r.left) * W / r.width;
  pointer.y = (e.clientY - r.top) * H / r.height;
});
canvas.addEventListener("mousedown", () => pointer.down = true);
window.addEventListener("mouseup", () => pointer.down = false);
canvas.addEventListener("touchstart", e => {
  const t = e.touches[0], r = canvas.getBoundingClientRect();
  pointer.x = (t.clientX-r.left)*W/r.width; pointer.y=(t.clientY-r.top)*H/r.height;
  pointer.down = true;
}, {passive:true});
canvas.addEventListener("touchend", () => pointer.down = false);

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function burst(x,y,color,n=7) {
  for(let i=0;i<n;i++) {
    const a=Math.random()*Math.PI*2, s=35+Math.random()*150;
    particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.25+Math.random()*.35,max:.6,color});
  }
}
function spawnDrone() {
  const side = Math.floor(Math.random()*4);
  const x = side===0 ? -20 : side===1 ? W+20 : Math.random()*W;
  const y = side===2 ? -20 : side===3 ? H+20 : Math.random()*H;
  const hp = score > 120 ? 2 : 1;
  drones.push({x,y,r: hp===2 ? 17 : 13, hp, speed: 65 + Math.min(score*.12,75) + Math.random()*25, wobble:Math.random()*6});
}
function shoot() {
  const a=Math.atan2(pointer.y-player.y,pointer.x-player.x);
  shots.push({x:player.x+Math.cos(a)*18,y:player.y+Math.sin(a)*18,vx:Math.cos(a)*560,vy:Math.sin(a)*560,life:1.1});
  burst(player.x+Math.cos(a)*18,player.y+Math.sin(a)*18,"#b6fbff",2);
}
function circle(x,y,r,color,glow=color) {
  ctx.save(); ctx.shadowBlur=18; ctx.shadowColor=glow; ctx.fillStyle=color;
  ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill(); ctx.restore();
}
function update(dt) {
  let dx=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0);
  let dy=(keys.s||keys.arrowdown?1:0)-(keys.w||keys.arrowup?1:0);
  const len=Math.hypot(dx,dy); if(len){dx/=len;dy/=len;}
  player.x=clamp(player.x+dx*player.speed*dt,18,W-18);
  player.y=clamp(player.y+dy*player.speed*dt,18,H-18);
  player.invuln=Math.max(0,player.invuln-dt); dashTimer=Math.max(0,dashTimer-dt);
  fireTimer-=dt;
  if(pointer.down && fireTimer<=0){shoot();fireTimer=.19;}
  spawnTimer-=dt;
  if(spawnTimer<=0){spawnDrone();spawnTimer=Math.max(.38,1.15-score/700);}
  shots.forEach(s=>{s.x+=s.vx*dt;s.y+=s.vy*dt;s.life-=dt;});
  shots=shots.filter(s=>s.life>0&&s.x>-20&&s.x<W+20&&s.y>-20&&s.y<H+20);
  drones.forEach(d=>{
    const a=Math.atan2(player.y-d.y,player.x-d.x);
    d.x+=Math.cos(a)*d.speed*dt; d.y+=Math.sin(a)*d.speed*dt; d.wobble+=dt*5;
  });
  for(let i=drones.length-1;i>=0;i--){
    const d=drones[i];
    for(let j=shots.length-1;j>=0;j--){
      const s=shots[j];
      if(Math.hypot(d.x-s.x,d.y-s.y)<d.r+5){
        shots.splice(j,1); d.hp--; burst(s.x,s.y,"#ff5da8",4);
        if(d.hp<=0){score+=10; if(Math.random()<.13)orbs.push({x:d.x,y:d.y,r:8});burst(d.x,d.y,"#ff4fa3",13);drones.splice(i,1);}
        break;
      }
    }
    if(drones[i] && Math.hypot(d.x-player.x,d.y-player.y)<d.r+player.r && player.invuln<=0){
      lives--; player.invuln=1.25; burst(d.x,d.y,"#ff4fa3",12); drones.splice(i,1); updateHud();
      if(lives<=0){endGame();return;}
    }
  }
  orbs.forEach(o=>{if(Math.hypot(o.x-player.x,o.y-player.y)<o.r+player.r){score+=25;o.taken=true;burst(o.x,o.y,"#4de8ff",10);}});
  orbs=orbs.filter(o=>!o.taken);
  particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;p.vx*=.97;p.vy*=.97;});
  particles=particles.filter(p=>p.life>0);
  updateHud();
}
function drawGrid() {
  ctx.fillStyle="#090f20";ctx.fillRect(0,0,W,H);
  ctx.strokeStyle="#14213a";ctx.lineWidth=1;
  for(let x=0;x<W;x+=40){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,H);ctx.stroke();}
  for(let y=0;y<H;y+=40){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(W,y);ctx.stroke();}
  ctx.strokeStyle="#1b3850";ctx.strokeRect(12,12,W-24,H-24);
}
function draw() {
  drawGrid();
  orbs.forEach(o=>circle(o.x,o.y,o.r,"#4de8ff"));
  shots.forEach(s=>circle(s.x,s.y,4,"#c7fbff","#4de8ff"));
  drones.forEach(d=>{
    ctx.save();ctx.translate(d.x,d.y);ctx.rotate(d.wobble*.15);
    ctx.shadowBlur=16;ctx.shadowColor="#ff4fa3";ctx.fillStyle="#ff4fa3";
    ctx.beginPath();ctx.moveTo(0,-d.r);ctx.lineTo(d.r,d.r*.7);ctx.lineTo(-d.r,d.r*.7);ctx.closePath();ctx.fill();
    ctx.fillStyle="#260d2a";ctx.beginPath();ctx.arc(0,1,4,0,Math.PI*2);ctx.fill();ctx.restore();
  });
  particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life/p.max);circle(p.x,p.y,2.5,p.color);ctx.globalAlpha=1;});
  const a=Math.atan2(pointer.y-player.y,pointer.x-player.x);
  ctx.save();ctx.translate(player.x,player.y);ctx.rotate(a);
  ctx.shadowBlur=22;ctx.shadowColor="#4de8ff";ctx.fillStyle=player.invuln>0?"#ffffff":"#4de8ff";
  ctx.beginPath();ctx.moveTo(19,0);ctx.lineTo(-12,-11);ctx.lineTo(-7,0);ctx.lineTo(-12,11);ctx.closePath();ctx.fill();
  ctx.restore();
  ctx.strokeStyle="#4de8ff66";ctx.beginPath();ctx.arc(pointer.x,pointer.y,10,0,Math.PI*2);ctx.stroke();
}
function endGame() {
  running=false;
  if(score>best){best=score;localStorage.setItem("neonArenaBest",best);bestEl.textContent=best;}
  titleEl.textContent="ARENA COMPLETE";
  copyEl.textContent=`Your score: ${score}. Best score: ${best}. Ready for another round?`;
  startBtn.textContent="PLAY AGAIN";
  overlay.classList.remove("hidden");
}
function loop(now) {
  if(!running)return;
  const dt=Math.min((now-lastTime)/1000,.033);lastTime=now;
  update(dt);draw();
  if(running)requestAnimationFrame(loop);
}
draw();
