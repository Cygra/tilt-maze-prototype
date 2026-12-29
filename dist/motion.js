import {clamp} from './world.js'
const RAD = Math.PI / 180
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const unit = a => {
  const len = Math.hypot(...a)
  return len > 1e-6 ? a.map(v=>v/len) : null
}
export const screenAngle = () => Number(window.screen?.orientation?.angle ?? window.orientation ?? 0)
const permissionProvider = () => [window.DeviceOrientationEvent,window.DeviceMotionEvent]
  .find(type=>typeof type?.requestPermission==='function')
function rotate([x,y,z],angle) {
  const c=Math.cos(angle*RAD),s=Math.sin(angle*RAD)
  return [x*c+y*s,-x*s+y*c,z]
}
// Gravity projected into screen coordinates: right, bottom, into the display.
// Derive it from orientation rather than subtracting Euler angles across a wrap.
export function gravity(beta,gamma,angle) {
  const p=beta*RAD, r=gamma*RAD
  return rotate([Math.cos(p)*Math.sin(r),Math.sin(p),Math.cos(p)*Math.cos(r)],angle)
}
export function basis(z) {
  const right=unit([z[2],0,-z[0]])
  const [a,b,c]=right
  return {right, down:[z[1]*c-z[2]*b,z[2]*a-z[0]*c,z[0]*b-z[1]*a]}
}
export function control(frame,g) {
  const x=dot(frame.right,g), y=dot(frame.down,g)
  const d=Math.hypot(x,y)
  const strength=clamp((d-.026)/.26,0,1)
  return strength===0 ? [0,0] : [x*strength/d,y*strength/d]
}

export class Motion {
  constructor(driver=null) {
    this.driver=driver
    this.onOrient = e => {
      if (!Number.isFinite(e.beta) || !Number.isFinite(e.gamma)) return
      if (this.source==='motion' && this.neutral) return
      this.sample('orient',gravity(e.beta,e.gamma,screenAngle()))
    }
    this.onMotion = e => {
      if(this.source==='orient') return
      const g = e.accelerationIncludingGravity
      if (!g || ![g.x,g.y,g.z].every(Number.isFinite)) return
      const length=Math.hypot(g.x,g.y,g.z)
      if(length<5 || length>16) return
      // Motion accelerometers can report either convention. Pick the sign
      // only during the face-up neutral capture, never during a maneuver.
      if(!this.neutral) this.sign=g.z>0?1:-1
      this.sample('motion',rotate(unit([-g.x*this.sign,g.y*this.sign,g.z*this.sign]),screenAngle()))
    }
    this.off()
  }
  sample(source,reading) {
    if(!this.listening) return
    if(this.source!==source){this.samples=[];this.value=null}
    this.source=source
    this.value=reading
    this.last=performance.now()
    if(!this.neutral) {
      const t=this.last
      this.samples.push({t,reading})
      this.samples=this.samples.filter(s=>t-s.t<470)
    }
  }
  get ready() {
    return this.saved?.angle===screenAngle()
  }
  get needsGesture() {
    return !!permissionProvider() && !this.granted
  }
  listen() {
    this.listening=true
    this.last=performance.now()
    if(this.driver){
      this.driver.start(reading=>this.sample('host',reading),reason=>this.sensorFailure?.(reason))
      return
    }
    window.addEventListener('deviceorientation',this.onOrient)
    window.addEventListener('devicemotion',this.onMotion)
  }
  resume() {
    if(!this.ready || this.listening)return
    const {frame,center,sign,source}=this.saved
    this.neutral=frame
    this.filtered=center
    this.sign=sign
    this.source=source
    this.listen()
  }
  forget() {
    this.off()
    this.saved=null
  }
  off() {
    if(this.listening&&this.driver)this.driver.stop()
    this.sensorFailure=null
    this.listening=false
    this.epoch=(this.epoch||0)+1
    this.value=this.neutral=this.source=null
    this.samples=[]
    window.removeEventListener('deviceorientation',this.onOrient)
    window.removeEventListener('devicemotion',this.onMotion)
    clearInterval(this.poll)
  }
  async calibrate(onProgress,onReady,onError) {
    this.off()
    const epoch=this.epoch
    const fail = reason=>{ if(epoch===this.epoch){this.off(); onError(reason)} }
    const orientation=window.DeviceOrientationEvent
    const motion=window.DeviceMotionEvent
    if(!this.driver&&!orientation && !motion) return fail('missing')
    if(!this.driver&&this.needsGesture) {
      try {
        const permission=await permissionProvider().requestPermission()
        if(epoch!==this.epoch)return
        if(permission!=='granted') return fail('denied')
        this.granted=true
      } catch(error){
        // A browser may require the permission prompt to follow a real tap.
        return fail(error?.name==='NotAllowedError'?'gesture':'denied')
      }
    }
    this.sensorFailure=fail
    this.listen()
    const start=performance.now()
    let still=0, lastIssue=''
    this.poll=setInterval(()=>{
      const now=performance.now()
      if(!this.value || now-this.last>250) {
        still=0
        if(now-start>3200) fail('missing')
        return
      }
      const avg=unit([0,1,2].map(i=>this.samples.reduce((sum,s)=>sum+s.reading[i],0)))
      const issue=!avg || avg[2]<.28 ? 'angle' :
        this.samples.some(s=>dot(s.reading,avg)<.9992) ? 'unstable' : ''
      if(issue) {
        still=0
        lastIssue=issue
        onProgress(0,issue)
        if(now-start>8000) fail(lastIssue)
        return
      }
      if(!still)still=now
      const ratio=Math.min(1,(now-still)/510)
      onProgress(ratio,'')
      if(ratio<1)return
      clearInterval(this.poll)
      this.filtered=avg
      this.neutral=basis(avg)
      this.saved={frame:this.neutral,center:avg,sign:this.sign,source:this.source,angle:screenAngle()}
      this.samples=[]
      onReady()
    },40)
  }
  input(dt=1/60) {
    if(!this.neutral||!this.value)return [0,0]
    const previous=Math.exp(-dt/.039)
    this.filtered=unit(this.value.map((v,i)=>this.filtered[i]*previous+v*(1-previous)))||this.value
    return control(this.neutral,this.filtered)
  }
}
