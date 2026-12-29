import {strict as assert} from 'node:assert'
import {maze,sizes,newBall,step,clamp,rulerLevel} from '../dist/world.js'
import {boardMetrics} from '../dist/board.js'
import {Motion,gravity,basis,control} from '../dist/motion.js'
import {Swipe} from '../dist/swipe.js'

const hub=globalThis.window=new EventTarget()
hub.screen={orientation:{angle:0}}
hub.DeviceOrientationEvent={requestPermission:async()=>'granted'}

// Count routes without revisiting a single cell. The new detours form cycles.
function routes(g) {
  const path=[], found=[]
  function walk(i) {
    path.push(i)
    if(i===g.centers.length-1) found.push([...path])
    else for(const j of g.links[i]) if(!path.includes(j)) walk(j)
    path.pop()
  }
  walk(0)
  return found.sort((a,b)=>a.length-b.length)
}
function countTurns(g,path) {
  let turns=0
  for(let i=1;i<path.length-1;i++) {
    const [x,y]=g.centers[path[i]]
    const [x0,y0]=g.centers[path[i-1]]
    const [x1,y1]=g.centers[path[i+1]]
    if(Math.hypot(x0+x1-2*x,y0+y1-2*y)>1e-5)turns++
  }
  return turns
}
const signal=(beta,gamma)=>hub.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta,gamma}))
const controller=new Motion()
// A gentle 200 ms nudge used to move 0.083 cells at 20% tilt. Check the
// quicker response, then let the ball coast without reaching the next cell.
for(const index of [0,rulerLevel]){
  const game=maze(index),ball=newBall(game)
  for(let i=0;i<36;i++)step(game,ball,.2,0,1/180)
  const distance=ball.x-game.start[0]
  assert(distance>.095 && distance<.11)
  for(let i=0;i<180;i++)step(game,ball,0,0,1/180)
  assert(ball.x-game.start[0]<.25 && ball.vx<.005)
}
async function calibrate() {
  const ready=new Promise((resolve,reject)=>controller.calibrate(()=>{},resolve,reject))
  const events=setInterval(()=>signal(28,0),16)
  await ready;clearInterval(events)
}
await calibrate()
assert.deepEqual(controller.input(),[0,0])
for (const [p,r,axis,sign] of [[16,0,1,-1],[40,0,1,1],[28,12,0,1],[28,-12,0,-1]]){
  signal(p,r)
  for(let n=0;n<40;n++)controller.input()
  const v=controller.input()
  assert(v[axis]*sign>.5)
  assert(Math.abs(v[1-axis])<.09)
}
for(const a of [0,90,180,270]){
  const frame=basis([0,0,1])
  const q=a*Math.PI/180
  const [x,y]=control(frame,gravity(12*Math.sin(q),12*Math.cos(q),a))
  assert(x>.55&&Math.abs(y)<1e-5)
}
console.log('Neutral, tilt axes, return to rest and screen rotation OK.')
function roll(g,path,swipe) {
  const ball=newBall(g),i=g.level
  // Send accelerometer samples or a finger position in screen pixels.
  // Both inputs drive the real physics, never move the marble directly.
  let won=false,t=0,goal=1,pickups=0
  if(swipe) swipe.start({clientX:180,clientY:600})
  else {
    signal(28,0)
    for(let n=0;n<32;n++)controller.input()
  }
  while(!won && t<9000){
    const [a,b]=g.centers[path[goal]]
    const dx=a-ball.x,dy=b-ball.y
    let ux=dx*2.6-.42*ball.vx,uy=dy*2.6-.42*ball.vy
    const scale=Math.max(1,Math.hypot(ux,uy))
    if(swipe) swipe.move({clientX:180+Math.round(64*ux/scale),clientY:600+Math.round(64*uy/scale)},360)
    else signal(28+14*uy/scale,16*ux/scale)
    const [ax,ay]=(swipe || controller).input(1/60)
    for(let k=0;k<3&&!won;k++){
      const result=step(g,ball,ax,ay,1/180)
      if(result.pickup)pickups++
      won=result.won
    }
    if(Math.hypot(dx,dy)<.092 && goal<path.length-1)goal++
    t++
  }
  assert(won,(swipe?'Swipe':'Tilt')+' cannot complete level '+i+' at target '+goal+': '+JSON.stringify(ball))
  const expected=g.stars.filter(star=>path.includes(g.centers.indexOf(star)))
  assert.equal(pickups,expected.length)
  assert.deepEqual(new Set(ball.collected.keys()),new Set(expected))
  return t
}

// Visit each star in turn. Some require leaving the direct route and
// retracing a branch. Use the same physics and both input modes.
function starRoute(g){
  const route=[0]
  for(const point of [...g.stars,g.end]){
    const target=g.centers.indexOf(point),queue=[[route.at(-1)]],seen=new Set(queue[0])
    for(const path of queue){
      if(path.at(-1)===target){
        route.push(...path.slice(1))
        break
      }
      for(const j of g.links[path.at(-1)])if(!seen.has(j)){
        seen.add(j);queue.push([...path,j])
      }
    }
    assert.equal(route.at(-1),target)
  }
  return route
}

