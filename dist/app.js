import {stars} from './space.js'
import {maze,sizes,levels,rulers,rulerLevel,newBall,step} from './world.js'
import {Motion} from './motion.js'
import {Swipe} from './swipe.js'
import {Sound} from './sound.js'
import {Painter} from './board.js'

const $ = id => document.getElementById(id)
const scene=$('scene'), menu=$('menu'), modal=$('modal'), calibration=$('calibration')
// Keep the other courses dormant, including their previews and saved times.
if(!scene.hasAttribute('data-ruler-only')){
  const ui=$('course-ui').content
  menu.querySelector('.status').before(ui.querySelector('.selectors'))
  document.body.append(ui)
  stars($('dust'))
}
const picker=$('picker')
const device=new Motion(), swipe=new Swipe()
const get = key => {try{return localStorage.getItem('tilt.v1.'+key)}catch{return null}}
const set = (key,v) => {try{localStorage.setItem('tilt.v1.'+key,v)}catch{}}
function bestKey(i){
  const stage=sizes[i].stage
  if(stage)return stage===1?'best.ruler':'best.ruler.'+stage
  return i===0?'best.0':'best.course2.'+i
}
const best = sizes.map((spec,i)=>picker||spec.stage ? Number(get(bestKey(i)))||0 : 0)
const names = sizes.map(s=>s.name || {square:'方形',octagon:'八边形',hex:'六边形'}[s.kind])
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
const sound=new Sound(get('sound')!=='off')
let control='tilt'
let mode='loading', game, ball, elapsed=0, prev=0, request, lastHit, clockSecond=-1
let cancelDialog, menuControl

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

let veneer
if(picker){
  veneer=new Image()
  veneer.src='walnut.webp'
  await veneer.decode().catch(()=>{})
}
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
  for(const dialog of [menu,picker,modal,calibration])if(dialog?.open)dialog.close()
}
function invoke(fn){
  return ()=>{dismiss();fn()}
}
for(const dialog of [menu,picker,modal].filter(Boolean)){
  dialog.oncancel=e=>{e.preventDefault();cancelDialog?.()}
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const b=dialog.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)cancelDialog?.()
  }
}
$('close-menu').onclick=$('close').onclick=()=>cancelDialog?.()
if(picker)$('close-picker').onclick=$('close').onclick
function message({title,info,icon='device',action,run,second,other,cancel,score,showStars}){
  $('heading').textContent=title
  const body=$('info')
  body.textContent=info||''
  if(score){
    const result=document.createElement('strong')
    result.textContent=score
    body.prepend(result)
  }
  if(showStars){
    const result=document.createElement('div')
    result.className='star-result'
    result.setAttribute('role','img')
    result.setAttribute('aria-label',starCount())
    for(let i=0;i<game.stars.length;i++){
      const star=$('collected').querySelector('svg').cloneNode(true)
      if(i<ball.collected.size)star.classList.add('earned')
      result.append(star)
    }
    body.append(result)
  }
  if(!info)body.append($('guide').content.cloneNode(true))
  modal.classList.toggle('guide',!info)
  modal.querySelector('.badge use').setAttribute('href','#'+icon)
  $('ok').textContent=action
  $('ok').onclick=invoke(run)
  $('alternatives').hidden=!second
  $('extra').textContent=second||''
  $('extra').onclick=other?invoke(other):null
  $('close').hidden=!cancel
  cancelDialog=cancel?invoke(cancel):null
  modal.showModal()
  modal.scrollTop=0
}

