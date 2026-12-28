import {stars} from './space.js'
import {maze,sizes,newBall,step} from './world.js'
import {Motion} from './motion.js'
import {Swipe} from './swipe.js'
import {Sound} from './sound.js'
import {Painter} from './board.js'

const $ = id => document.getElementById(id)
stars($('dust'))
const scene=$('scene'), modal=$('modal'), picker=$('picker'), calibration=$('calibration')
const device=new Motion(), swipe=new Swipe()
const get = key => {try{return localStorage.getItem('tilt.v1.'+key)}catch{return null}}
const set = (key,v) => {try{localStorage.setItem('tilt.v1.'+key,v)}catch{}}
const bestKey = i => i===0 ? 'best.0' : 'best.course2.'+i
const best = sizes.map((_,i)=>Number(get(bestKey(i)))||0)
const names = sizes.map(s=>s.name || {square:'方形',octagon:'八边形',hex:'六边形'}[s.kind])
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
const sound=new Sound(get('sound')!=='off')
const saved=get('control')
let control=['swipe','tilt'].includes(saved) ? saved : matchMedia('(pointer: coarse)').matches?'tilt':'swipe'
let mode='loading', game, ball, elapsed=0, prev=0, request, lastHit, clockSecond=-1
let cancelDialog, preserve=false

for(const event of ['pointerdown','pointerup','keydown','click']){
  document.addEventListener(event,()=>sound.unlock(),{capture:true,passive:true})
}
function soundLabel(){
  $('sound').title=sound.enabled?'关闭音效':'开启音效'
  $('sound').setAttribute('aria-label',$('sound').title)
  $('sound').querySelector('use').setAttribute('href',sound.enabled?'#volume':'#muted')
}
$('sound').onclick=()=>{
  sound.enabled=!sound.enabled
  set('sound',sound.enabled?'on':'off')
  soundLabel()
  if(sound.enabled){sound.unlock();sound.play('select')}
  else sound.stop()
}
soundLabel()

const veneer=new Image()
veneer.src='walnut.webp'
await veneer.decode().catch(()=>{})
const painter=new Painter($('tray'),$('marble'),veneer)
const fmt = s => [Math.floor(s/60), Math.floor(s%60)].map(v=>String(v).padStart(2,'0')).join(':')
const precise = s => fmt(s)+'.'+Math.floor(s*10)%10
function time(){
  if(clockSecond!==Math.floor(elapsed)){
    clockSecond=Math.floor(elapsed);$('clock').textContent=fmt(elapsed)
  }
}

function dismiss(){
  cancelDialog=null
  for(const dialog of [picker,modal,calibration])if(dialog.open)dialog.close()
}
function invoke(fn){
  return ()=>{dismiss();fn()}
}
for(const dialog of [picker,modal]){
  dialog.oncancel=e=>{e.preventDefault();cancelDialog?.()}
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const b=dialog.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)cancelDialog?.()
  }
}
$('close').onclick=$('close-picker').onclick=()=>cancelDialog?.()
function message({title,info,icon='device',action,run,second,other,cancel,score,recenter=false}){
  $('heading').textContent=title
  const body=$('info')
  body.textContent=info||''
  if(score){
    const result=document.createElement('strong')
    result.textContent=score
    body.prepend(result)
  }
  if(!info)body.append($('guide').content.cloneNode(true))
  modal.classList.toggle('guide',!info)
  modal.querySelector('.badge use').setAttribute('href','#'+icon)
  $('ok').textContent=action
  $('ok').onclick=invoke(run)
  $('alternatives').hidden=!second
  $('extra').textContent=second||''
  $('extra').onclick=other?invoke(other):null
  $('calibrate-paused').hidden=!recenter
  $('close').hidden=!cancel
  cancelDialog=cancel?invoke(cancel):null
  modal.showModal()
  modal.scrollTop=0
}

function catalog(back){
  const groups=new Map()
  sizes.forEach((spec,i)=>{
    const title=spec.collection||'经典关卡'
    if(!groups.has(title)){
      const group=document.createElement('section')
      group.className='collection'
      const heading=document.createElement('h3')
      heading.textContent=title
      const grid=document.createElement('div')
      grid.className='courses'
      group.append(heading,grid)
      groups.set(title,group)
    }
    const card=document.createElement('button')
    card.className='course'
    const preview=new Image()
    preview.alt=''
    preview.src='previews/preview'+i+'.jpg'
    card.append(preview,(i+1)+' · '+names[i])
    if(i===game.level)card.setAttribute('aria-current','step')
    if(best[i]){
      const record=document.createElement('span')
      record.textContent='✓ '+precise(best[i])
      card.append(record)
    }
    card.setAttribute('aria-label','第 '+(i+1)+' 关，'+names[i]+(best[i]?'，最佳 '+precise(best[i]):''))
    card.onclick=invoke(()=>askSwitch(i,back))
    groups.get(title).lastElementChild.append(card)
  })
  $('catalog').replaceChildren(...[...groups.values()].reverse())
  $('completion').textContent='已通过 '+best.filter(Boolean).length+' / '+sizes.length
  cancelDialog=invoke(back)
  picker.showModal()
  $('catalog').scrollTop=0
}
function askSwitch(i,back){
  if(i===game.level)return back()
  const start=()=>{
    selectLevel(i)
    sound.play('select',1,Math.min(1.5,.85+i*.08))
  }
  if(mode==='idle'&&!preserve)return start()
  message({title:'切换到第 '+(i+1)+' 关？',info:'本次进度会重置，最佳成绩会保留。',icon:'refresh',
    action:'切换关卡',run:start,second:'留在本关',other:back,cancel:back})
}

