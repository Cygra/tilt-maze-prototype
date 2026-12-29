// Use the installed Chrome. By default serve the exact dist files at a project
// subpath. Set MAZE_URL to run the same checks against a deployed build.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {serveGame} from './local-game.mjs'

const url=process.env.MAZE_URL || 'https://local.test/tilt-maze-prototype/'
await mkdir('artifacts',{recursive:true})
const errors=[]
const browser=await chromium.launch({channel:'chrome'})
async function open(options={},prepare,withCourses=false,observePainter=false){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',...options})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  if(!process.env.MAZE_URL)await serveGame(page,url,withCourses)
  else if(observePainter){
    // The release has no separate module instance to import. Only the drag
    // solver needs a handle to the class inside its copy of the inline game.
    await page.route(url,async route=>{
      const response=await route.fetch()
      const html=await response.text()
      const body=html.replace('<script type="module">','<script type="module">\nwindow.getPainter=()=>Painter;\n')
      await route.fulfill({response,body})
    })
  }
  await page.addInitScript(()=>{
    // Observe real buffer playback without substituting an audio implementation.
    window.played=[]
    const proto=AudioBufferSourceNode.prototype,start=proto.start
    proto.start=function(...args){
      start.apply(this,args)
      window.played.push({duration:Math.round(this.buffer.duration*1000),rate:this.playbackRate.value})
    }
  })
  if(prepare)await page.addInitScript(prepare)
  await page.goto(url)
  await page.waitForSelector('#board[data-kind=ruler]')
  return page
}
const snap=(page,name)=>page.screenshot({path:'artifacts/'+name+'.png'})
const sound=(page,ms)=>page.waitForFunction(ms=>played.some(c=>c.duration===ms),ms)
const course=n=>'.course[aria-label^="第 '+n+' 关"]'
async function exitCalibration(page){
  if(await page.isVisible('#skip'))await page.click('#skip')
  await page.waitForSelector('dialog[open]',{state:'hidden'})
}
async function menu(page){
  await page.click('#open-menu')
  await page.waitForSelector('#menu[open]')
}
async function choose(page,n){
  await menu(page)
  await page.click('#levels')
  await page.click(course(n))
  await page.click('#ok')
  assert.equal(await page.textContent('#number'),String(n))
  assert.equal(await page.textContent('#clock'),'00:00')
}

async function checkTrim(page,n){
  const trim=page.locator('#trim')
  const winter=n>=6
  assert.equal(await trim.isVisible(),winter)
  if(!winter)return
  const tray=page.locator('#tray')
  const initial=await tray.evaluate(el=>el.style.transform)
  await page.mouse.move(185,385)
  await page.mouse.down()
  await page.mouse.move(230,467)
  await page.waitForFunction(start=>document.getElementById('tray').style.transform!==start,initial)
  assert.equal(await trim.evaluate(el=>el.style.transform),await tray.evaluate(el=>el.style.transform))
  const glError=await page.locator('#solid').evaluate(el=>el.getContext('webgl')?.getError()??0)
  assert.equal(glError,0)
  await page.mouse.up()
  await page.waitForFunction(start=>document.getElementById('trim').style.transform===start,initial)
}

// Feed pointer moves to the game from the observed ball position. The real
// animation loop, input mapping and collisions must carry it into the hole.
async function solve(page,collect=false){
  await page.mouse.move(160,320)
  await page.mouse.down()
  await page.evaluate(async collect=>{
    const Painter=window.getPainter?.()||(await import('./board.js')).Painter
    const draw=Painter.prototype.ball
    const scene=document.getElementById('scene')
    let path
    const move=(x,y)=>scene.dispatchEvent(new PointerEvent('pointermove',{
      pointerId:1,clientX:160+x,clientY:320+y,bubbles:true
    }))
    Painter.prototype.ball=function(v,sink){
      draw.call(this,v,sink)
      if(sink){Painter.prototype.ball=draw;return}
      if(!path){
        const {links,centers,stars,end}=this.g
        path=[centers[0]]
        for(const target of collect?[...stars,end]:[end]){
          const visited=new Set()
          function walk(i){
            visited.add(i)
            if(centers[i]===target)return [centers[i]]
            for(const j of links[i])if(!visited.has(j)){
              const tail=walk(j)
              if(tail)return [centers[i],...tail]
            }
          }
          path.push(...walk(centers.indexOf(path.at(-1))).slice(1))
        }
        path.shift()
      }
      const dx=path[0][0]-v.x,dy=path[0][1]-v.y
      if(Math.hypot(dx,dy)<.12 && path.length>1)path.shift()
      const x=2.6*dx-.42*v.vx,y=2.6*dy-.42*v.vy
      const k=Math.max(48,Math.min(84,this.width*.18))/Math.max(1,Math.hypot(x,y))
      move(k*x,k*y)
    }
    move(40,0)
  },collect)
  await page.waitForSelector('#info strong',{timeout:100000})
  await page.mouse.up()
  await sound(page,1140)
}