function catalog(back){
  const groups=new Map()
  levels.forEach((spec,i)=>{
    const title=spec.collection||'木盒迷宫'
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
  $('collections').replaceChildren(...[...groups.values()].reverse())
  $('ruler-card').onclick=invoke(()=>askSwitch(rulerLevel,back))
  $('ruler-card').setAttribute('aria-current',game.stage?'step':'false')
  $('ruler-best').textContent=best[rulerLevel]?'最佳 '+precise(best[rulerLevel]):'透明迷宫直尺'
  $('completion').textContent='已通过 '+levels.filter((_,i)=>best[i]).length+' / '+levels.length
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
  if(mode==='won')return start()
  const stage=sizes[i].stage
  const title=stage&&!game.stage?'切换到迷宫直尺？':'切换到第 '+(stage||i+1)+' 关？'
  message({title,info:'本次进度会重置，最佳成绩会保留。',icon:stage?'ruler':'refresh',
    action:'切换关卡',run:start,second:'留在本关',other:back,cancel:back})
}

const courseTitle=()=>(game.stage?'迷宫直尺 · ':'')+'第 '+(game.stage||game.level+1)+' 关'
const starCount=()=>'已收集 '+ball.collected.size+' / '+game.stars.length+' 颗星'
function boardLabel(){
  const title=game.stage?courseTitle():names[game.level]
  $('board').setAttribute('aria-label',title+'，让钢珠滚进旗洞'+(game.stars.length?'，'+starCount():''))
}
for(const [j,spec] of rulers.entries()){
  const button=document.createElement('button')
  button.textContent='第 '+spec.stage+' 关'
  const grid=document.createElement('small')
  grid.textContent=spec.size+' × '+spec.height
  button.append(grid)
  button.onclick=invoke(()=>askSwitch(rulerLevel+j,openMenu))
  $('stages').append(button)
}
function openMenu(){
  if(!['running','paused'].includes(mode)||document.querySelector('dialog[open]'))return
  pause()
  const record=best[game.level]
  $('personal-best').querySelector('span').textContent=record?precise(record):'—'
  $('collected').hidden=!game.stars.length
  $('collected').querySelector('span').textContent=ball.collected.size+' / '+game.stars.length
  selectControl(control)
  cancelDialog=invoke(resume)
  menu.showModal()
  menu.scrollTop=0
}

// Preview the choice without starting sensors or changing a paused game.
function selectControl(next){
  menuControl=next
  const tilt=next==='tilt'
  $('tilt').setAttribute('aria-pressed',tilt)
  $('swipe').setAttribute('aria-pressed',!tilt)
  $('recenter').hidden=!(tilt&&device.ready)
  $('tip').textContent=!tilt?'按住屏幕滑动，松手回正':device.ready?'倾斜手机，让球入洞':'屏幕略朝上，握稳手机后校准'
  $('start').textContent=tilt&&!device.ready?'校准并继续':'继续游戏'
}
function stop(){
  cancelAnimationFrame(request)
  swipe.release()
  device.off()
  sound.stop()
  ball.vx=ball.vy=0
}
function rest(nextMode){
  stop()
  painter.tilt(0,0,true)
  mode=nextMode
}
function selectLevel(i,initial=false){
  if(ball)stop()
  game=maze(i)
  const ruler=!!game.stage
  $('stages').hidden=!ruler
  for(const [j,button] of Array.from($('stages').children).entries()){
    button.setAttribute('aria-current',j+1===game.stage?'step':'false')
    button.disabled=j+1===game.stage
  }
  if(picker){
    $('classic').disabled=$('levels').disabled=false
    $('classic').hidden=$('number').hidden=ruler
    $('number').textContent=ruler?'':game.level+1
    $('levels').querySelector('svg').toggleAttribute('hidden',!ruler)
    $('level-label').textContent=ruler?'迷宫直尺':'选择关卡'
    $('levels').setAttribute('aria-label','选择关卡，当前'+courseTitle())
  }
  scene.classList.toggle('classic',ruler)
  document.querySelector('meta[name=theme-color]').content=ruler?'#e5f1f6':'#090c13'
  ball=newBall(game)
  lastHit=-Infinity
  elapsed=0
  time()
  painter.board(game)
  painter.ball(ball)
  boardLabel()
  if(document.hidden)rest('suspended')
  else if(initial)calibrate(true)
  else resume()
}
function resume(){
  if(document.hidden)return rest('suspended')
  if(control==='tilt'){
    if(!device.ready)return calibrate()
    device.resume()
  }
  mode='running'
  prev=performance.now()
  request=requestAnimationFrame(update)
}
function pause(){
  if(mode!=='running')return
  mode='paused'
  stop()
}
function play(next){
  dismiss()
  stop()
  control=next
  painter.tilt(0,0,true)
  resume()
}
const useSwipe=()=>play('swipe')
$('tilt').onclick=()=>selectControl('tilt')
$('swipe').onclick=()=>selectControl('swipe')
$('start').onclick=()=>play(menuControl)
$('authorize').onclick=invoke(calibrate)
$('skip').onclick=useSwipe
calibration.oncancel=e=>{e.preventDefault();useSwipe()}

function sensorError(reason){
  dismiss()
  rest('error')
  const [title,info]={
    denied:['请允许运动访问','请在浏览器的网站设置中允许运动与方向访问，或直接改用滑动。'],
    missing:['未收到重力数据','请在带有重力传感器的手机上打开，或直接改用滑动。'],
    angle:['请稍微放平手机','让屏幕朝上，选择舒适的握持角度，避免竖直握持。'],
    unstable:['手机晃动过大','用双手握稳手机，保持片刻静止，再校准一次。']
  }[reason]
  message({title,info,action:'改用滑动',run:useSwipe,second:'重新校准',other:calibrate,cancel:useSwipe})
}
function calibrate(automatic=false){
  rest('calibrating')
  control='tilt'
  $('calibration-title').textContent='重力校准中…'
  $('authorize').hidden=true
  $('progress').hidden=false
  $('progress').value=0
  $('calibration-tip').textContent='屏幕略朝上，请握稳手机'
  calibration.showModal()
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
  },reason=>{
    if(automatic&&reason==='gesture'){
      $('calibration-title').textContent='开启重力操控'
      $('calibration-tip').textContent='请轻点下方按钮授权，随后握稳手机'
      $('authorize').hidden=false
      $('progress').hidden=true
      return
    }
    // Desktops without a sensor can go straight to the ruler. A deliberate
    // retry from the menu still gives the full diagnostic.
    if(automatic&&reason==='missing')return useSwipe()
    sensorError(reason==='gesture'?'denied':reason)
  })
}
$('recenter').onclick=invoke(calibrate)
if(picker){
  $('levels').onclick=invoke(()=>catalog(openMenu))
  $('classic').onclick=invoke(()=>askSwitch(rulerLevel,openMenu))
}
$('reset').onclick=invoke(()=>{
  message({title:'重新开始？',info:'钢珠将回到起点，计时归零。',icon:'refresh',action:'重新开始',run:()=>{
    elapsed=0;time();ball=newBall(game);boardLabel();painter.ball(ball);play(menuControl)
  },second:'返回菜单',other:openMenu,cancel:openMenu})
})
$('help').onclick=invoke(()=>{
  message({title:'怎么玩',action:'返回菜单',run:openMenu,cancel:openMenu})
})

