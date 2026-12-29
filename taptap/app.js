import {maze,newBall,rulers,rulerLevel,step} from '../dist/world.js'
import {Painter,texture} from './painter.js'
import {Motion} from '../dist/motion.js'
import {Swipe} from '../dist/swipe.js'
import {Sound} from '../dist/sound.js'
import {embedded,driver,send,listen,load,save} from './host.js'
import {firstRun} from './demo.js'
import zh from './locales/zh-CN.json'
import en from './locales/en.json'

const $=id=>document.getElementById(id)
const scene=$('scene'), menu=$('menu'), modal=$('modal'), calibration=$('calibration')
// Calibration belongs only to a player with a sensor. Mount the notice
// while measuring, so the demo never contains a pending progress bar.
const leveling=$('tilt-notice').content.firstElementChild
const bar=leveling.querySelector('progress')
const demoPhone=$('demo-phone'),direction=$('direction')
const dialogs=[menu,modal,calibration]
const painter=new Painter($('tray'),$('marble'))
const motion=new Motion(driver), swipe=new Swipe(), keys=new Set()
const reduce=matchMedia('(prefers-reduced-motion: reduce)')
const sound=new Sound(false)
const best=rulers.map(({stage})=>Math.max(0,Number(load('best.'+stage))||0))
const demo=firstRun(maze(rulerLevel))
let dict,dialogText,back,game,ball,request,last,lastHit,menuControl,auto=false
let human=!embedded,running=!embedded,active=false,muted=embedded,sfx=load('sound')!=='off',visit
let mode='playing',control='swipe',elapsed=0,acted=false,frame=0,credit=0,loops=0,sinking=0
let beatTimer,noticeTimer,attempt=0,attemptOpen=false,issue='',lastCue='',fallback=false
const fmt=s=>[Math.floor(s/60),Math.floor(s%60)].map(v=>String(v).padStart(2,'0')).join(':')
const precise=s=>fmt(s)+'.'+Math.floor(s*10)%10
const t=(key,n)=>dict[key].replace('{n}',n)
const label=(node,str)=>node.setAttribute('aria-label',str)
function caption(node,str){
  const text=[...node.childNodes].find(n=>n.nodeType===3&&n.textContent.trim())
  if(text)text.textContent=str
  else node.append(str)
}
function language(lang){
  dict=/^zh/i.test(lang)?zh:en
  document.documentElement.lang=dict===zh?'zh-CN':'en'
  document.title=dict._meta.title
  document.querySelector('meta[name=description]').content=dict._meta.desc
  $('menu-title').querySelector('span').textContent=dict._meta.title
  const open=$('open-menu')
  label(open,open.title=t('menu'))
  for(const [id,key] of [['close-menu','back'],['close','close'],['stages','levels'],['progress','progress']])label($(id),t(key))
  label(menu.querySelector('.modes'),t('controls'))
  for(const id of ['help','tilt','swipe','reset','skip'])caption($(id),t(id))
  $('recenter').textContent=t('center')
  $('calibration-title').textContent=t('calibrating')
  $('calibration-tip').textContent=t(issue||'hold')
  label(bar,t('progress'))
  levelingText()
  menu.querySelector('.clock span').textContent=t('paused')
  for(const [sel,key] of [['#collected','stars'],['#personal-best','best']])caption(menu.querySelector(sel+' > div'),t(key))
  for(const [i,node] of Array.from($('stages').children).entries())caption(node,t('stage',i+1))
  soundLabel()
  if(game)boardLabel()
  if(menu.open)selectControl(menuControl)
  dialogText?.()
  cue()
}
function boardLabel(){
  label($('board'),t('stage',game.stage)+' · '+dict._meta.hint+(game.stars.length?' · '+t('scoreStars',ball.collected.size):''))
}
function cue(){
  let text=t('startTilt')
  if(human){
    if(acted||mode!=='playing'||leveling.classList.contains('done'))text=''
    else if(auto&&leveling.isConnected)text=t('dragInstead')
    else if(control==='swipe')text=t(fallback?'noTilt':'startDrag')
  }
  if(lastCue!==text)$('cue-text').textContent=lastCue=text
}
function showTilt(x,y){
  // The demo replays gravity readings. Draw the lean and its downhill
  // direction, without requesting access to the viewer's own sensors.
  const power=Math.hypot(x,y)
  const gain=reduce.matches?.25:1
  demoPhone.style.transform='perspective(54px) rotateZ('+x*gain*32+'deg) rotateX('+(-18-y*gain*58)+'deg) rotateY('+x*gain*36+'deg)'
  direction.style.opacity=Math.min(1,power*5)
  if(power>.02)direction.style.transform='rotate('+Math.atan2(y,x)+'rad)'
}
function levelingText(){
  const done=leveling.classList.contains('done')
  leveling.querySelector('strong').textContent=t(done?'calibrated':'calibrating')
  leveling.querySelector('#leveling-tip').textContent=t(done?'tipTilt':issue||'hold')
}
function clearNotice(){
  clearTimeout(noticeTimer)
  leveling.remove()
  leveling.classList.remove('done')
}
function calibrated(){
  leveling.classList.add('done')
  bar.value=100
  levelingText()
  if(!leveling.isConnected)scene.querySelector('main').append(leveling)
  noticeTimer=setTimeout(()=>{clearNotice();cue()},950)
}
function beat(type='state'){
  send(type,{round:human?game.stage:loops+1,label:(human?t('stage',game.stage):t('demo'))+' · '+fmt(elapsed),
    score:0,best:0,personalScore:0,over:mode==='won',inPlay:human&&active&&mode==='playing',audio:sound.context?.state||'none'})
}
function track(action){
  if(!human||!visit)return
  if(action==='start'){if(attemptOpen)return;attempt++;attemptOpen=true}
  if(!attemptOpen)return
  send('level',{visit,attempt,action,level:game.stage,mode:1,replay:!!best[game.stage-1]})
  if(['exit','win','restart'].includes(action))attemptOpen=false
}
function soundLabel(){
  const btn=$('sound')
  label(btn,btn.title=t(sfx?'soundOff':'soundOn'))
  btn.querySelector('use').setAttribute('href',sfx?'#volume':'#muted')
}
function audio(){
  sound.enabled=active&&!muted&&(!human||sfx)
  if(sound.enabled)sound.unlock()
  else {sound.stop();sound.context?.suspend().catch(()=>{})}
}
$('sound').onclick=()=>{
  sfx=!sfx;save('sound',sfx?'on':'off');soundLabel();audio()
  if(sfx)sound.play('select')
}
function release(){
  swipe.release();keys.clear()
}
function halt(){
  cancelAnimationFrame(request)
  clearNotice()
  motion.off();release();sound.stop()
}
function dismiss(){
  for(const d of dialogs)if(d.open)d.close()
  dialogText=back=null
}
const invoke=fn=>()=>{dismiss();fn()}
for(const d of dialogs){
  d.oncancel=e=>{e.preventDefault();back?.()}
  d.onclick=e=>{
    if(e.target!==d)return
    const b=d.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)back?.()
  }
}
$('close-menu').onclick=$('close').onclick=()=>back?.()
function message({title,info,icon='device',action,run,second,other,cancel,score,stars=false}){
  mode=score?'won':'dialog'
  cue()
  back=cancel?invoke(cancel):null
  $('close').hidden=!cancel
  $('ok').onclick=invoke(run)
  $('alternatives').hidden=!second
  $('extra').onclick=other?invoke(other):null
  modal.querySelector('.badge use').setAttribute('href','#'+icon)
  modal.classList.toggle('guide',title==='help')
  dialogText=()=>{
    $('heading').textContent=t(title,title==='switch'?info:game.stage)
    $('ok').textContent=t(action)
    $('extra').textContent=second?t(second):''
    const body=$('info')
    body.replaceChildren()
    if(title==='help'){
      for(const [key,value] of dict.guide){
        const p=document.createElement('p'),b=document.createElement('b')
        b.textContent=key;p.append(b,'　'+value);body.append(p)
      }
    }else if(score){
      const result=document.createElement('strong')
      result.textContent=precise(elapsed)
      body.append(result,score==='record'?t('record'):t('best')+' '+precise(best[game.stage-1]))
      if(stars){
        const group=document.createElement('div')
        group.className='star-result'
        group.setAttribute('role','img')
        label(group,t('scoreStars',ball.collected.size))
        for(let i=0;i<game.stars.length;i++){
          const star=$('collected').querySelector('svg').cloneNode(true)
          if(i<ball.collected.size)star.classList.add('earned')
          group.append(star)
        }
        body.append(group)
      }
    }else body.textContent=t(title==='switch'?'resetInfo':info)
  }
  dialogText();modal.showModal();modal.scrollTop=0
}
function selectControl(next){
  menuControl=next
  const tilt=next==='tilt'
  $('tilt').setAttribute('aria-pressed',tilt)
  $('swipe').setAttribute('aria-pressed',!tilt)
  $('recenter').hidden=!(tilt&&motion.ready)
  $('tip').textContent=t(!tilt?'tipDrag':motion.ready?'tipTilt':'hold')
  $('start').textContent=t(tilt&&!motion.ready?'start':'continue')
}
function openMenu(){
  if(!human||!active||!['playing','dialog','paused'].includes(mode))return
  if(mode==='playing')track('pause')
  halt();auto=false;mode='paused';cue()
  ball.vx=ball.vy=0
  const record=best[game.stage-1]
  $('personal-best').querySelector('span').textContent=record?precise(record):'—'
  $('clock').textContent=fmt(elapsed)
  $('collected').hidden=!game.stars.length
  $('collected').querySelector('span').textContent=ball.collected.size+' / '+game.stars.length
  selectControl(control)
  back=invoke(()=>play(control))
  menu.showModal();menu.scrollTop=0
}
async function change(stage){
  if(!texture(stage).naturalWidth){
    const current=game
    try{await texture(stage).decode()}catch{return message({title:'unavailable',info:'tryAgain',action:'again',run:()=>change(stage)})}
    if(!human||current!==game)return
  }
  track(stage===game.stage?'restart':'exit')
  selectLevel(stage)
  play(control)
  sound.play('select')
}
for(const spec of rulers){
  const button=document.createElement('button')
  const small=document.createElement('small')
  small.textContent=spec.size+' × '+spec.height
  button.append('–',small)
  button.onclick=invoke(()=>message({title:'switch',info:spec.stage,icon:'refresh',action:'switchButton',
    run:()=>change(spec.stage),second:'keep',other:openMenu,cancel:openMenu}))
  $('stages').append(button)
}
$('open-menu').onclick=openMenu
$('reset').onclick=invoke(()=>message({title:'resetTitle',info:'resetInfo',icon:'refresh',action:'resetButton',
  run:()=>{control=menuControl;change(game.stage)},second:'return',other:openMenu,cancel:openMenu}))
