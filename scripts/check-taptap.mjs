// Exercise the built files in an opaque-origin iframe with the real protocol.
// Only this intercepted copy exposes read-only observations for the drag solver.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
const root=process.env.TAPTAP_OUT||'artifacts/taptap', shots='artifacts/taptap-test'
await mkdir(shots,{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
const errors=[]
const html=(await readFile(root+'/index.html','utf8')).replace('<script type="module">',`<script type="module">
  window.observe=()=>({game,ball,mode,control:control2,elapsed,active,human,sound,swipe,painter})`)
const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
page.setDefaultTimeout(10000)
page.on('pageerror',e=>errors.push(e.message))
page.on('response',r=>{if(r.status()>=400)errors.push([r.status(),r.url()])})
await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.hostname==='host.test')return route.fulfill({contentType:'text/html',body:`<!DOCTYPE html><meta name="viewport" content="width=device-width"><style>*{margin:0}iframe{position:absolute;inset:0;width:100%;height:100%;border:0}</style>
  <script>window.log=[];window.addEventListener('message',e=>{if(e.data?.__g)log.push(e.data)})</script>
  <iframe name='{"feedStore":{"tilt-maze.v1.best.1":"98.5"}}' sandbox="allow-scripts" src="https://maze.test/index.html?lang=en"></iframe>`})
  if(url.hostname!=='maze.test'){errors.push(url.href);return route.abort()}
  const headers={'Access-Control-Allow-Origin':'*'}
  if(url.pathname==='/index.html')return route.fulfill({contentType:'text/html',body:html,headers})
  return route.fulfill({path:root+url.pathname,headers})
})
let fr
const send=async(type,fields={})=>page.evaluate(m=>document.querySelector('iframe').contentWindow.postMessage(m,'*'),{__h:1,type,...fields})
const log=type=>page.evaluate(type=>window.log.filter(m=>m.type===type),type)
const click=selector=>fr.locator(selector).click()
const snap=name=>page.screenshot({path:shots+'/'+name+'.png'})
const wait=fn=>fr.waitForFunction(fn)
async function solve(stage){
  await page.mouse.move(150,285);await page.mouse.down()
  await fr.evaluate(()=>{
    const {game,swipe,painter}=observe()
    if(!swipe.origin)throw Error('No captured drag')
    const {x,y,id}=swipe.origin
    const route=[0]
    for(const target of [...game.stars,game.end]){
      const q=[[route.at(-1)]],seen=new Set(q[0])
      for(const p of q){
        if(game.centers[p.at(-1)]===target){route.push(...p.slice(1));break}
        for(const n of game.links[p.at(-1)])if(!seen.has(n)){seen.add(n);q.push([...p,n])}
      }
    }
    route.shift()
    function steer(){
      const {mode,ball}=observe()
      if(mode!=='playing')return
      const [u,v]=game.centers[route[0]]
      const dx=u-ball.x,dy=v-ball.y
      if(Math.hypot(dx,dy)<.12&&route.length>1)route.shift()
      const ax=2.6*dx-.42*ball.vx,ay=2.6*dy-.42*ball.vy
      const k=Math.max(48,Math.min(84,painter.width*.18))/Math.max(1,Math.hypot(ax,ay))
      document.getElementById('scene').dispatchEvent(new PointerEvent('pointermove',{pointerId:id,clientX:x+k*ax,clientY:y+k*ay,bubbles:true}))
      requestAnimationFrame(steer)
    }
    steer()
  })
  await fr.locator('#modal[open] #info strong').waitFor({timeout:160000})
  await page.mouse.up()
  await snap('won-'+stage)
  console.log('Stage',stage,await fr.innerText('#heading'),await fr.innerText('#info'))
  assert.equal((await log('round')).length,stage)
  assert((await log('store')).at(-1).data['tilt-maze.v1.best.'+stage]>0)
}
try{
  await page.goto('https://host.test/')
  fr=page.frames().find(f=>f.url().startsWith('https://maze.test/'))
  await page.waitForFunction(()=>log.some(m=>m.type==='ready'))
  assert.equal(await fr.title(),'tilt maze')
  const safe={top:99,right:60,bottom:110}
  await send('init',{safe,mode:'ai',muted:true})
  await send('run',{on:true,visit:'pass-1'})
  await wait(()=>observe().elapsed>.3)
  assert.match(await fr.innerText('#cue-text'),/Tilt/)
  assert(await fr.isVisible('#demo-motion'))
  assert.equal(await fr.locator('#scene progress').count(),0)
  assert.equal((await log('motion')).length,0)
  assert(await fr.locator('#demo-phone').evaluate(el=>el.style.transform.includes('rotateX')))
  await snap('demo')
  await send('run',{on:false})
  await wait(()=>!observe().active)
  const time=await fr.evaluate(()=>observe().elapsed)
  await page.waitForTimeout(300)
  assert.equal(await fr.evaluate(()=>observe().elapsed),time)
  assert.equal((await log('store')).length,0)
  await send('run',{on:true,visit:'pass-1'})
  await send('mode',{mode:'human'})
  await send('safe',{safe:{...safe,right:0}})
  await wait(()=>observe().human)
  assert(await fr.isHidden('#demo-motion'))
  await send('locale',{lang:'zh-CN'})
  await page.evaluate(()=>{window.sensor=setInterval(()=>document.querySelector('iframe').contentWindow.postMessage({__h:1,type:'motion',sample:{gx:window.x||0,gy:0,gz:-1}},'*'),16)})
  await wait(()=>document.querySelector('#leveling:not([hidden]) #leveling-bar')?.value>=28)
  assert.equal(await fr.innerText('#leveling-title'),'重力校准中…')
  await snap('calibrating')
  await wait(()=>observe().control==='tilt')
  assert.equal(await fr.innerText('#leveling-title'),'重力校准完成')
  assert.equal(await fr.locator('#leveling-bar').evaluate(bar=>bar.value),100)
  await snap('calibrated')
  await page.evaluate(()=>window.x=.3)
  await wait(()=>observe().ball.x>-2)
  assert(await fr.isHidden('#leveling'))
  await wait(()=>observe().painter.view.yaw>.29)
  await snap('tilt-right')
  await page.evaluate(()=>window.x=-.3)
  await wait(()=>observe().painter.view.yaw<-.29)
  await snap('tilt-left')
  await send('locale',{lang:'en'})
  await click('#open-menu')
  await page.evaluate(()=>clearInterval(window.sensor))
  assert.equal(await fr.innerText('#personal-best span'),'01:38.5')
  await click('#recenter')
  await send('motion.status',{ok:false,permission:'denied'})
  await fr.waitForSelector('#modal[open]')
  assert.match(await fr.innerText('#heading'),/denied/)
  await click('#ok')
  await click('#open-menu')
  await click('#sound');await click('#sound')
  await click('#help');assert.match(await fr.innerText('#info'),/coast/)
  await click('#ok')
  await click('#stages button:nth-child(3)');await click('#ok')
  await click('#open-menu')
  await send('safe',{safe:{top:72,bottom:76,right:0}})
  await page.setViewportSize({width:320,height:568})
  await page.waitForTimeout(350)
  await snap('en-small')
  assert(await fr.evaluate(()=>document.getElementById('menu').scrollWidth<=document.getElementById('menu').clientWidth))
  await send('locale',{lang:'zh-CN'})
  await wait(()=>document.documentElement.lang==='zh-CN')
  await snap('zh-small')
  await click('#reset');await click('#extra')
  await click('#start')
  await send('mode',{mode:'ai'})
  await wait(()=>!observe().human)
  await page.setViewportSize({width:390,height:844})
  await send('mode',{mode:'human'})
  await send('mute',{muted:false})
  await wait(()=>observe().human)
  await snap('start')
  await send('motion',{sample:{gx:0,gy:-1,gz:0}})
  await fr.waitForSelector('#leveling:not([hidden])')
  assert.match(await fr.innerText('#leveling-tip'),/放平/)
  await page.mouse.move(170,470)
  await page.mouse.down()
  await wait(()=>!document.querySelector('#leveling'))
  await page.mouse.move(170,530)
  await wait(()=>observe().painter.view.pitch<-.19)
  await snap('tilt-down')
  await page.mouse.move(170,410)
  await wait(()=>observe().painter.view.pitch>.40)
  await snap('tilt-up')
  await page.mouse.up()
  await wait(()=>!observe().painter.ty)
  assert.equal(await fr.evaluate(()=>observe().control),'swipe')
  console.log('Demo, pause/resume, tilt, denied permission, save, menu, languages and handback passed')
  if(!process.argv.includes('--quick')){
    for(const i of [1,2,3]){
      if(i===2)await send('locale',{lang:'en'})
      await solve(i)
      if(i===3)assert.equal(await fr.locator('.star-result .earned').count(),5)
      await click('#ok')
    }
    assert.equal(await fr.evaluate(()=>observe().game.stage),1)
    assert.equal((await log('level')).filter(m=>m.action==='win').length,3)
    assert.match((await log('state')).at(-1).audio,/running|suspended/)
  }
  assert.deepEqual(errors,[])
}finally{await browser.close()}