function show(state,tip){
  mode=state
  const idle=mode==='idle', running=mode==='running', tilt=control==='tilt'
  $('float').classList.toggle('still',!idle)
  $('levels').disabled=!(idle||running)
  $('number').textContent=game.level+1
  $('levels').setAttribute('aria-label','选择关卡，当前第 '+(game.level+1)+' 关')
  $('board').setAttribute('aria-label','第 '+(game.level+1)+' 关，'+names[game.level]+'，'+(tilt?'倾斜手机':'按住滑动')+'让钢珠滚进旗洞')
  $('idle').hidden=!idle
  $('playing').hidden=!running
  $('tilt').setAttribute('aria-pressed',tilt)
  $('swipe').setAttribute('aria-pressed',!tilt)
  $('tip').textContent=tip
  $('recenter').hidden=!(tilt&&(running||(idle&&device.ready)))
  if(idle){
    $('start').disabled=false
    $('start').querySelector('svg').toggleAttribute('hidden',!tilt)
    $('start').querySelector('span').textContent=tilt&&!device.ready
      ? preserve?'校准并继续':'校准并开始' : preserve?'继续游戏':'开始游戏'
    $('switch').hidden=false
    $('switch').textContent=tilt?'改用滑动':'改用重力'
  }
}
function stop(){
  cancelAnimationFrame(request)
  swipe.release()
  device.off()
  sound.stop()
  ball.vx=ball.vy=0
}
function idle(){
  stop()
  painter.tilt(0,0,true)
  show('idle',control==='swipe'?'滑动模式 · 松手回正':device.ready?'重力模式 · 握稳后继续':'屏幕略朝上，握稳手机后校准')
}
function selectLevel(i){
  if(ball)stop()
  game=maze(i)
  ball=newBall(game)
  lastHit=-Infinity
  elapsed=0
  preserve=false
  time()
  painter.board(game)
  painter.ball(ball)
  if(document.hidden || (control==='tilt' && device.needsGesture))idle()
  else resume()
}
function resume(){
  if(document.hidden)return idle()
  if(control==='tilt'){
    if(!device.ready)return calibrate()
    device.resume()
  }
  show('running',control==='swipe'?'按住屏幕滑动，松手回正':'倾斜手机，让球入洞')
  preserve=true
  prev=performance.now()
  request=requestAnimationFrame(update)
}
function pause(){
  if(mode!=='running')return
  mode='paused'
  stop()
}
function changeControl(next){
  if(next===control)return
  dismiss()
  stop()
  control=next
  set('control',control)
  painter.tilt(0,0,true)
  resume()
}
const swap=()=>changeControl(control==='tilt'?'swipe':'tilt')
$('tilt').onclick=()=>changeControl('tilt')
$('swipe').onclick=()=>changeControl('swipe')
$('switch').onclick=swap
$('skip').onclick=swap
calibration.oncancel=e=>{e.preventDefault();swap()}
$('start').onclick=resume

