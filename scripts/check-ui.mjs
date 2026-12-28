// Use the installed Chrome. By default serve the exact dist files at a project
// subpath. Set MAZE_URL to run the same checks against a deployed build.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright-core'

const url=process.env.MAZE_URL || 'https://local.test/tilt-maze-prototype/'
await mkdir('artifacts',{recursive:true})
const errors=[]
const browser=await chromium.launch({channel:'chrome'})
async function open(options={},prepare){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',...options})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(e.message))
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status())})
  if(!process.env.MAZE_URL)await page.route(url+'**',route=>{
    const asset=route.request().url().slice(url.length)||'index.html'
    return route.fulfill({path:'dist/'+asset})
  })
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
  await page.waitForSelector('#levels:enabled, #calibration[open]')
  return page
}
const snap=(page,name)=>page.screenshot({path:'artifacts/'+name+'.png'})
const sound=(page,ms)=>page.waitForFunction(ms=>played.some(c=>c.duration===ms),ms)
const course=n=>'.course[aria-label^="第 '+n+' 关"]'
async function choose(page,n){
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
async function solveFirst(page){
  await page.mouse.move(160,320)
  await page.mouse.down()
  await page.evaluate(async()=>{
    const {Painter}=await import('./board.js')
    const draw=Painter.prototype.ball
    const scene=document.getElementById('scene')
    let path
    const move=(x,y)=>scene.dispatchEvent(new PointerEvent('pointermove',{
      pointerId:1,clientX:160+x,clientY:320+y,bubbles:true
    }))
    Painter.prototype.ball=function(v,sink){
      draw.call(this,v,sink)
      if(sink || this.g.level!==0){Painter.prototype.ball=draw;return}
      if(!path){
        const {links,centers}=this.g
        function walk(i,prev){
          if(i===centers.length-1)return [centers[i]]
          for(const j of links[i])if(j!==prev){
            const tail=walk(j,i)
            if(tail)return [centers[i],...tail]
          }
        }
        path=walk(0).slice(1)
      }
      const dx=path[0][0]-v.x,dy=path[0][1]-v.y
      if(Math.hypot(dx,dy)<.12 && path.length>1)path.shift()
      const x=2.6*dx-.42*v.vx,y=2.6*dy-.42*v.vy
      const k=Math.min(84,this.width*.18)/Math.max(1,Math.hypot(x,y))
      move(k*x,k*y)
    }
    move(40,0)
  })
  await page.waitForSelector('#info strong',{timeout:24000})
  await page.mouse.up()
  await sound(page,1140)
}

async function gameplay(){
  const page=await open({},()=>localStorage.setItem('tilt.v1.best.course2.1','82.5'))
  assert.equal(await page.getAttribute('#swipe','aria-pressed'),'true')
  await page.click('#levels')
  const clock=await page.textContent('#clock')
  assert.equal(await page.textContent('#completion'),'已通过 1 / 8')
  assert.equal(await page.textContent(course(2)+' span'),'✓ 01:22.5')
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('.course img')).every(i=>i.naturalWidth===152))
  await snap(page,'picker')
  await page.waitForTimeout(1100)
  assert.equal(await page.textContent('#clock'),clock)
  await page.click(course(1))
  await page.waitForSelector('#playing')
  await page.click('#levels')
  await page.click(course(6))
  await page.click('#extra')
  assert.equal(await page.textContent('#number'),'1')
  await page.click('#hold')
  await page.keyboard.press('Escape')
  await page.click('#help')
  assert.match(await page.textContent('#info'),/惯性/)
  await page.click('#ok')
  await page.click('#reset')
  await page.click('#ok')
  await solveFirst(page)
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
  }
  await page.mouse.move(180,400)
  await page.mouse.down()
  await page.mouse.move(70,400)
  await sound(page,150)
  await page.mouse.up()
  await page.waitForFunction(()=>document.getElementById('tray').style.transform.includes('rotateY(0rad)'))
  await page.click('#sound')
  const count=await page.evaluate(()=>played.length)
  await choose(page,8)
  assert.equal(await page.evaluate(()=>played.length),count)
  await page.reload()
  await page.waitForSelector('#playing')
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
  })
  await solveFirst(page)
  assert.equal(await page.textContent('#heading'),'全部 8 关通过！')
  await page.click('#extra')
  await page.click('#levels')
  assert.equal(await page.textContent('#completion'),'已通过 8 / 8')
  console.log('All-clear dialog and replay passed with level 1 cleared last')
  await page.close()
}

