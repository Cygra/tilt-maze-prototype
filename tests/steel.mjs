import assert from 'node:assert/strict'
import {W,pose} from '../dist/volume.js'
import {sphere,rolledAxis,trace} from '../dist/steel.js'
import {maze,sizes,rulerLevel} from '../dist/world.js'
import {boardMetrics} from '../dist/board.js'

// With direction fixed the polishing axis must return to its exact initial
// orientation after one circumference, or after a roll and its reversal.
const axis=rolledAxis()
const near=(a,b)=>assert(Math.abs(a-b)<1e-6)
axis.roll(0,10*Math.PI*2,10)
near(axis.x,.6);near(axis.y,0);near(axis.z,.8)
axis.roll(3,-4,10);axis.roll(-3,4,10)
near(axis.x,.6);near(axis.y,0);near(axis.z,.8)

const n=W/2, size=72,disc=sphere(size)
const empty=new Uint8ClampedArray(4*n*n)
const wood=empty.slice(),felt=empty.slice()
for(let i=0;i<felt.length;i+=4){
  felt.set([20,67,55,255],i)
  const x=(i/4)%n
  if(x>n/2+18 && x<n/2+32)wood.set([210,136,62,255],i)
}
function render(x,y,r,view,material=wood){
  const field={wood:material,felt,n,step:r*.14,height:r*.84}
  const image=new Uint8ClampedArray(size*size*4)
  trace(image,disc,field,view,x,y,r,axis)
  return image
}
const countWarm=buf=>buf.reduce((n,r,i)=>n+Number(i%4===0&&r>buf[i+2]+38),0)
const base=render(550,550,26,pose())
const clear=render(550,550,26,pose(),empty)
assert.equal(countWarm(clear),0)
assert(countWarm(base)>150)
assert(countWarm(base)>countWarm(render(380,550,26,pose()))*3)
assert.deepEqual(base,render(550,550,26,pose()))
assert.equal(base[3],0)
assert.equal(base[(size+1)*size*2+3],255)
let left=0,right=0
for(let i=0;i<base.length;i+=4){
  if(base[i]!==clear[i]){if(i/4%size<size/2)left++;else right++}
}
assert(right>left*5,'Rail on the right must appear on the right of the ball')

const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
for(const i of sizes.keys()){
  const g=maze(i),{scale:k,cx,cy}=boardMetrics(g),r=k*g.radius
  const camera=(x,y)=>pose(x,y,1,i===rulerLevel)
  for(const p of [g.start,g.end]){
    const x=cx+p[0]*k,y=cy+p[1]*k
    const rest=render(x,y,r,camera())
    for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const view=camera(dx,dy),{eye,right,down}=view.basisAt(x,y,r)
      for(const v of [eye,right,down])near(dot(v,v),1)
      near(dot(eye,down),0);near(dot(eye,right),0);near(dot(down,right),0)
      const img=render(x,y,r,view)
      let moved=0,hot=0
      for(let j=0;j<img.length;j+=4){
        assert.equal(img[j+3],rest[j+3],'Disc changed with tilt')
        if(Math.abs(img[j+1]-rest[j+1])>26)moved++
        if(img[j+1]>220)hot++
      }
      assert(hot>120&&moved>210,'Tilt must move the reflected panels')
    }
  }
}
console.log('All '+sizes.length+' levels: steady reflection, wall response, position, rolling axis and changing highlights passed')