async function gameplay(){
  const page=await open({},()=>localStorage.setItem('tilt.v1.best.course2.1','82.5'),true)
  await exitCalibration(page)
  await choose(page,1)
  await menu(page)
  await page.click('#levels')
  const clock=await page.textContent('#clock')
  assert.equal(await page.textContent('#completion'),'已通过 1 / 8')
  assert.equal(await page.textContent(course(2)+' span'),'✓ 01:22.5')
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.course img')).every(i=>i.naturalWidth===152))
  await snap(page,'picker')
  await page.waitForTimeout(1100)
  assert.equal(await page.textContent('#clock'),clock)
  await page.click(course(1))
  await page.waitForSelector('#menu[open]')
  await page.click('#levels')
  await page.click(course(6))
  await page.click('#extra')
  assert.equal(await page.textContent('#number'),'1')
  await page.keyboard.press('Escape')
  await menu(page)
  await page.click('#help')
  assert.match(await page.textContent('#info'),/惯性/)
  await page.click('#ok')
  await page.click('#reset')
  await page.click('#ok')
  await solve(page)
  assert.equal(await page.textContent('#ok'),'挑战第 3 关')
  assert(await page.evaluate(()=>Number(localStorage.getItem('tilt.v1.best.0'))>0))
  await page.click('#ok')
  assert.equal(await page.textContent('#number'),'3')
  await snap(page,'board-3')
  for(const n of [4,5,6,7,8,2,1]){
    await choose(page,n)
    await sound(page,160)
    await snap(page,'board-'+n)
    await checkTrim(page,n)
    await checkClean(page)
    if(n===1)await snap(page,'clean-wood')
    await menu(page)
    assert(await page.isVisible('#levels'))
    await page.keyboard.press('Escape')
  }
  await page.mouse.move(180,400)
  await page.mouse.down()
  await page.mouse.move(70,400)
  await sound(page,150)
  await page.mouse.up()
  await page.waitForFunction(()=>document.getElementById('tray').style.transform.includes('rotateY(0rad)'))
  await menu(page)
  await page.click('#sound')
  await page.click('#close-menu')
  const count=await page.evaluate(()=>played.length)
  await choose(page,8)
  assert.equal(await page.evaluate(()=>played.length),count)
  await page.reload()
  await exitCalibration(page)
  await menu(page)
  assert.equal(await page.getAttribute('#sound','aria-label'),'开启音效')
  await page.click('#levels')
  assert.equal(await page.textContent('#completion'),'已通过 2 / 8')
  await page.click('#close-picker')
  console.log('Desktop: solved by dragging, records, next challenge, picker, eight boards, impacts, mute and reload passed')
  await page.close()
}

async function completeOutOfOrder(){
  const page=await open({},()=>{
    for(let i=1;i<8;i++)localStorage.setItem('tilt.v1.best.course2.'+i,'45')
  },true)
  await exitCalibration(page)
  await choose(page,1)
  await solve(page)
  assert.equal(await page.textContent('#heading'),'全部 8 关通过！')
  await page.click('#extra')
  await menu(page)
  await page.click('#levels')
  assert.equal(await page.textContent('#completion'),'已通过 8 / 8')
  console.log('All-clear dialog and replay passed with level 1 cleared last')
  await page.close()
}

