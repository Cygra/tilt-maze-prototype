// First ruler, in corridor units. Reuse the controls from the promo shoot,
// not ball positions. Feed each input into the regular collision solver.
import {gravity,basis,control} from '../dist/motion.js'
const directions='RRDDRDDRDDDLLDDLDLDRDDRRUULURRDRDDD'
const frames=[64,56,36,54,35,68,56,52,34,34,32,32,35,52,53,53,32,32,50,31,33,74]
const axes={R:[1,0],L:[-1,0],D:[0,1],U:[0,-1]}
const smooth=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
export function firstRun(game){
  let i=0,time=5
  const pulses=Array.from(directions.matchAll(/(.)\1*/g),([s,d],j)=>{
    const start=time
    time+=frames[j]
    const delta={L:-1,R:1,U:-6,D:6}[d]
    i+=delta*s.length
    const wall=!game.links[i].includes(i+delta)
    const strength=1.5+15.1*(s.length+(wall?.63:.05))/(5.83*frames[j]/60)
    return {start,end:time,axis:axes[d],strength}
  })
  let filtered=[0,0,1]
  const neutral=basis(filtered)
  const friction=Math.exp(-1/60/.039)
  return Array.from({length:time+30},(_,f)=>{
    let rx=0,ry=0
    for(const p of pulses){
      const tilt=smooth((f-p.start+16)/32)*smooth((p.end+12-f)/24)*p.strength
      rx+=tilt*p.axis[0];ry+=tilt*p.axis[1]
    }
    const sample=gravity(ry,rx,0)
    const g=filtered.map((v,k)=>v*friction+sample[k]*(1-friction))
    const length=Math.hypot(...g)
    filtered=g.map(v=>v/length)
    return control(neutral,filtered)
  })
}
