import assert from 'node:assert/strict'
import {maze,sizes} from '../dist/world.js'
import {boardMetrics} from '../dist/board.js'
import {gravity,basis,control} from '../dist/motion.js'
import {W,VIEW,pose,railCuts,joinery,drawFaces} from '../dist/volume.js'

const frame=basis(gravity(28,0,0))
const depth=(camera,x,y)=>camera.project(W/2+x,W/2+y,0)[3]
assert.equal(depth(pose(),300,0),depth(pose(),-300,0))
for(const [pitch,roll,dx,dy] of [[28,14,1,0],[28,-14,-1,0],[42,0,0,1],[14,0,0,-1]]){
  const [ax,ay]=control(frame,gravity(pitch,roll,0))
  const v=pose(ax,ay)
  // The side rolling downhill moves away from the camera relative to neutral.
  assert(depth(v,dx*300,dy*300)<depth(pose(),dx*300,dy*300)-20)
  assert(depth(v,-dx*300,-dy*300)>depth(pose(),-dx*300,-dy*300)+20)
}
for(const level of sizes.keys()) {
  const g=maze(level),{scale:k,rim,cx,cy}=boardMetrics(g)
  const unit=([x,y])=>[cx+x*k,cy+y*k]
  // Joining the timber must not close an opening or leave an invisible wall.
  const rails=railCuts(g,unit), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
  const length=parts=>parts.reduce((l,{a,b})=>l+dist(a,b),0)
  assert(Math.abs(length(rails)-length(g.walls)*k)<1e-5,'Changed the total length of the walls')
  for(const wall of g.walls) {
    const ends=[unit(wall.a),unit(wall.b)]
    assert(rails.some(({a,b})=>ends.every(p=>dist(a,p)+dist(p,b)-dist(a,b)<1e-6)),
      'A visible rail does not match its collision segment')
  }
  if(g.stage){
    // The clear case has two planes, with the scale to the right of the maze.
    const start=unit(g.start),end=unit(g.end)
    assert(dist(unit(g.border[0]),[330,118])<1e-6)
    assert(dist(unit(g.border[2]),[708,1063])<1e-6)
    assert(start[0]<cx && start[1]<cy && end[0]>cx && end[1]>cy)
    for(let a=0;a<360;a+=5){
      const p=pose(Math.cos(a*Math.PI/180),Math.sin(a*Math.PI/180),1,true)
      for(const x of [311,789])for(const y of [16,1084])for(const z of [0,k*.28]){
        const [u,v]=p.project(x,y,z)
        assert(Math.abs(u-VIEW/2)<W*.23 && Math.abs(v-VIEW/2)<W/2,'Ruler overflows its viewport')
      }
      for(const center of g.centers){
        const [u,v]=p.project(...unit(center),g.radius*k)
        assert(Math.abs(u-VIEW/2)+g.radius*k<W*.23 && Math.abs(v-VIEW/2)+g.radius*k<W/2)
      }
    }
    continue
  }
  const solid=joinery(g,g.border.map(unit),unit,rim,k*g.wr,Math.max(10,k*.165),rails)
  let least=Infinity, most=0
  for(let a=0;a<=360;a+=5) {
    const p=pose(Math.cos(a*Math.PI/180),Math.sin(a*Math.PI/180))
    let n=0
    drawFaces(solid,p,(v,w,x,y,r,g,b)=>{
      n++
      assert(Number.isFinite(r+g+b))
      for(const [u,t] of [v,w,x,y])least=Math.min(least,u,t,VIEW-u,VIEW-t)
    })
    assert(n>g.walls.length)
    most=Math.max(most,n)
  }
  assert(least>0,'Mesh left its canvas')
  assert(least>(VIEW-W)/2-W*.03,'Mesh clipped at the edge of a phone')
  console.log('Level',level+1,'min inset',least.toFixed(1),'max visible faces',most,'of',solid.faces.length)
}
console.log('Four tilt directions and all extreme input angles passed')
