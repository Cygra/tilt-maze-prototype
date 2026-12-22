import {strict as assert} from 'node:assert'
import {maze,sizes,newBall,step,clamp} from '../dist/world.js'
import {Motion,gravity,basis,control} from '../dist/motion.js'

const hub=globalThis.window=new EventTarget()
hub.screen={orientation:{angle:0}}
hub.DeviceOrientationEvent={requestPermission:async()=>'granted'}

function route(g) {
  const path=[]
  function walk(i,p) {
    path.push(i)
    if (i===g.centers.length-1) return true
    for(const j of g.links[i]) if(j!==p && walk(j,i)) return true
    path.pop()
  }
  assert(walk(0,-1))
  return path
}
const signal=(beta,gamma)=>hub.dispatchEvent(Object.assign(new Event('deviceorientation'),{beta,gamma}))
const controller=new Motion()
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
let lastLength=0
for(let i=0;i<sizes.length;i++) {
  const g=maze(i),path=route(g),ball=newBall(g)
  assert(path.length>lastLength)
  lastLength=path.length
  const visited=new Set([0]);for(const j of visited)g.links[j].forEach(n=>visited.add(n))
  assert.equal(visited.size,g.centers.length)
  // Convert the desired direction to actual orientation readings; only the sensor
  // listener updates controller.input(). Never move the marble directly.
  let won=false,t=0,goal=1
  signal(28,0)
  for(let n=0;n<32;n++)controller.input()
  while(!won && t<9000){
    const [a,b]=g.centers[path[goal]]
    const dx=a-ball.x,dy=b-ball.y
    let ux=dx*2.6-.42*ball.vx,uy=dy*2.6-.42*ball.vy
    const scale=Math.max(1,Math.hypot(ux,uy))
    signal(28+14*uy/scale,16*ux/scale)
    const [ax,ay]=controller.input(1/60)
    for(let k=0;k<3&&!won;k++)won=step(g,ball,ax,ay,1/180).won
    if(Math.hypot(dx,dy)<.092 && goal<path.length-1)goal++
    t++
  }
  assert(won,'Cannot complete level '+i+' at target '+goal+': '+JSON.stringify(ball))
  console.log('Solved level',i+1,'across',path.length-1,'passages in',t,'frames of simulated tilt')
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
      const v={x:a+nx*d,y:b+ny*d,vx:-5*side*nx,vy:-5*side*ny,angle:0}
      for(let k=0;k<16;k++)step(g,v,-side*nx,-side*ny,1/155)
      assert(((v.x-a)*nx+(v.y-b)*ny)*side>=w.r+g.radius-1e-4,'wall crossing level '+i)
    }
  }
}
controller.off()
hub.DeviceOrientationEvent.requestPermission=async()=>'denied'
assert.equal(await new Promise(resolve=>controller.calibrate(()=>{},()=>resolve('granted'),resolve)),'denied')
hub.DeviceOrientationEvent=undefined
assert.equal(await new Promise(resolve=>controller.calibrate(()=>{},()=>resolve('granted'),resolve)),'missing')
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