function sensorError(reason){
  dismiss()
  idle()
  const [title,info]={
    denied:['请允许运动访问','请在浏览器的网站设置中允许运动与方向访问，或直接改用滑动。'],
    missing:['未收到重力数据','请在带有重力传感器的手机上打开，或直接改用滑动。'],
    angle:['请稍微放平手机','让屏幕朝上，选择舒适的握持角度，避免竖直握持。'],
    unstable:['手机晃动过大','用双手握稳手机，保持片刻静止，再校准一次。']
  }[reason]
  message({title,info,action:'改用滑动',run:swap,second:'重新校准',other:calibrate,cancel:()=>{}})
}
function calibrate(){
  stop()
  painter.tilt(0,0,true)
  show('calibrating','')
  $('progress').value=0
  $('calibration-tip').textContent='屏幕略朝上，请握稳手机'
  calibration.showModal()
  // On iOS the permission request must run during the activating click.
  device.calibrate((ratio,issue)=>{
    $('progress').value=Math.round(ratio*100)
    const hint=issue==='angle'?'请让屏幕朝上，稍微放平手机':issue==='unstable'?'手机有些晃动，请保持静止':'请握稳手机，保持静止'
    if($('calibration-tip').textContent!==hint)$('calibration-tip').textContent=hint
  },()=>{
    sound.play('ready')
    const done=performance.now()+120
    function reveal(now){
      if(now<done)request=requestAnimationFrame(reveal)
      else {dismiss();resume()}
    }
    request=requestAnimationFrame(reveal)
  },sensorError)
}
$('recenter').onclick=calibrate
$('calibrate-paused').onclick=invoke(calibrate)
$('levels').onclick=()=>{
  const active=mode==='running'
  pause()
  catalog(()=>{if(active)resume()})
}
$('reset').onclick=()=>{
  pause()
  message({title:'重开本关？',info:'钢珠将回到起点，计时归零。',icon:'refresh',action:'重新开始',run:()=>{
    elapsed=0;time();ball=newBall(game);painter.tilt(0,0,true);painter.ball(ball);resume()
  },second:'继续游戏',other:resume,cancel:resume})
}
$('hold').onclick=()=>{
  pause()
  const tilt=control==='tilt'
  message({title:'游戏暂停',info:'第 '+(game.level+1)+' 关 · '+fmt(elapsed)+(tilt?' · 重力模式':' · 滑动模式'),
    icon:'pause',action:'继续游戏',run:resume,second:tilt?'改用滑动':'改用重力',other:swap,recenter:tilt,cancel:resume})
}
$('help').onclick=()=>{
  if(!['running','idle'].includes(mode))return
  const active=mode==='running'
  pause()
  const back=()=>{if(active)resume()}
  message({title:'怎么玩',action:active?'继续游戏':'知道了',run:back,cancel:back})
}

scene.onpointerdown=e=>{
  if(mode!=='running'||control!=='swipe'||swipe.origin||e.button!==0||e.target.closest('button'))return
  scene.setPointerCapture(e.pointerId)
  swipe.start(e)
}
scene.onpointermove=e=>swipe.move(e,painter.width)
scene.onpointerup=e=>swipe.end(e.pointerId)
scene.onpointercancel=scene.onlostpointercapture=e=>{
  if(e.pointerId===swipe.origin?.id)swipe.release()
}
window.addEventListener('blur',()=>swipe.release())

function update(now){
  if(mode!=='running')return
  if(control==='tilt'){
    if(!device.ready)return rotate()
    if(now-device.last>1500)return sensorError('missing')
  }
  const passed=Math.max(0,(now-prev)/1000)
  const dt=Math.min(passed,.08)
  elapsed+=passed;prev=now;time()
  const [x,y]=control==='swipe'?swipe.input():device.input(dt)
  painter.tilt(x,y)
  const n=Math.max(1,Math.ceil(dt*155))
  const ox=ball.x,oy=ball.y
  let hardest=0
  for(let i=0;i<n;i++){
    const {impact,won}=step(game,ball,x,y,dt/n)
    if(won)return finish(now)
    hardest=Math.max(hardest,impact)
  }
  if(hardest>.65 && now-lastHit>95){
    lastHit=now
    sound.hit(hardest)
  }
  if(painter.moved||ox!==ball.x||oy!==ball.y)painter.ball(ball)
  request=requestAnimationFrame(update)
}
function finish(now){
  stop()
  show('sinking','过关！')
  const i=game.level,first=!best[i],record=first||elapsed<best[i]
  if(record){best[i]=elapsed;set(bestKey(i),elapsed)}
  const all=best.every(Boolean),complete=all&&first
  let next=(i+1)%sizes.length
  if(!all)while(best[next])next=(next+1)%sizes.length
  const x=ball.x,y=ball.y
  sound.play('hole')
  function sink(t){
    const ratio=reduceMotion?1:Math.min(1,(t-now)/390)
    ball.x=x+(game.end[0]-x)*Math.min(1,ratio*2)
    ball.y=y+(game.end[1]-y)*Math.min(1,ratio*2)
    painter.ball(ball,ratio*ratio)
    if(ratio<1){request=requestAnimationFrame(sink);return}
    mode='won'
    message({title:complete?'全部 '+sizes.length+' 关通过！':'第 '+(i+1)+' 关通过！',icon:'cup',
      score:precise(elapsed),info:record?'本关新纪录':'最佳用时 '+precise(best[i]),
      action:complete||(all&&next===0)?'从第一关开始':next===i+1?'下一关':'挑战第 '+(next+1)+' 关',
      run:()=>selectLevel(complete?0:next),second:'再玩一次',other:()=>selectLevel(i)})
  }
  request=requestAnimationFrame(sink)
}
function interrupt(){
  sound.stop()
  if(['calibrating','running','paused'].includes(mode)){
    dismiss()
    idle()
  }
}
function rotate(){
  device.forget()
  if(mode==='idle')idle()
  else interrupt()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)interrupt()})
window.addEventListener('pagehide',interrupt)
window.addEventListener('orientationchange',rotate)
window.screen.orientation?.addEventListener?.('change',rotate)
selectLevel(0)