async function checkClean(page){
  assert.equal(await page.locator('dialog[open], h1:visible, .clock:visible, .hint:visible').count(),0)
  assert.deepEqual(await page.locator('button:visible').evaluateAll(nodes=>nodes.map(n=>n.id)),['open-menu'])
  assert(await page.isVisible('#tray'))
  assert(await page.isVisible('#marble'))
  const box=await page.locator('#board').boundingBox()
  const {width,height}=page.viewportSize()
  assert(Math.abs(2*box.x+box.width-width)<2 && Math.abs(2*box.y+box.height-height)<2)
  assert(box.x>=0 && box.y>=0)
}

async function ruler(){
  const page=await open({deviceScaleFactor:2},()=>localStorage.setItem('tilt.v1.best.0','12.5'),false,true)
  assert.equal(await page.getAttribute('#board','data-kind'),'ruler')
  assert.equal(await page.locator('#levels,#classic,#picker,.course').count(),0)
  assert.equal(await page.isVisible('#personal-best'),false)
  assert.equal(await page.isVisible('#solid'),false)
  assert(!await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>/walnut\.webp|\/previews\//.test(r.name))))
  await exitCalibration(page)
  await checkClean(page)
  await snap(page,'ruler-only')
  await page.mouse.click(130,400)
  await checkClean(page)
  await menu(page)
  const value=await page.textContent('#clock')
  await page.waitForTimeout(1100)
  assert.equal(await page.textContent('#clock'),value)
  await snap(page,'menu')
  await page.click('#help')
  assert.match(await page.innerText('#modal'),/第三关有 5 颗金星/)
  await page.click('#ok')
  assert.equal(await page.locator('#stages button').count(),3)
  assert.equal(await page.textContent('#stages [aria-current=step] small'),'6 × 15')
  await page.keyboard.press('Escape')
  await checkClean(page)
  await snap(page,'clean-ruler')
  await solve(page)
  assert.equal(await page.textContent('#heading'),'第 1 关通过！')
  assert.equal(await page.textContent('#ok'),'下一关')
  const best=await page.evaluate(()=>Number(localStorage.getItem('tilt.v1.best.ruler')))
  assert(best>0)
  const score=await page.textContent('#info strong')
  await page.click('#ok')
  assert.match(await page.getAttribute('#board','aria-label'),/第 2 关/)
  await checkClean(page)
  await snap(page,'ruler-2')
  await menu(page)
  assert.equal(await page.textContent('#personal-best span'),'—')
  await page.click('#close-menu')
  await solve(page)
  assert.equal(await page.textContent('#heading'),'第 2 关通过！')
  assert.equal(await page.textContent('#ok'),'下一关')
  await page.click('#ok')
  assert.match(await page.getAttribute('#board','aria-label'),/第 3 关，.*已收集 0 \/ 5/)
  await checkClean(page)
  await snap(page,'ruler-3')
  await solve(page,true)
  assert.equal(await page.textContent('#heading'),'全部 3 关通过！')
  assert.equal(await page.locator('.star-result .earned').count(),5)
  assert.equal(await page.textContent('#ok'),'从第一关开始')
  await snap(page,'ruler-clear')
  for(const n of [2,3])assert(await page.evaluate(n=>Number(localStorage.getItem('tilt.v1.best.ruler.'+n))>0,n))
  await page.click('#ok')
  assert.equal(await page.textContent('#clock'),'00:00')
  assert.equal(await page.getAttribute('#board','data-kind'),'ruler')
  await menu(page)
  assert.equal(await page.textContent('#personal-best span'),score)
  await page.reload()
  await exitCalibration(page)
  await menu(page)
  assert.equal(await page.textContent('#personal-best span'),score)
  assert.equal(await page.evaluate(()=>localStorage.getItem('tilt.v1.best.0')),'12.5')
  await snap(page,'ruler-best')
  await page.close()
  console.log('Rulers: clean play, three stages, all five stars, separate records and replay passed')
}

async function pickups(){
  const page=await open({reducedMotion:'no-preference'})
  await exitCalibration(page)
  await menu(page)
  await page.click('#stages button:nth-child(3)')
  await page.click('#ok')
  await page.mouse.move(130,390)
  await page.mouse.down()
  await page.mouse.move(230,390)
  await page.waitForSelector('#board[aria-label*="已收集 1 / 5"]')
  await snap(page,'ruler-burst')
  await page.mouse.up()
  await sound(page,450)
  await menu(page)
  assert.equal(await page.textContent('#collected span'),'1 / 5')
  await page.click('#stages button:nth-child(2)')
  await page.click('#extra')
  assert.equal(await page.textContent('#collected span'),'1 / 5')
  await page.click('#close-menu')
  await page.waitForTimeout(1000)
  await menu(page)
  assert.equal(await page.textContent('#collected span'),'1 / 5')
  assert.equal(await page.evaluate(()=>played.filter(c=>c.duration===450).length),1)
  await page.click('#reset')
  await page.click('#ok')
  assert.match(await page.getAttribute('#board','aria-label'),/第 3 关，.*已收集 0 \/ 5/)
  await checkClean(page)
  await page.close()
  console.log('Star pickup, sound, pause, switch cancellation and reset passed')
}

async function mobile(){
  const phone={isMobile:true,hasTouch:true}
  const page=await open(phone,()=>{
    localStorage.setItem('tilt.v1.control','swipe')
    window.requests=0
    DeviceOrientationEvent.requestPermission=async()=>{requests++;return 'granted'}
    window.gamma=0
    window.feed=setInterval(()=>dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:28,gamma})),16)
  })
  assert.equal(await page.evaluate(()=>requests),1)
  await page.waitForFunction(()=>document.querySelector('#progress').value>0)
  await snap(page,'calibration')
  await page.waitForSelector('#calibration',{state:'hidden'})
  await checkClean(page)
  const neutral=await page.locator('#tray').evaluate(e=>e.style.transform)
  const moved=initial=>document.querySelector('#tray').style.transform!==initial
  await page.evaluate(()=>{gamma=14})
  await page.waitForFunction(moved,neutral)
  await page.evaluate(()=>{gamma=0})
  await page.touchscreen.tap(180,350)
  await checkClean(page)
  await page.evaluate(()=>dispatchEvent(new Event('orientationchange')))
  await page.waitForSelector('#calibration[open]')
  await page.waitForSelector('#calibration',{state:'hidden'})
  await checkClean(page)
  await page.tap('#open-menu')
  assert.equal(await page.getAttribute('#tilt','aria-pressed'),'true')
  await page.tap('#recenter')
  await page.tap('#skip')
  await page.waitForTimeout(850)
  await checkClean(page)
  await page.tap('#open-menu')
  assert.equal(await page.getAttribute('#swipe','aria-pressed'),'true')
  await page.tap('#close-menu')
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:410}]:[]})
  await touch('touchStart',140)
  await touch('touchMove',240)
  await page.waitForFunction(moved,neutral)
  await page.waitForTimeout(180)
  await touch('touchEnd')
  await page.waitForFunction(initial=>document.querySelector('#tray').style.transform===initial,neutral)
  await checkClean(page)
  await menu(page)
  await page.tap('#tilt')
  await page.tap('#start')
  await page.evaluate(()=>clearInterval(feed))
  await page.waitForSelector('#modal[open]')
  assert.equal(await page.textContent('#heading'),'未收到重力数据')
  await page.tap('#ok')
  await page.evaluate(()=>dispatchEvent(new Event('orientationchange')))
  await menu(page)
  await page.tap('#start')
  await checkClean(page)
  await page.close()

  const pending=await open(phone,()=>{
    DeviceOrientationEvent.requestPermission=()=>new Promise(resolve=>window.grant=resolve)
  })
  await pending.tap('#skip')
  await pending.evaluate(()=>{
    grant('granted')
    setInterval(()=>dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:28,gamma:0})),16)
  })
  await pending.waitForTimeout(950)
  await pending.evaluate(()=>{
    dispatchEvent(new Event('pagehide'))
    dispatchEvent(new Event('pageshow'))
  })
  await checkClean(pending)
  await menu(pending)
  assert.equal(await pending.getAttribute('#swipe','aria-pressed'),'true')
  await pending.close()

  const gesture=await open(phone,()=>{
    window.requests=0
    DeviceOrientationEvent.requestPermission=async()=>{
      if(++requests===1)throw new DOMException('Tap required','NotAllowedError')
      return 'denied'
    }
  })
  await gesture.waitForSelector('#authorize')
  await gesture.tap('#authorize')
  assert.equal(await gesture.textContent('#heading'),'请允许运动访问')
  assert.equal(await gesture.evaluate(()=>requests),2)
  await gesture.tap('#close')
  await checkClean(gesture)
  await menu(gesture)
  assert.equal(await gesture.getAttribute('#swipe','aria-pressed'),'true')
  await gesture.tap('#tilt')
  await gesture.evaluate(()=>{
    DeviceOrientationEvent.requestPermission=async()=>'granted'
    setInterval(()=>dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:25,gamma:0})),16)
  })
  await gesture.tap('#start')
  await gesture.waitForSelector('#calibration[open]')
  await gesture.waitForSelector('#calibration',{state:'hidden'})
  await menu(gesture)
  assert.equal(await gesture.getAttribute('#tilt','aria-pressed'),'true')
  await gesture.close()

  const noData=await open()
  await noData.waitForSelector('#calibration',{state:'hidden'})
  await checkClean(noData)
  await menu(noData)
  assert.equal(await noData.getAttribute('#swipe','aria-pressed'),'true')
  await noData.close()
  console.log('Gravity on entry, permission, cancellation, touch, sensor loss and rotation passed')
}

