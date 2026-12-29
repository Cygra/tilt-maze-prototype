import {winter,winterLayout} from './winter.js'

// Dimensions are in units of one corridor. The same segments drive drawing and physics.
// Each listed pair opens a passage between two branches of the base tree.
// These independent detours rejoin the main route without shortening it.
export const levels = [
  {size: 6, kind: 'square', seed: 576, radius: .239, wr: .098, detours: []},
  {size: 7, kind: 'square', seed: 11662, radius: .224, wr: .099, detours: [[2,3]]},
  {size: 9, kind: 'octagon', seed: 15702, radius: .213, wr: .1, detours: [[4,10],[64,65]]},
  // In a hexagon the narrowest opening is 1/sqrt(3) minus the two end caps.
  {size: 5, kind: 'hex', seed: 3895, radius: .182, wr: .06, detours: [[9,16],[18,27],[56,57]]},
  {size: 6, kind: 'hex', seed: 51571, radius: .178, wr: .068, detours: [[6,14],[34,45],[98,107],[88,89]]},
  ...winter.map(spec=>({...spec,collection:'冬日特辑'}))
]
// Keep the original ruler at the same index, separate from the archived set.
export const rulerLevel=levels.length
export const rulers=[
  {size:6, height:15, seed:1087, detours:[[21,22],[46,47]]},
  {size:8, height:20, seed:7442, detours:[[22,30],[67,68],[120,121]]},
  {size:10, height:25, seed:77700, detours:[[23,24],[130,140],[207,208],[213,214]],
    stars:[2,68,102,167,224]}
].map((spec,i)=>({...spec,kind:'ruler',name:'迷宫直尺',collection:'直尺',stage:i+1,radius:.312,wr:.066}))
export const sizes=[...levels,...rulers]
const root3 = Math.sqrt(3)
const sq = x => x*x
export const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
function randomGenerator(s) {
  return () => {
    s = (Math.imul(s,1664525) + 1013904223)>>>0
    return s / 4294967296
  }
}
function shape(size,kind,height=size) {
  const centers = [], hex = kind === 'hex', n = size
  let border
  if (hex) {
    const s = n + 1 / root3
    border = Array.from({length: 6}, (_,k)=> [s*Math.cos(k*Math.PI/3), s*Math.sin(k*Math.PI/3)])
    for(let r=-n;r<=n;r++) for(let q=-n;q<=n;q++) {
      if (Math.abs(q+r)<=n) centers.push([q+r/2,r*root3/2])
    }
  } else {
    const c = kind === 'octagon' ? 2.4 : 0, h=n/2, b=h-c
    const half=height/2
    border = c ? [[-b,-h],[b,-h],[h,-b],[h,b],[b,h],[-b,h],[-h,b],[-h,-b]]
               : [[-h,-half],[h,-half],[h,half],[-h,half]]
    for(let y=.5-half;y<half;y++) for(let x=.5-h;x<h;x++){
      if (!c || Math.abs(x)+Math.abs(y)<n-c) centers.push([x,y])
    }
  }
  return {centers, border}
}
// Intersect a pair's perpendicular bisector with the board and neighboring cells.
// This keeps even the oblique perimeter walls joined without little gaps.
function divisions(centers,border) {
  const edges = []
  const planes=border.map(([x,y],i)=>{
    const [u,v]=border[(i+1)%border.length]
    return [v-y,x-u,x*v-y*u]
  })
  centers.forEach(([x,y],i)=>{
    let clip = [...planes]
    centers.forEach(([u,v],j)=>{
      if (i!==j && sq(x-u)+sq(y-v)<6) clip.push([u-x, v-y, (u*u+v*v-x*x-y*y)/2])
    })
    for(let j=i+1;j<centers.length;j++) {
      const [u,v] = centers[j]
      const d2 = sq(x-u)+sq(y-v)
      if (d2>2.01) continue
      const dx=y-v, dy=u-x, a=(x+u)*.5, b=(y+v)*.5
      let l=-2,r=2
      for (const [nx,ny,c] of clip) {
        const denom=dx*nx+dy*ny
        if (Math.abs(denom)<1e-8) continue
        const t = (c-a*nx-b*ny)/denom
        if (denom>0) r=Math.min(r,t)
        else l=Math.max(l,t)
      }
      if(r-l>1e-5) edges.push({i,j,a:[a+l*dx,b+l*dy], b:[a+r*dx,b+r*dy],fixed:d2>1.01})
    }
  })
  return edges
}
function layout(spec) {
  if(spec.rows) return winterLayout(spec)
  const {centers,border}=shape(spec.size,spec.kind,spec.height)
  return {centers,border,edges:divisions(centers,border)}
}
const layouts=[]
function makeWall(a,b,r) {
  const dx=b[0]-a[0], dy=b[1]-a[1]
  return {a,b,dx,dy,inv:1/(dx*dx+dy*dy),r}
}
export function maze(level) {
  const spec=sizes[level]
  const {seed,wr,radius,detours}=spec
  const {centers,border,edges}=layouts[level] || (layouts[level]=layout(spec))
  const rand=randomGenerator(seed)
  const links=centers.map(()=>[])
  const parent=centers.map((_,i)=>i)
  function root(i){return parent[i]===i?i:parent[i]=root(parent[i])}
  const walls=[]
  const shuffled=edges.map(e=>({e,k:rand()})).sort((a,b)=>a.k-b.k)
  for(const {e:{i,j,a,b,fixed}} of shuffled){
    if (fixed || (root(i)===root(j) && !detours.some(([a,b])=>a===i && b===j))) {
      walls.push(makeWall(a,b,wr))
    } else {
      parent[root(i)]=root(j)
      links[i].push(j)
      links[j].push(i)
    }
  }
  const outer=border.map((p,i)=>makeWall(p,border[(i+1)%border.length],wr))
  return {level,centers,border,links,walls,outer,solid:[...walls,...outer],
    stage:spec.stage,stars:(spec.stars||[]).map(i=>centers[i]),
    ...(spec.rim ? {rim:spec.rim} : {}),
    radius,wr,start:centers[0],end:centers[centers.length-1]}
}
export function newBall(game) {
  return {x:game.start[0],y:game.start[1],vx:0,vy:0,angle:0,time:0,collected:new Map()}
}
export function step(game,ball,ax,ay,dt) {
  // Viscous rolling resistance and small, sub-radius timesteps for hard impacts.
  // Quicker starts and reversals, with enough drag to stop in short corridors.
  const v=ball, damp=Math.exp(-5.9*dt), impulse=35*dt
  v.vx=(v.vx+ax*impulse)*damp
  v.vy=(v.vy+ay*impulse)*damp
  v.x+=v.vx*dt
  v.y+=v.vy*dt
  v.angle+=(v.vx+v.vy*.71)*dt/game.radius
  let impact=0
  for(let pass=0;pass<4;pass++) {
    let hit=false
    for(const w of game.solid) {
      const x=v.x-w.a[0],y=v.y-w.a[1]
      const t=clamp((x*w.dx+y*w.dy)*w.inv,0,1)
      const dx=x-t*w.dx, dy=y-t*w.dy, rr=game.radius+w.r
      const d2=dx*dx+dy*dy
      if (d2>=rr*rr || d2<1e-14) continue
      const d=Math.sqrt(d2),nx=dx/d,ny=dy/d
      v.x+=nx*(rr-d+1e-7); v.y+=ny*(rr-d+1e-7)
      const speed=-(nx*v.vx+ny*v.vy)
      if (speed>0) {
        impact=Math.max(impact,speed)
        const rebound=speed>.85?1.22:1
        v.vx+=rebound*nx*speed; v.vy+=rebound*ny*speed
      }
      hit=true
    }
    if(!hit) break
  }
  // Record contact after resolving the walls. The simulation clock freezes
  // during a pause, so a burst can resume at exactly the same point.
  v.time+=dt
  let pickup=false
  for(const star of game.stars){
    if(!v.collected.has(star) && sq(v.x-star[0])+sq(v.y-star[1])<=sq(game.radius+.3)){
      v.collected.set(star,v.time)
      pickup=true
    }
  }
  const won=sq(v.x-game.end[0])+sq(v.y-game.end[1]) < sq(.305)
  return {impact,won,pickup}
}