$('open-menu').onclick=openMenu
scene.onpointerdown=e=>{
  if(e.button!==0||swipe.origin||e.target.closest('button'))return
  if(mode!=='running'||control!=='swipe')return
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
    const {impact,won,pickup}=step(game,ball,x,y,dt/n)
    if(pickup){
      sound.play('ready',.8,1.12+.1*ball.collected.size)
      boardLabel()
    }
    if(won)return finish(now)
    hardest=Math.max(hardest,impact)
  }
  if(hardest>.65 && now-lastHit>95){
    lastHit=now
    sound.hit(hardest)
  }
  if(painter.moved||ox!==ball.x||oy!==ball.y||ball.time>=painter.nextFrame)painter.ball(ball)
  request=requestAnimationFrame(update)
}
function finish(now){
  stop()
  mode='sinking'
  const i=game.level,first=!best[i],record=first||elapsed<best[i]
  if(record){best[i]=elapsed;set(bestKey(i),elapsed)}
  const x=ball.x,y=ball.y
  sound.play('hole')
  function sink(t){
    const ratio=reduceMotion?1:Math.min(1,(t-now)/390)
    ball.x=x+(game.end[0]-x)*Math.min(1,ratio*2)
    ball.y=y+(game.end[1]-y)*Math.min(1,ratio*2)
    painter.ball(ball,ratio*ratio)
    if(ratio<1){request=requestAnimationFrame(sink);return}
    mode='won'
    const score={icon:'cup',score:precise(elapsed),info:record?'新纪录':'最佳用时 '+precise(best[i])}
    if(game.stage){
      const last=game.stage===rulers.length
      const complete=last&&rulers.every((_,j)=>best[rulerLevel+j])
      const title=complete?'全部 '+rulers.length+' 关通过！':'第 '+game.stage+' 关通过！'
      const replay=()=>selectLevel(i),advance=()=>selectLevel(last?rulerLevel:i+1)
      const retry=last&&ball.collected.size<game.stars.length
      const action=last?'从第一关开始':'下一关'
      return message({...score,title,showStars:game.stars.length,
        action:retry?'再玩一次':action,run:retry?replay:advance,
        second:retry?action:'再玩一次',other:retry?advance:replay})
    }
    const all=levels.every((_,j)=>best[j]),complete=all&&first
    let next=(i+1)%levels.length
    if(!all)while(best[next])next=(next+1)%levels.length
    message({...score,title:complete?'全部 '+levels.length+' 关通过！':courseTitle()+'通过！',
      action:complete||(all&&next===0)?'从第一关开始':next===i+1?'下一关':'挑战第 '+(next+1)+' 关',
      run:()=>selectLevel(complete?0:next),second:'再玩一次',other:()=>selectLevel(i)})
  }
  request=requestAnimationFrame(sink)
}
function interrupt(){
  if(mode==='calibrating'||mode==='running'){
    dismiss()
    rest('suspended')
  }else sound.stop()
}
function restore(){
  if(document.hidden||mode!=='suspended')return
  if(control==='tilt'&&!device.ready)calibrate(true)
  else resume()
}
function rotate(){
  // Let an outstanding permission request finish. Unstable samples are
  // already discarded until the phone is steady in its new orientation.
  if(mode==='calibrating')return
  device.forget()
  if(menu.open)selectControl(menuControl)
  if(mode==='running'&&control==='tilt')calibrate()
}
document.addEventListener('visibilitychange',()=>document.hidden?interrupt():restore())
window.addEventListener('pagehide',interrupt)
window.addEventListener('pageshow',restore)
window.addEventListener('orientationchange',rotate)
window.screen.orientation?.addEventListener?.('change',rotate)
selectLevel(rulerLevel,true)
$('startup')?.dispatchEvent(new Event('ready'))
