// The public build runs in an opaque-origin iframe. No direct parent access
// or browser storage is needed. Only accept protocol messages from the host.
export const embedded=window.parent!==window
export function send(type,fields={}){
  if(embedded)parent.postMessage({__g:1,type,...fields},'*')
}
let storage=Object.create(null)
if(embedded){
  try{
    const data=JSON.parse(window.name||'{}').feedStore
    if(data&&typeof data==='object')Object.assign(storage,data)
  }catch{}
}
export function load(key){return storage['tilt-maze.v1.'+key]}
export function save(key,value){
  storage['tilt-maze.v1.'+key]=String(value)
  send('store',{data:storage})
}

// The host has already rotated gravity into screen axes. Its Y points up
// and Z out of the display. Motion uses down and into the display.
export const driver=embedded?{
  start(sample,fail){
    this.sample=sample
    this.fail=fail
    send('motion',{action:'start',hz:60})
  },
  stop(){
    this.sample=this.fail=null
    send('motion',{action:'stop'})
  },
  receive(m){
    if(!this.sample)return
    if(m.type==='motion.status'&&m.ok===false){
      const reason=m.permission||m.reason
      if(reason!=='cancelled')this.fail(['disabled','denied'].includes(reason)?reason:'missing')
    }
    if(m.type!=='motion')return
    const {gx,gy,gz}=m.sample||{}
    if(![gx,gy,gz].every(Number.isFinite))return
    const n=Math.hypot(gx,gy,gz)
    if(n>.01)this.sample([gx/n,-gy/n,-gz/n])
  }
}:null

export function listen(receive){
  if(!embedded)return
  window.addEventListener('message',e=>{
    if(e.source!==parent||e.data?.__h!==1)return
    const m=e.data
    if(m.safe){
      for(const name of ['top','right','bottom']){
        document.documentElement.style.setProperty('--safe-'+name,Math.max(0,Number(m.safe[name])||0)+'px')
      }
    }
    if(m.type==='motion'||m.type==='motion.status')driver.receive(m)
    else receive(m)
  })
}