$('help').onclick=invoke(()=>message({title:'help',action:'return',run:openMenu,cancel:openMenu}))
$('tilt').onclick=()=>selectControl('tilt')
$('swipe').onclick=()=>selectControl('swipe')
$('start').onclick=invoke(()=>play(menuControl))
$('skip').onclick=invoke(()=>play('swipe'))
$('recenter').onclick=invoke(()=>calibrate(false))

function sensorError(reason){
  halt();auto=false;dismiss()
  const title=['angle','unstable','denied','disabled'].includes(reason)?reason:'missing'
  const useSwipe=()=>play('swipe')
  message({title,info:['angle','unstable'].includes(reason)?'hold':'hintMissing',action:'useSwipe',run:useSwipe,
    second:'center',other:()=>calibrate(false),cancel:useSwipe})
}
function calibrate(background){
  auto=background
  issue='';fallback=false
  clearNotice()
  if(!auto){
    halt();mode='calibrating';control='tilt'
    painter.tilt(0,0,true)
    $('progress').value=0
    $('calibration-tip').textContent=t('hold')
    back=invoke(()=>play('swipe'))
    calibration.showModal();cue()
  }
  if(!active)return
  motion.calibrate((ratio,why)=>{
    const changed=issue!==(why||'still')
    issue=why||'still'
    if(auto){
      // Wait for an actual sensor reading. Desktop players and devices
      // without permission can drag immediately without a spurious prompt.
      if(!leveling.isConnected||changed)levelingText()
      if(!leveling.isConnected)scene.querySelector('main').append(leveling)
      bar.value=Math.round(ratio*100)
      cue()
    }else{
      $('progress').value=Math.round(ratio*100)
      if(changed)$('calibration-tip').textContent=t(issue)
    }
  },()=>{
    const background=auto
    auto=false;control='tilt'
    send('motion',{action:'recenter'})
    if(!background){dismiss();mode='playing';animate()}
    calibrated();sound.play('ready');cue()
  },reason=>{
    if(auto){
      fallback=reason!=='missing'||leveling.isConnected
      auto=false;clearNotice();cue()
    }
    else sensorError(reason)
  })
}
function play(next){
  halt();auto=false;fallback=false;control=next
  painter.tilt(0,0,true)
  if(control==='tilt'&&!motion.ready)return calibrate(false)
  if(mode!=='playing')track('resume')
  mode='playing';cue()
  if(active&&control==='tilt')motion.resume()
  animate()
}
function selectLevel(stage){
  halt();dismiss()
  auto=false;mode='playing';acted=false;fallback=false
  elapsed=frame=credit=sinking=0;lastHit=-Infinity
  if(game?.stage!==stage){
    game=maze(rulerLevel+stage-1)
    painter.board(game)
  }
  ball=newBall(game);painter.tilt(0,0,true);painter.ball(ball)
  boardLabel()
  for(const [i,button] of Array.from($('stages').children).entries()){
    button.disabled=i+1===stage
    button.setAttribute('aria-current',button.disabled?'step':'false')
  }
  $('open-menu').hidden=!human
  $('demo-motion').hidden=human
  if(!human)showTilt(0,0)
  cue()
}
function finish(){
  mode='won'
  const record=ball.record
  const last=game.stage===rulers.length
  const retry=last&&ball.collected.size<game.stars.length
  const replay=()=>change(game.stage),advance=()=>change(last?1:game.stage+1)
  const action=last?'first':'next'
  message({title:last&&best.every(Boolean)?'complete':'won',icon:'cup',score:record?'record':'best',stars:!!game.stars.length,
    action:retry?'again':action,run:retry?replay:advance,second:retry?action:'again',other:retry?advance:replay})
  beat()
}
function beginSink(){
  mode='sinking';sinking=0;motion.off();auto=false;release()
  ball.startX=ball.x;ball.startY=ball.y
  sound.play('hole')
  if(human){
    track('win')
    send('round',{visit,result:'win',score:0})
    finishTime()
  }
}
function finishTime(){
  const i=game.stage-1
  ball.record=!best[i]||elapsed<best[i]
  if(ball.record){best[i]=elapsed;save('best.'+game.stage,elapsed)}
}
function roll(x,y,dt,n,now){
  const {x:ox,y:oy}=ball
  let hit=0
  for(let i=0;i<n;i++){
    const {impact,won,pickup}=step(game,ball,x,y,dt/n)
    if(pickup){
      sound.play('ready',.8,1.12+.1*ball.collected.size)
      boardLabel()
    }
    hit=Math.max(hit,impact)
    if(won){beginSink();break}
  }
  if(hit>.65&&now-lastHit>95){lastHit=now;sound.hit(hit)}
  const moved=ox!==ball.x||oy!==ball.y
  if(human&&!acted&&(x||y)&&moved){
    acted=true;clearNotice();cue();track('start')
    send('activity',{visit,changed:true,input_action:swipe.origin?'drag':'move',level:game.stage})
  }
  if(human){
    painter.tilt(x,y,false,dt)
    if(painter.moved||moved||ball.time>=painter.nextFrame)painter.ball(ball)
  }
}
function input(dt){
  if(keys.size){
    const x=Number(keys.has('right'))-Number(keys.has('left')),y=Number(keys.has('down'))-Number(keys.has('up'))
    const length=Math.hypot(x,y)||1
    return [x/length,y/length]
  }
  return control==='swipe'?swipe.input():motion.input(dt)
}
function tick(now){
  if(!active)return
  const passed=Math.max(0,(now-last)/1000)
  const dt=Math.min(passed,.08)
  last=now
  if(mode==='sinking'){
    sinking+=dt
    const ratio=reduce.matches?1:Math.min(1,sinking/.39)
    ball.x=ball.startX+(game.end[0]-ball.startX)*Math.min(1,ratio*2)
    ball.y=ball.startY+(game.end[1]-ball.startY)*Math.min(1,ratio*2)
    painter.ball(ball,ratio*ratio)
    if(ratio===1){
      if(human)return finish()
      loops++;selectLevel(1);beat()
    }
  }else if(!human){
    // Keep the same fixed simulation step at 30, 60 and 120 Hz.
    credit+=Math.min(passed,.25)
    let dir
    while(credit>=1/60&&mode==='playing'){
      credit-=1/60
      if(frame>=demo.length){loops++;selectLevel(1);break}
      dir=demo[frame++]
      elapsed+=1/60
      roll(...dir,1/60,3,now)
    }
    if(dir){
      painter.tilt(...dir,false,dt)
      painter.ball(ball)
      showTilt(painter.tx,painter.ty)
    }
  }else if(mode==='playing'){
    if(control==='tilt'){
      if(!motion.ready)return calibrate(false)
      if(now-motion.last>1500)return sensorError('missing')
    }
    elapsed+=passed
    roll(...input(dt),dt,Math.max(1,Math.ceil(dt*155)),now)
  }else return
  request=requestAnimationFrame(tick)
}
function animate(){
  cancelAnimationFrame(request)
  if(!active||!['playing','sinking'].includes(mode))return
  last=performance.now()
  request=requestAnimationFrame(tick)
}
function sync(){
  const on=running&&!document.hidden
  if(active===on)return
  active=on
  if(active){
    if(human){
      if(mode==='calibrating')calibrate(false)
      else if(mode==='playing'){
        if(auto)calibrate(true)
        else if(control==='tilt')motion.resume()
        track('resume')
      }
    }
    animate();beat();beatTimer=setInterval(beat,800)
  }else{
    if(mode==='playing')track('pause')
    clearInterval(beatTimer)
    halt()
  }
  audio()
}
function takeover(player,force=false){
  if(player===human&&!force)return
  if(human)track('exit')
  human=player;control='swipe';motion.forget()
  selectLevel(1)
  auto=human
  if(human){texture(2);texture(3)}
  if(active){
    if(auto)calibrate(true)
    animate();audio();beat()
  }
}
function chooseDrag(){
  if(auto){
    auto=false;motion.off();clearNotice();cue()
  }
}
scene.onpointerdown=e=>{
  if(!human||!active||mode!=='playing'||e.button!==0||swipe.origin||e.target.closest('button'))return
  if(control!=='swipe')return
  chooseDrag()
  scene.setPointerCapture(e.pointerId);swipe.start(e)
}
scene.onpointermove=e=>swipe.move(e,painter.width)
scene.onpointerup=e=>swipe.end(e.pointerId)
scene.onpointercancel=scene.onlostpointercapture=e=>{
  if(swipe.origin?.id===e.pointerId)swipe.release()
}
const keymap={ArrowRight:'right',ArrowLeft:'left',ArrowUp:'up',ArrowDown:'down',KeyA:'left',KeyD:'right',KeyW:'up',KeyS:'down'}
window.addEventListener('keydown',e=>{
  if(embedded&&(['Escape','PageDown','PageUp'].includes(e.key)||!human&&['ArrowDown','ArrowUp'].includes(e.key))){
    e.preventDefault();send('key',{key:e.key});return
  }
  if(!active||!human||mode!=='playing'||!Object.hasOwn(keymap,e.code))return
  e.preventDefault();chooseDrag();keys.add(keymap[e.code])
})
window.addEventListener('keyup',e=>keys.delete(keymap[e.code]))
window.addEventListener('blur',release)
for(const event of ['contextmenu','selectstart','dragstart','gesturestart'])document.addEventListener(event,e=>e.preventDefault(),{passive:false})
for(const event of ['pointerdown','pointerup','keydown','click'])document.addEventListener(event,()=>{
  if(active&&human)sound.unlock()
},{capture:true,passive:true})
window.addEventListener('orientationchange',()=>{
  if(mode==='calibrating')return
  motion.forget()
  if(menu.open)selectControl(menuControl)
  if(active&&human&&control==='tilt'&&mode==='playing')calibrate(false)
})
document.addEventListener('visibilitychange',sync)

const queue=[]
let pending=true
listen(m=>pending?queue.push(m):receive(m))
await texture(1).decode()
language(new URLSearchParams(location.search).get('lang')||navigator.language)
selectLevel(1)
function receive(m){
  if(m.type==='locale'||m.type==='init'&&m.lang)language(m.lang)
  if(m.type==='init'||m.type==='mode')takeover(m.mode==='human')
  if(m.type==='restart'&&!human)takeover(false,true)
  if(m.type==='run'){
    if(m.visit&&visit!==m.visit){visit=m.visit;attemptOpen=false}
    running=!!m.on;sync()
  }
  if('muted' in m)muted=!!m.muted
  if(['init','mute','unlock'].includes(m.type))audio()
}
auto=human
pending=false
for(const m of queue)receive(m)
beat('ready')
sync()