async function mobile(){
  const page=await open({isMobile:true,hasTouch:true},()=>{
    window.grant=false
    window.requests=0
    DeviceOrientationEvent.requestPermission=async()=>{
      requests++
      return grant?'granted':'denied'
    }
  })
  assert.equal(await page.textContent('#start span'),'校准并开始')
  await page.tap('#start')
  assert.equal(await page.textContent('#heading'),'请允许运动访问')
  await page.tap('#ok')
  const neutral=await page.locator('#tray').evaluate(e=>e.style.transform)
  const cdp=await page.context().newCDPSession(page)
  const touch=(type,x)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:x?[{x,y:410}]:[]})
  await touch('touchStart',140)
  await touch('touchMove',240)
  const moved=initial=>document.querySelector('#tray').style.transform!==initial
  await page.waitForFunction(moved,neutral)
  await page.waitForTimeout(180)
  await touch('touchEnd')
  await page.waitForFunction(initial=>document.querySelector('#tray').style.transform===initial,neutral)
  await page.waitForFunction(()=>document.querySelector('#clock').textContent!=='00:00')
  await page.evaluate(()=>{
    grant=true
    window.gamma=0
    window.feed=setInterval(()=>dispatchEvent(new DeviceOrientationEvent('deviceorientation',{beta:28,gamma})),16)
  })
  await page.tap('#tilt')
  await page.waitForFunction(()=>document.querySelector('#progress').value>0)
  await snap(page,'calibration')
  await page.waitForSelector('#recenter')
  await sound(page,450)
  assert.notEqual(await page.textContent('#clock'),'00:00')
  await page.evaluate(()=>{gamma=14})
  await page.waitForFunction(moved,neutral)
  await page.evaluate(()=>{gamma=0})
  await choose(page,6)
  assert.equal(await page.getAttribute('#tilt','aria-pressed'),'true')
  assert.equal(await page.evaluate(()=>requests),2)
  await page.tap('#hold')
  await page.tap('#calibrate-paused')
  await page.tap('#skip')
  await page.waitForSelector('#swipe[aria-pressed=true]')
  await page.tap('#tilt')
  assert(!await page.isVisible('#calibration'))
  await page.evaluate(()=>clearInterval(feed))
  await page.waitForSelector('#modal[open]')
  assert.equal(await page.textContent('#heading'),'未收到重力数据')
  await page.tap('#ok')
  await page.evaluate(()=>dispatchEvent(new Event('orientationchange')))
  await page.waitForSelector('#start')
  assert.equal(await page.textContent('#start span'),'继续游戏')
  await page.tap('#start')
  await page.reload()
  await page.waitForSelector('#swipe[aria-pressed=true]')
  assert.equal(await page.evaluate(()=>requests),0)
  console.log('Mobile: touch, release, permission, calibration, switching, sensor loss, rotation and stored mode passed')
  await page.close()
}

async function layouts(){
  const page=await open()
  await page.click('#levels')
  const sizes=[[320,480],[320,568],[360,640],[375,667],[390,844],[430,932],[768,1024],[768,768],
    [780,700],[820,768],[1024,768],[1280,720],[1366,768],[480,320],[568,320],[667,375],[844,390],[932,430],[375,812],[412,740]]
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height})
    const issues=await page.evaluate(()=>{
      const get=s=>document.querySelector(s),rect=s=>get(s).getBoundingClientRect()
      const issues=[],ids=['h1','.tools','#board','#levels','.clock','#reset','.modes','#hold','.hint']
      for(const [i,a] of ids.entries()){
        const ra=rect(a)
        if(ra.x<0||ra.right>innerWidth||ra.y<0||ra.bottom>innerHeight)issues.push('clipped '+a)
        for(const b of ids.slice(i+1)){
          const rb=rect(b)
          if(ra.x<rb.right&&ra.right>rb.x&&ra.y<rb.bottom&&ra.bottom>rb.y)issues.push('overlap '+a+' '+b)
        }
      }
      const catalog=get('#catalog')
      if(catalog.scrollWidth>catalog.clientWidth || document.body.scrollHeight>innerHeight)issues.push('overflow')
      if(innerWidth>innerHeight && catalog.scrollHeight>catalog.clientHeight)issues.push('landscape scroll')
      if(document.querySelectorAll('.course').length!==8)issues.push('missing levels')
      return issues
    })
    assert.deepEqual(issues,[],width+'x'+height+' '+issues.join(', '))
    if(width===667)await snap(page,'landscape')
  }
  console.log(sizes.length+' layouts passed')
  await page.close()
}

try{
  await gameplay()
  await completeOutOfOrder()
  await mobile()
  await layouts()
  assert.deepEqual(errors,[])
}finally{
  if(errors.length)console.error(errors)
  await browser.close()
}