async function layouts(withCourses=false){
  const page=await open({},()=>localStorage.setItem('tilt.v1.best.ruler','82.5'),withCourses)
  await exitCalibration(page)
  if(withCourses){
    await choose(page,1)
    await menu(page)
    await page.click('#levels')
  }
  if(!withCourses)await menu(page)
  const sizes=[[320,480],[320,568],[360,640],[375,667],[390,844],[430,932],[768,1024],[768,768],
    [780,700],[820,768],[1024,768],[1280,720],[1366,768],[480,320],[568,320],[667,375],[844,390],[932,430],[375,812],[412,740],
    [390,630],[346,640],[320,640],[430,680],[900,680],[960,651],[700,420],[640,420]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    const issues=await page.evaluate(()=>{
      const get=s=>document.querySelector(s),rect=s=>get(s).getBoundingClientRect()
      const issues=[],ids=['h1','.tools','#stages','#levels','#classic','#personal-best','#collected','.clock','#reset','.modes','#start','.hint'].filter(s=>get(s)&&rect(s).width)
      const panel=get('#menu')
      if(!get('#catalog') && (panel.scrollWidth>panel.clientWidth||panel.scrollHeight>panel.clientHeight))issues.push('menu overflow')
      if(!get('#catalog')){
        const r=rect('#board'),icon=rect('#open-menu')
        if(r.x<0||r.right>innerWidth||r.y<0||r.bottom>innerHeight)issues.push('board clipped')
        if(r.right>icon.x && r.top+0.02*r.height<icon.bottom)issues.push('info overlaps ruler')
      }
      for(const [i,a] of ids.entries()){
        const ra=rect(a)
        if(ra.x<0||ra.right>innerWidth||ra.y<0||ra.bottom>innerHeight)issues.push('clipped '+a)
        for(const b of ids.slice(i+1)){
          const rb=rect(b)
          if(ra.x<rb.right&&ra.right>rb.x&&ra.y<rb.bottom&&ra.bottom>rb.y)issues.push('overlap '+a+' '+b)
        }
      }
      const catalog=get('#catalog')
      if(document.body.scrollHeight>innerHeight||document.body.scrollWidth>innerWidth)issues.push('overflow')
      if(catalog){
        if(catalog.scrollWidth>catalog.clientWidth)issues.push('catalog overflow')
        if(innerWidth>innerHeight && catalog.scrollHeight>catalog.clientHeight)issues.push('landscape scroll')
        if(document.querySelectorAll('.course').length!==8)issues.push('missing levels')
      }
      return issues
    })
    assert.deepEqual(issues,[],width+'x'+height+' '+issues.join(', '))
    if(width===667&&!withCourses)await snap(page,'landscape')
  }
  console.log(sizes.length+(withCourses?' archived course':' ruler')+' layouts passed')
  await page.close()
}

try{
  await pickups()
  await layouts()
  await ruler()
  await mobile()
  if(!process.env.MAZE_URL){
    await gameplay()
    await completeOutOfOrder()
    await layouts(true)
  }
  assert.deepEqual(errors,[])
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
