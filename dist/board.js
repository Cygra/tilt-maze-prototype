import {steelBall} from './steel.js'
import {disk,stroke,outline,stock,lid,varnish,brassCatch,placeCatch} from './finish.js'
import {W,VIEW,joinery,railCuts,pose,sideRenderer} from './volume.js'
import {sizes} from './world.js'
import {winterArt} from './winter-art.js'
import {rulerMetrics,rulerArt,rulerShine} from './ruler-art.js'
import {rulerStars} from './ruler-stars.js'

const CX=W/2,CY=CX
const stops=(g,colors)=>{colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
function fill(c,p,color,dy=0) {
  c.save();c.translate(0,dy);c.fillStyle=color;c.fill(p);c.restore()
}
function random(n) {
  return ()=>{n=(Math.imul(n,1664525)+1013904223)>>>0;return n/4294967296}
}
function texture(c) {
  const tile=document.createElement('canvas')
  tile.width=tile.height=240
  const a=tile.getContext('2d'),image=a.createImageData(240,240),buf=image.data,rand=random(103)
  for(let i=0;i<buf.length;i+=4) {
    buf[i]=buf[i+1]=buf[i+2]=rand()>.55?255:0
    buf[i+3]=rand()*24
  }
  a.putImageData(image,0,0)
  return c.createPattern(tile,'repeat')
}
// Use a local walnut-like grain if the image cannot be decoded.
function wood() {
  const plank=document.createElement('canvas')
  const n=1024
  plank.width=plank.height=n
  const c=plank.getContext('2d'),img=c.createImageData(n,n),p=img.data,rnd=random(117)
  const lattice=Float32Array.from({length:65536},()=>rnd()*2-1)
  const at=(x,y)=>lattice[((y&255)<<8)+(x&255)]
  const ease=x=>x*x*(3-2*x)
  function noise(x,y){
    const a=Math.floor(x),b=Math.floor(y),u=ease(x-a),v=ease(y-b)
    return (at(a,b)*(1-u)+at(a+1,b)*u)*(1-v)+(at(a,b+1)*(1-u)+at(a+1,b+1)*u)*v
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const t=y+17*noise(x*.0021,y*.009)+3.3*noise(x*.005,y*.033)+.72*noise(x*.02,y*.096)
    const grain=noise(x*.0065,t*.31),bands=noise(x*.0028,t*.051)
    const pores=noise(x*.048,t*1.15)
    const ring=Math.pow(.5+.5*Math.sin(t*.67+1.3*grain),6)
    const k=grain*14+bands*21+pores*10+noise(x*.03,t*.15)*7-ring*24+(rnd()-.5)*17
    const i=4*(x+y*n)
    p[i]=126+1.09*k;p[i+1]=72+.91*k;p[i+2]=44+.65*k;p[i+3]=255
  }
  c.putImageData(img,0,0)
  return plank
}
function stamp(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  c.globalAlpha=.37
  const spark=new Path2D('M0 -15Q1.6 -2 11 0 Q1.6 2 0 15 Q-1.6 2 -11 0 Q-1.6 -2 0 -15Z')
  fill(c,spark,'#f1d79e')
  for(const [u,v] of [[-13,9],[12,-10]])disk(c,u,v,1.8,'#ffdc9a')
  c.restore()
}
function goal(c,x,y,s) {
  c.save();c.translate(x,y);c.scale(s,s)
  disk(c,0,1.3,36,'#10251d','#061d17',2)
  const brass=stops(c.createLinearGradient(-24,-26,27,25),['#683211','#ffe4a0','#b87525','#ffebb5','#efc469','#a7661e','#fff9d5','#9d5613'])
  disk(c,0,0,35,brass,'#3b1e0b',1.4)
  disk(c,0,0,32,null,'#804115',1.1)
  disk(c,0,0,28.6,stops(c.createLinearGradient(0,-28,0,28),['#020d0d','#061b1b','#103c36']),'#8b5224',1.7)
  disk(c,0,1.3,25.6,null,'rgba(0,0,0,.4)',3)
  c.restore()
}
function flag(c,x,y,s){
  c.save();c.translate(x,y);c.scale(s,s)
  c.translate(-6,-5)
  c.rotate(-.095)
  const stick=new Path2D('M0 9V-50')
  stroke(c,stick,'#0a2923',6.8,1.5)
  stroke(c,stick,'#ffda82',4)
  disk(c,0,-51,3.4,'#ffdc81','#805221',.8)
  function f(i,j) {return [i*8.1+1.5,-49+j*7.1+Math.sin(i*1.34)*-2.5+i*.6]}
  for(let j=0;j<3;j++)for(let i=0;i<4;i++){
    const p=new Path2D();p.moveTo(...f(i,j));p.lineTo(...f(i+1,j));p.lineTo(...f(i+1,j+1));p.lineTo(...f(i,j+1));p.closePath()
    const co=(i+j)%2?'#17312c':'#fff9df'
    fill(c,p,co);stroke(c,p,co,.9)
  }
  c.restore()
}
// The physics radius and wall widths are measured in cells. Derive their
// visible sizes with the exact same transform used for the board.
export function boardMetrics(g) {
  if(g.stage)return rulerMetrics(g)
  const extent=Math.max(...g.border.map(([x,y])=>Math.max(Math.abs(x),Math.abs(y))))
  const rim=g.rim || (g.level<2 ? 59:49)
  const scale=(W/2-16-rim)/extent
  return {rim,scale,diameter:2*g.radius*scale/W,cx:CX,cy:CY}
}
export class Painter {
  constructor(under,over,veneer) {
    this.c=under.getContext('2d')
    this.trim=document.getElementById('trim')
    this.f=document.getElementById('face').getContext('2d')
    this.b=over.getContext('2d')
    this.host=document.getElementById('board')
    for(const c of [this.c,this.f,this.b]){
      c.canvas.width=c.canvas.height=c===this.b?VIEW:W
      c.lineCap=c.lineJoin='round'
    }
    this.veneer=veneer
    this.noise=texture(this.c)
    this.tx=this.ty=0
    this.reduce=matchMedia('(prefers-reduced-motion:reduce)')
    const resize=()=>{
      this.measure()
      if(this.g)this.tilt(this.tx,this.ty,true)
    }
    if(window.ResizeObserver)new ResizeObserver(resize).observe(this.host)
    else window.addEventListener('resize',resize)
  }
  measure(){
    // The controller uses the visible width. The projection layers are square
    // and span the full height, even for the narrow ruler.
    const {width,height}=this.host.getBoundingClientRect()
    this.width=width
    this.span=height
  }
  tilt(x=0,y=0,force=false) {
    if(!this.g)return
    // Suppress sub-pixel sensor noise, but always settle back to exact neutral.
    if(!force&&Math.abs(x-this.tx)+Math.abs(y-this.ty)<.006 &&
      (x!==0||y!==0||(!this.tx&&!this.ty)))return
    this.tx=x;this.ty=y
    const view=this.view=pose(x,y,this.reduce.matches ? .3 : 1,this.ruler)
    this.c.canvas.style.transform=view.layer(0,this.span)
    if(!this.trim.hidden)this.trim.style.transform=this.c.canvas.style.transform
    this.f.canvas.style.transform=view.layer(this.height,this.span)
    if(force||Math.abs(x-this.shineX)+Math.abs(y-this.shineY)>.045){
      this.shineX=x;this.shineY=y
      const shine=this.ruler?rulerShine:varnish
      shine(this.f,this.lid,x,y)
    }
    if(!this.ruler)this.sides(this.bands,view)
    this.moved=true
    if(force&&this.last)this.ball(this.last,this.sink)
  }
  board(g) {
    this.g=g;this.last=null
    const c=this.c,f=this.f
    this.ruler=!!g.stage
    // Crop the unused sides of the ruler's stationary print layer to give
    // the millimetre ticks double resolution without a full 2x square.
    const h=this.ruler?W*2:W
    if(c.canvas.height!==h){
      c.canvas.height=h
      c.lineCap=c.lineJoin='round'
      if(this.ruler)c.setTransform(2,0,0,2,-W/2,0)
    }
    c.clearRect(0,0,W,W)
    f.clearRect(0,0,W,W)
    const {rim,scale:k,cx,cy}=boardMetrics(g)
    this.k=k
    const unit=this.unit=([x,y])=>[x*k+cx,y*k+cy]
    this.stars=g.stars.length?rulerStars(g,unit,k):null
    this.nextFrame=Infinity
    const border=g.border.map(unit), w=g.wr*k
    const rails=railCuts(g,unit)
    const path=new Path2D()
    for (const wall of rails) {
      path.moveTo(...wall.a);path.lineTo(...wall.b)
    }
    const kind=sizes[g.level].kind, art=winterArt[kind]
    this.trim.hidden=!art
    if(art||this.ruler)this.host.dataset.kind=kind
    else delete this.host.dataset.kind
    this.measure()
    if(this.ruler){
      this.height=k*.28
      this.lid=rulerArt(c,g,unit,path,w,this.noise)
      this.steel=steelBall(this.lid,c.canvas,this.height,w,g.radius*k)
      this.tilt(0,0,true)
      return
    }
    if(!this.stock){
      this.stock=stock(this.veneer?.naturalWidth ? this.veneer : wood())
      this.catchPlate=brassCatch()
      this.sides=sideRenderer(document.getElementById('solid'),this.stock.grain)
    }
    this.height=Math.max(10,k*.165)
    const bed=outline(border,0,22)
    this.front=Math.max(...border.map(p=>p[1]))+rim
    this.bands=joinery(g,border,unit,rim,w,this.height,rails)
    if(art){
      // Scarf, star and tassel project past the case. Give them extra room
      // without changing the scale used by the marble or its reflections.
      this.trim.width=this.trim.height=W*1.2
      const t=this.trim.getContext('2d')
      t.translate(W*.6,border[0][1]+W*.1)
      t.scale(k,k)
      t.lineCap=t.lineJoin='round'
      art.trim(t)
    }
    c.save()
    c.clip(bed)
    if(art){
      c.save()
      c.translate(CX,border[0][1])
      c.scale(k,k)
      art.face(c)
      c.restore()
    }else{
      fill(c,bed,stops(c.createRadialGradient(395,320,48,CX,CY,735),['#245d51','#194d44','#103c34','#0a2e27']))
    }
    c.globalAlpha=art ? .58 : 1
    c.fillStyle=this.noise;c.fillRect(0,0,W,W)
    c.globalAlpha=1
    if(art){
      disk(c,...unit(g.start),k*.31,'#07101c66','#ffe8a9ae',2.5)
      c.shadowColor='#160b0be6'
      c.shadowBlur=k*.15
      c.shadowOffsetY=k*.085
      c.shadowOffsetX=k*.045
      for(const p of [path,bed]){
        stroke(c,p,'#261612',2*w+1)
        c.save()
        c.shadowBlur=k*.043
        c.shadowOffsetY=k*.024
        c.shadowOffsetX=0
        stroke(c,p,'#341d11',2*w)
        c.restore()
      }
    }else{
      this.classicBed(unit,k,w,path,bed)
    }
    c.restore()
    goal(c,...unit(g.end),k/110)
    this.lid=lid(this.stock,rails,border,rim,w,bed,art?kind:null)
    this.steel=steelBall(this.lid,c.canvas,this.height,w,g.radius*k)
    this.tilt(0,0,true)
  }
  classicBed(unit,k,w,path,bed) {
    const g=this.g,c=this.c
    const indices=g.level===0 ? [13,29,4] : g.links.map((l,i)=>l.length===1?i:-1).filter(i=>i>1&&i<g.links.length-2)
    const selected=[]
    for(const i of indices){
      const [x,y]=unit(g.centers[i])
      if(selected.some(([u,v])=>Math.hypot(x-u,y-v)<k*1.8))continue
      stamp(c,x,y,k/143)
      selected.push([x,y])
      if(selected.length>=(g.level===0?3:4))break
    }
    const [sx,sy]=unit(g.start)
    disk(c,sx,sy,k*.303,'rgba(5,32,26,.12)','rgba(243,211,132,.33)',2.5)
    if(!g.level)for(let i=0;i<3;i++)disk(c,sx+(.49+i*.2)*k,sy,k*(.042-i*.008),['#ffe3a3bf','#ffe3a38a','#ffe3a35c'][i])
    // Recessed pocket shadows are baked once per course, including the
    // contact area on both sides of each timber rail.
    for (const p of [path,bed]){
      c.shadowColor='#03140fcb';c.shadowBlur=this.height*.76;c.shadowOffsetY=this.height*.47;c.shadowOffsetX=this.height*.25
      stroke(c,p,'#111b17',2*w+1)
      c.shadowColor='#020605e0';c.shadowBlur=this.height*.36;c.shadowOffsetY=this.height*.22;c.shadowOffsetX=this.height*.13
      stroke(c,p,'#24170c',2*w)
    }
  }
  ball(v,sink=0) {
    const c=this.b,g=this.g,k=this.k
    this.last=v;this.sink=sink;this.moved=false
    c.clearRect(0,0,VIEW,VIEW)
    if(!g.rim&&!this.ruler)placeCatch(c,this.catchPlate,this.view,this.front,this.bands.depth)
    const [cx,cy]=this.unit([v.x,v.y])
    const radius=g.radius*k*(1-sink)
    const [x,y,scale]=this.view.project(cx,cy,radius)
    const r=radius*scale
    if(r>1){
      // Cast the soft shadow onto the felt and anchor the dark core beneath
      // the ball. Offsets are in the same world space as the reflected light.
      const [sx,sy]=this.view.project(cx,cy,0)
      const [dx,dy]=this.view.project(cx+radius*.37,cy+radius*.42,0)
      c.save()
      c.translate(dx,dy);c.scale(1,Math.cos(this.view.pitch))
      const shadow=stops(c.createRadialGradient(0,0,0,0,0,r*1.39),['#000c','#0009','#0004','#0000'])
      disk(c,0,0,r*1.39,shadow);c.restore()
      disk(c,sx,sy,r*1.12,stops(c.createRadialGradient(sx,sy,0,sx,sy,r*1.12),['#000f','#000b','#0006','#0000']))
      disk(c,x,y,r+(this.ruler?1.9:.9),'#030810c0')
      this.steel(c,this.view,cx,cy,radius,x,y,r,v)
    }
    if(this.stars)this.nextFrame=this.stars(c,this.view,v,this.reduce.matches)
    if(!this.ruler){
      const [fx,fy,fs]=this.view.project(...this.unit(g.end),0)
      flag(c,fx,fy,fs*k/110)
    }
  }
}
