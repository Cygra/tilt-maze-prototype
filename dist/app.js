import {stars} from './space.js'
import {maze,sizes,newBall,step} from './world.js'
import {Motion,screenAngle} from './motion.js'
import {Painter} from './board.js'

const $ = id => document.getElementById(id)
stars($('dust'))
const levels=[...$('levels').children]
const modal=$('modal'), close=$('close'), ok=$('ok'), extra=$('extra')
const device=new Motion()
const veneer=new Image()
veneer.src='walnut.webp'
await veneer.decode().catch(()=>{})
const painter=new Painter($('tray'),$('marble'),veneer)
const get = key => {try{return localStorage.getItem('tilt.v1.'+key)}catch{return null}}
const set = (key,v) => {try{localStorage.setItem('tilt.v1.'+key,v)}catch{}}
// Keep the unchanged first maze's record and leave previous courses intact.
const bestKey = i => i===0 ? 'best.0' : 'best.course2.'+i
const best = sizes.map((_,i)=>Number(get(bestKey(i)))||0)
const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches
let enabled=get('sound')!=='off',audio,lastSound=-1
let mode='idle', game, ball, elapsed=0, prev=0, request, wasPlaying=false
let cancelDialog, clockSecond=-1

function unlockAudio(){
  if(!enabled)return
  try {
    const Context=window.AudioContext||window.webkitAudioContext
    if(!audio&&Context)audio=new Context()
    if(audio?.state==='suspended')audio.resume().catch(()=>{})
  }catch{}
}
function note(hz,duration=.07,gain=.04,delay=0,fall=1){
  if(!enabled||audio?.state!=='running')return
  const t=audio.currentTime+delay, env=audio.createGain(), osc=audio.createOscillator()
  osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(hz*fall,t+duration)
  env.gain.setValueAtTime(.00001,t)
  env.gain.exponentialRampToValueAtTime(gain,t+.006)
  env.gain.exponentialRampToValueAtTime(.00001,t+duration)
  osc.connect(env);env.connect(audio.destination);osc.start(t);osc.stop(t+duration+.02)
}
function soundLabel(){
  $('sound').title=enabled?'关闭音效':'开启音效'
  $('sound').setAttribute('aria-label',$('sound').title)
  $('sound').querySelector('use').setAttribute('href',enabled?'#volume':'#muted')
}
$('sound').onclick=()=>{
  enabled=!enabled;set('sound',enabled?'on':'off');soundLabel();unlockAudio();note(700)
}
const fmt = s => [Math.floor(s/60), Math.floor(s%60)].map(v=>String(v).padStart(2,'0')).join(':')
const precise = s => fmt(s)+'.'+Math.floor(s*10)%10
function time(){
  if(clockSecond!==Math.floor(elapsed)){
    clockSecond=Math.floor(elapsed);$('clock').textContent=fmt(elapsed)
  }
}
function message({title,info,icon='device',action,run,second,other,cancel}) {
  $('heading').textContent=title
  $('info').innerHTML=info
  modal.querySelector('.badge use').setAttribute('href','#'+icon)
  const invoke=fn=>()=>{if(modal.open)modal.close();cancelDialog=null;fn?.()}
  ok.textContent=action;ok.onclick=invoke(run)
  extra.hidden=!second;extra.textContent=second||'';extra.onclick=invoke(other)
  close.hidden=!cancel;cancelDialog=cancel?invoke(cancel):null
  if(!modal.open)modal.showModal()
  ok.focus({preventScroll:true})
}
close.onclick=()=>cancelDialog?.()
modal.oncancel=e=>{e.preventDefault();cancelDialog?.()}
modal.onclick=e=>{
  if(e.target!==modal)return
  const b=modal.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)cancelDialog?.()
}
function markLevel() {
  levels.forEach((btn,i)=>{
    if(i===game.level)btn.setAttribute('aria-current','step')
    else btn.removeAttribute('aria-current')
    btn.classList.toggle('done',!!best[i])
    const label='第 '+(i+1)+' 关'+(best[i]?'，最佳 '+precise(best[i]):'')
    btn.title=label;btn.setAttribute('aria-label',label)
  })
}
function idle(preserve=false){
  mode='idle'
  $('float').classList.remove('still')
  if(preserve)painter.tilt(0,0,true)
  device.off()
  cancelAnimationFrame(request)
  wasPlaying=preserve
  $('idle').hidden=false;$('playing').hidden=true
  $('start').classList.remove('wait');$('start').disabled=false
  $('start').querySelector('span').textContent=preserve?'校准并继续':'校准并开始'
  $('tip').textContent=preserve?'已保留当前位置，握稳手机后重新校准':'用舒适的角度握稳手机，再点击校准'
  levels.forEach(b=>b.disabled=false)
}
function selectLevel(i){
  idle()
  game=maze(i);ball=newBall(game);elapsed=0
  markLevel();time()
  painter.board(game);painter.ball(ball)
  $('board').setAttribute('aria-label','第 '+(i+1)+' 关，钢珠从左上角出发，滚进右下角的旗洞即可过关')
}
function resume(){
  if(!device.neutral||device.angle!==screenAngle())return idle(true)
  mode='running';prev=performance.now()
  levels.forEach(b=>b.disabled=false)
  $('idle').hidden=true;$('playing').hidden=false
  $('tip').textContent='倾斜手机，让钢珠滚进右下角的旗洞'
  request=requestAnimationFrame(update)
}
function pause(){
  if(mode!=='running')return
  mode='paused'
  cancelAnimationFrame(request)
  ball.vx=ball.vy=0
}
function askSwitch(i){
  if(i===game.level || !['idle','running'].includes(mode))return
  const start=()=>{selectLevel(i);note(440+i*55)}
  if(mode==='idle'&&!wasPlaying)return start()
  const active=mode==='running'
  pause()
  const back=()=>active?resume():idle(true)
  message({title:'切换到第 '+(i+1)+' 关？',info:'本次进度会重置，最佳成绩会保留。',icon:'refresh',action:'切换关卡',run:start,second:'留在本关',other:back,cancel:back})
}
levels.forEach((btn,i)=>btn.onclick=()=>askSwitch(i))
function calibrate(preserve=false){
  pause();wasPlaying=preserve
  mode='calibrating'
  $('float').classList.add('still')
  painter.tilt(0,0,true)
  $('idle').hidden=false;$('playing').hidden=true
  const start=$('start')
  start.querySelector('span').textContent='正在校准'
  start.classList.add('wait');start.style.setProperty('--pct','0%');start.disabled=true
  levels.forEach(b=>b.disabled=true)
  $('tip').textContent='请允许访问运动与方向，并握稳手机'
  // Request iOS sensor access synchronously in this button's activation.
  device.calibrate((ratio,issue)=>{
    start.style.setProperty('--pct',Math.round(ratio*100)+'%')
    const hint=issue==='angle'?'请让屏幕朝上，稍微放平手机':issue==='unstable'?'手机有些晃动，请保持静止':'保持这个角度，马上就好'
    if($('tip').textContent!==hint)$('tip').textContent=hint
  },()=>{
    ball.vx=ball.vy=0
    note(587,.19,.045);note(880,.25,.036,.1)
    resume()
  },reason=>{
    idle(preserve)
    const [title,info]={
      denied:['请允许运动访问','在浏览器的网站设置中允许运动与方向访问，然后重试。如果在应用内打开，请改用手机的 Safari 或 Chrome。'],
      missing:['未收到重力数据','请在带有重力传感器的手机上打开。若已在手机上，请用 Safari 或 Chrome 打开此页面，允许访问运动与方向后重试。'],
      angle:['请稍微放平手机','让屏幕朝上，选择舒适的握持角度，避免竖直握持。'],
      unstable:['手机晃动过大','用双手握稳手机，保持片刻静止，再校准一次。']
    }[reason]
    const back=()=>idle(preserve)
    message({title,info,action:'重新校准',run:()=>calibrate(preserve),cancel:back})
  })
  unlockAudio()
}
$('start').onclick=()=>calibrate(wasPlaying)
$('recenter').onclick=()=>calibrate(true)
$('reset').onclick=()=>{
  pause()
  message({title:'重开本关？',info:'钢珠将回到起点，计时归零。',icon:'refresh',action:'重新开始',run:()=>{
    elapsed=0;time();ball=newBall(game);painter.ball(ball);resume()
  },second:'继续游戏',other:resume,cancel:resume})
}
$('hold').onclick=()=>{
  pause()
  message({title:'游戏暂停',info:'第 '+(game.level+1)+' 关 · '+fmt(elapsed),icon:'pause',action:'继续游戏',run:resume,second:'重新校准',other:()=>calibrate(true),cancel:resume})
}
$('help').onclick=()=>{
  if(mode==='sinking')return
  const active=mode==='running'
  if(mode==='calibrating')idle(wasPlaying)
  pause()
  const back=()=>{if(active)resume()}
  message({title:'怎么玩',info:'<p><b>校准</b>　用舒服的角度握住手机，屏幕略朝上。点击校准，允许访问运动与方向，保持片刻静止。</p><p><b>滚球</b>　向前倾，球往屏幕上方滚；向后倾，球往下滚。左右同理。倾斜越大，滚得越快。</p><p><b>过关</b>　让钢珠滚入右下角的旗洞。换了握姿时，重新校准可以保留当前位置。</p>',action:active?'继续游戏':'知道了',run:back,cancel:back})
}
function update(now){
  if(mode!=='running')return
  if(screenAngle()!==device.angle) return idle(true)
  const dt=Math.max(0,Math.min((now-prev)/1000,.08))
  elapsed+=Math.max(0,(now-prev)/1000);prev=now;time()
  const [x,y]=device.input(dt)
  painter.tilt(x,y)
  const n=Math.max(1,Math.ceil(dt*155))
  const ox=ball.x,oy=ball.y
  for(let i=0;i<n;i++){
    const {impact,won}=step(game,ball,x,y,dt/n)
    if(won)return finish(now)
    if(impact>1.0 && now-lastSound>95){
      lastSound=now;note(430+impact*19,.095,.013*impact,0,.48)
    }
  }
  if(painter.moved||ox!==ball.x||oy!==ball.y)painter.ball(ball)
  request=requestAnimationFrame(update)
}
function finish(now){
  mode='sinking';device.off()
  levels.forEach(b=>b.disabled=true)
  $('playing').hidden=true
  $('tip').textContent='过关！'
  const i=game.level,record=!best[i]||elapsed<best[i]
  if(record){best[i]=elapsed;set(bestKey(i),elapsed)}
  markLevel()
  const last=i===sizes.length-1,all=best.every(Boolean)
  const x=ball.x,y=ball.y
  const won=()=>{
    mode='won'
    const next=last?(all?0:best.findIndex(t=>!t)):i+1
    message({title:last&&all?'五关全部通过！':'第 '+(i+1)+' 关通过！',icon:'cup',info:'<strong>'+precise(elapsed)+'</strong>'+(record?'本关新纪录':'最佳用时 '+precise(best[i])),action:last?(all?'从第一关开始':'挑战第 '+(next+1)+' 关'):'下一关',run:()=>selectLevel(next),second:'再玩一次',other:()=>selectLevel(i)})
  }
  ;[523,659,784,1047].forEach((v,i)=>note(v,.42,.055,i*.095))
  function sink(t) {
    const ratio=reduceMotion?1:Math.min(1,(t-now)/390)
    ball.x=x+(game.end[0]-x)*Math.min(1,ratio*2)
    ball.y=y+(game.end[1]-y)*Math.min(1,ratio*2)
    painter.ball(ball,ratio*ratio)
    if(ratio===1)won()
    else request=requestAnimationFrame(sink)
  }
  request=requestAnimationFrame(sink)
}
function interrupt(){
  if(mode==='calibrating')idle(wasPlaying)
  else if(mode==='running'||mode==='paused'){
    if(modal.open)modal.close()
    idle(true)
  }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()})
window.addEventListener('pagehide',interrupt)
window.addEventListener('orientationchange',interrupt)
window.screen.orientation?.addEventListener?.('change',interrupt)
soundLabel();selectLevel(0)