let prev=null
for(let i=0;i<sizes.length;i++) {
  const g=maze(i), paths=routes(g)
  const classic=!sizes[i].collection
  assert.equal(paths.length,2**(classic?i:sizes[i].detours.length),'Unexpected number of distinct routes')
  const visited=new Set([0]);for(const j of visited)g.links[j].forEach(n=>visited.add(n))
  assert.equal(visited.size,g.centers.length)
  assert.equal(g.links[0].length,1)
  assert.equal(g.links.at(-1).length,1)
  const {diameter,scale}=boardMetrics(g)
  const lengths=paths.map(p=>p.length-1)
  const bends=paths.map(p=>countTurns(g,p))
  const forks=g.links.filter(adj=>adj.length>=3).length
  const onRoute=paths.map(p=>p.filter(j=>g.links[j].length>=3).length)
  if(prev && (classic||g.stage>1)){
    assert(diameter<prev.diameter*.9,'Ball must visibly shrink')
    if(classic)assert(g.radius<prev.radius)
    assert(g.centers.length>prev.cells && g.walls.length>prev.walls)
    assert(forks>prev.forks && Math.min(...onRoute)>prev.onRoute)
    assert(Math.min(...lengths)>prev.longest,'An alternate route created a shortcut')
    assert(Math.min(...bends)>prev.maxTurns)
    assert(lengths[0]*scale>prev.screenDistance)
  }
  prev={diameter,radius:g.radius,cells:g.centers.length,walls:g.walls.length,forks,
    onRoute:Math.max(...onRoute),longest:lengths.at(-1),maxTurns:Math.max(...bends),screenDistance:lengths[0]*scale}
  const frames=paths.map(p=>roll(g,p))
  const swipeFrames=paths.map(p=>roll(g,p,new Swipe()))
  assert.equal(g.stars.length,g.stage===3?5:0)
  if(g.stars.length){
    assert.equal(new Set(g.stars).size,5)
    assert(g.stars.every(s=>s!==g.start&&s!==g.end))
    assert(g.stars.some(s=>!paths[0].includes(g.centers.indexOf(s))))
    const route=starRoute(g)
    roll(g,route);roll(g,route,new Swipe())
    console.log('All five stars collected on a',route.length-1,'step route with swipe and tilt.')
  }
  console.log(g.stage?'Ruler '+g.stage:'Level '+(i+1), 'all routes solved:',paths.length,'steps:',lengths[0],'-',lengths.at(-1),
    'turns:',Math.min(...bends),'-',Math.max(...bends),'forks:',forks,'ball %:',(diameter*100).toFixed(2),
    'tilt frames:',Math.min(...frames),'-',Math.max(...frames),'swipe frames:',Math.min(...swipeFrames),'-',Math.max(...swipeFrames))
  // Check every drawn obstacle for penetrations and every gap for clearance.
  for(const [i,adjacent] of g.links.entries())for(const j of adjacent)if(i<j){
    const a=g.centers[i],b=g.centers[j]
    for(let k=0;k<=20;k++)for(const wall of g.solid){
      const x=a[0]+(b[0]-a[0])*k/20-wall.a[0],y=a[1]+(b[1]-a[1])*k/20-wall.a[1]
      const t=clamp((x*wall.dx+y*wall.dy)*wall.inv,0,1)
      const gap=Math.hypot(x-wall.dx*t,y-wall.dy*t)-g.radius-wall.r
      assert(gap>.04,'Too little clearance at cell '+i+' of level '+g.level)
    }
  }
  for (const w of g.solid) {
    const a=(w.a[0]+w.b[0])/2,b=(w.a[1]+w.b[1])/2
    const n=Math.sqrt(w.inv),nx=w.dy*n,ny=-w.dx*n
    for (const side of [-1,1]){
      const d=side*(w.r+g.radius+.02)
      const v={...newBall(g),x:a+nx*d,y:b+ny*d,vx:-5*side*nx,vy:-5*side*ny}
      for(let k=0;k<16;k++)step(g,v,-side*nx,-side*ny,1/155)
      assert(((v.x-a)*nx+(v.y-b)*ny)*side>=w.r+g.radius-1e-4,'wall crossing level '+i)
    }
  }
}
controller.off()
assert(controller.ready)
controller.resume()
assert.deepEqual(controller.input(),[0,0])
signal(28,12)
for(let n=0;n<40;n++)controller.input()
assert(controller.input()[0]>.5)
controller.off()
hub.screen.orientation.angle=90
assert(!controller.ready)
hub.screen.orientation.angle=0
hub.DeviceOrientationEvent.requestPermission=async()=>'denied'
assert.equal(await new Promise(resolve=>new Motion().calibrate(()=>{},()=>resolve('granted'),resolve)),'denied')
hub.DeviceOrientationEvent=undefined
assert.equal(await new Promise(resolve=>new Motion().calibrate(()=>{},()=>resolve('granted'),resolve)),'missing')
console.log('Collision, denied permission and unavailable device paths OK.')
// Test both possible signs of the accelerometer in the absence of orientation.
hub.DeviceMotionEvent={requestPermission:async()=>'granted'}
for (const s of [-1,1]) {
  function send(x,y,z){
    hub.dispatchEvent(Object.assign(new Event('devicemotion'),{accelerationIncludingGravity:{x:s*x,y:s*y,z:s*z}}))
  }
  const ready=new Promise((resolve,reject)=>controller.calibrate(()=>{},resolve,reject))
  const events=setInterval(()=>send(0,0,9.8),16)
  await ready;clearInterval(events)
  send(-2,0,9.6)
  for(let i=0;i<20;i++)controller.input()
  assert(controller.input()[0]>.5)
  send(0,-2,9.6)
  for(let i=0;i<20;i++)controller.input()
  assert(controller.input()[1]<-.5)
  controller.off()
}
console.log('Motion-only readings pass for both accelerometer conventions.')
