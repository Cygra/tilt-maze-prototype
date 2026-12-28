// A browser can keep audio suspended until the first tap or key press.
// Decode each clip once, and discard pending sounds when gameplay stops.
export class Sound {
  constructor(enabled) {
    this.enabled=enabled
    this.active=new Map()
    this.clips=new Map()
  }

  unlock() {
    if(!this.enabled)return
    try {
      const Context=window.AudioContext||window.webkitAudioContext
      if(!Context)return
      if(!this.context){
        this.context=new Context()
        for(const name of ['ready','wall','hole','select'])this.load(name)
      }
      if(this.context.state!=='running')this.context.resume().catch(()=>{})
    } catch { /* Gameplay remains available without Web Audio. */ }
  }

  load(name) {
    const clip=fetch(new URL('./sounds/'+name+'.wav',import.meta.url))
      .then(response=>{
        if(!response.ok)throw new Error(response.statusText)
        return response.arrayBuffer()
      })
      .then(bytes=>this.context.decodeAudioData(bytes))
      .catch(()=>{this.clips.delete(name)})
    this.clips.set(name,clip)
    return clip
  }

  async play(name,volume=1,rate=1) {
    const ctx=this.context
    if(!this.enabled || !ctx)return
    this.active.get(name)?.source?.stop()
    const clip={}
    this.active.set(name,clip)
    const buffer=await (this.clips.get(name) || this.load(name))
    if(this.active.get(name)!==clip)return
    if(!buffer || ctx.state!=='running'){
      this.active.delete(name)
      return
    }
    const source=clip.source=ctx.createBufferSource()
    const gain=ctx.createGain()
    gain.gain.value=volume
    source.buffer=buffer
    source.playbackRate.value=rate
    source.connect(gain).connect(ctx.destination)
    source.onended=()=>{
      if(this.active.get(name)===clip)this.active.delete(name)
    }
    source.start()
  }

  hit(impact) {
    const strength=Math.min(1,impact/5)
    this.play('wall',.26+.72*strength,.90+.23*strength)
  }

  stop() {
    for(const clip of this.active.values())clip.source?.stop()
    this.active.clear()
  }
}
