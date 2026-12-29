import {pose,W,VIEW} from '../dist/volume.js'
import {rulerMetrics} from '../dist/ruler-art.js'
import {rulerStars} from '../dist/ruler-stars.js'
import {steelBall} from '../dist/steel.js'

const textures=new Map()
export function texture(stage){
  const old=textures.get(stage)
  if(!old||old.complete&&!old.naturalWidth){
    const img=new Image()
    img.crossOrigin='anonymous'
    img.src='ruler-'+stage+'.webp'
    textures.set(stage,img)
  }
  return textures.get(stage)
}
export class Painter{
  constructor(tray,marble){
    this.tray=tray
    this.host=document.getElementById('board')
    this.sheet=document.getElementById('paper')
    this.glint=document.getElementById('glint')
    this.marble=marble
    this.fx=document.getElementById('face')
    this.reduce=matchMedia('(prefers-reduced-motion:reduce)')
    this.tx=this.ty=0
    this.c=tray.getContext('2d',{willReadFrequently:true})
    this.b=marble.getContext('2d',{willReadFrequently:true})
    this.f=this.fx.getContext('2d',{willReadFrequently:true})
    tray.width=640;tray.height=1260
    marble.width=marble.height=92
    this.fx.width=550;this.fx.height=1100
    this.f.setTransform(1,0,0,1,-(VIEW-550)/2,-(VIEW-1100)/2)
    const observer=new ResizeObserver(()=>this.measure())
    observer.observe(this.host)
    observer.observe(this.host.parentElement)
    observer.observe(document.getElementById('scene'))
  }
  measure(){
    const box=this.host.getBoundingClientRect()
    this.width=box.width;this.span=box.height
    this.paper()
    if(!this.game)return
    this.tilt(this.tx,this.ty,true)
    if(this.last)this.ball(this.last,this.sink)
  }
  // Draw the stationary graph paper only on resize. One opaque surface
  // avoids compositing several full-screen gradients behind a moving ruler.
  paper(){
    const el=document.getElementById('dust')
    const w=el.clientWidth,h=el.clientHeight
    const key=[w,h].join(',')
    if(this.paperKey===key||!w||!h)return
    this.paperKey=key
    el.width=w;el.height=h
    const c=el.getContext('2d',{alpha:false,willReadFrequently:true})
    const g=c.createLinearGradient(0,0,w,h)
    g.addColorStop(0,'#f5fbff');g.addColorStop(1,'#dcebf4')
    c.fillStyle=g;c.fillRect(0,0,w,h)
    c.fillStyle='#5a9ac21c'
    for(let x=0;x<w;x+=22)c.fillRect(x,0,1,h)
    for(let y=0;y<h;y+=22)c.fillRect(0,y,w,1)
  }
  board(game){
    this.game=game;this.last=null;this.steel=null
    const {cx,cy,scale}=rulerMetrics(game)
    this.k=scale
    this.unit=([x,y])=>[cx+x*scale,cy+y*scale]
    this.stars=game.stars.length?rulerStars(game,this.unit,scale):null
    this.fx.hidden=!this.stars;this.nextFrame=Infinity
    this.measure()
    const img=texture(game.stage)
    const draw=()=>{
      if(game!==this.game)return
      // Paint the real silhouette and its cast shadow into a single
      // padded surface once per level. The whole surface follows the tilt.
      const c=this.c
      c.clearRect(0,0,this.tray.width,this.tray.height)
      c.save()
      c.shadowColor='#063a6066';c.shadowBlur=24;c.shadowOffsetX=10;c.shadowOffsetY=18
      c.drawImage(img,45,80)
      c.restore()
      // The clear lid and print are already fused in the baked WebP.
      const clear=document.createElement('canvas')
      this.steel=steelBall(clear,img,scale*.28,scale*game.wr,scale*game.radius)
      if(this.last)this.ball(this.last,this.sink)
    }
    if(img.naturalWidth)draw()
    else img.addEventListener('load',draw,{once:true})
  }
  tilt(x,y,force=false,dt=1/60){
    // A small amount of damping on the camera only. A keypress or a quick
    // release must not jump the entire playing surface between two angles.
    if(!force){
      const f=Math.exp(-dt/.048)
      if((Math.abs(this.tx-x)+Math.abs(this.ty-y))*f>.008){
        x+=(this.tx-x)*f
        y+=(this.ty-y)*f
      }
    }
    if(!force&&Math.abs(x-this.tx)+Math.abs(y-this.ty)<.002&&(x||y||(!this.tx&&!this.ty)))return
    this.tx=x;this.ty=y;this.moved=true
    // Keep print, sockets and marble in one perspective. Amplify gentle
    // tilts visually without changing the values sent to the physics solver.
    const amount=this.reduce.matches?.55:2.4*(1+.4*(1-Math.hypot(x,y)))
    this.view=pose(x,y,amount,true,2100)
    this.sheet.style.transform=this.view.layer(0,this.span)
    // The window reflection travels with the lid, without repainting the print.
    const slide=(.43*x+.62*y)*(this.reduce.matches?.3:1)
    this.glint.style.transform='translate3d(0,'+slide*100+'%,1px)'
  }
  ball(ball,sink=0){
    this.last=ball;this.sink=sink;this.moved=false
    const [cx,cy]=this.unit([ball.x,ball.y])
    const r=this.game.radius*this.k*(1-sink)
    const [px,py,s]=this.view.project(cx,cy,r)
    const size=r*s,scale=this.span/W
    const x=(px-VIEW/2-46)*scale,y=(py-VIEW/2-46)*scale
    this.marble.style.transform='translate3d('+x+'px,'+y+'px,0)'
    const c=this.b
    c.clearRect(0,0,92,92)
    if(size>1){
      const grad=c.createRadialGradient(51,53,0,51,53,size*1.5)
      grad.addColorStop(0,'#01233bed');grad.addColorStop(.66,'#00101cb0');grad.addColorStop(1,'#06283600')
      c.fillStyle=grad;c.fillRect(0,0,92,92)
      c.fillStyle='#03121ccc';c.beginPath();c.arc(46,46,size+1.9,0,Math.PI*2);c.fill()
      this.steel?.(c,this.view,cx,cy,r,46,46,size,ball)
    }
    if(this.stars){
      this.f.clearRect(0,0,VIEW,VIEW)
      this.nextFrame=this.stars(this.f,this.view,ball,this.reduce.matches)
    }
  }
}
