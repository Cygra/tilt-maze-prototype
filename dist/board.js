import {W,VIEW,contour,joinery,pose,sideRenderer} from './volume.js'
const PI=Math.PI,T=2*PI
const CX=W/2,CY=CX
const stops=(g,colors)=>{colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));return g}
function disk(c,x,y,r,color,border,w=1){
  c.beginPath();c.arc(x,y,r,0,T)
  if(color){c.fillStyle=color;c.fill()}
  if(border){c.strokeStyle=border;c.lineWidth=w;c.stroke()}
}
function stroke(c,p,color,w,dy=0) {
  c.save();c.translate(0,dy);c.lineWidth=w;c.strokeStyle=color;c.stroke(p);c.restore()
}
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
// Growth rings and long fibres are generated once, then shared across the
// face, the raised rails and the extruded case. A power-of-two tile allows
// repeat wrapping on WebGL 1 as well as mip filtering on narrow side faces.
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
    p[i]=217+.73*k;p[i+1]=148+k;p[i+2]=81+.91*k;p[i+3]=255
  }
  c.putImageData(img,0,0)
  return plank
}
function polygon(points,pad,round) {
  const p=new Path2D()
  contour(points,pad,round).forEach(([x,y],i)=> i?p.lineTo(x,y):p.moveTo(x,y))
  p.closePath()
  return p
}
function fastener(c,x,y,r,angle){
  c.save();c.translate(x,y)
  disk(c,0,1,r+2,'#ae622d','#ffe0a0',2)
  disk(c,0,0,r,stops(c.createLinearGradient(0,-r,0,r),['#fff2bd','#e9b669','#a55727']),'#965529',1.7)
  disk(c,-.3,-1,r*.78,stops(c.createLinearGradient(0,-r,0,r),['#fbe7b0','#d49952']))
  c.rotate(angle)
  const path=new Path2D();path.moveTo(-r*.58,0);path.lineTo(r*.58,0)
  stroke(c,path,'#ffdc90',r*.31,1.7);stroke(c,path,'#935726',r*.29)
  c.restore()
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
  disk(c,0,1.3,36,'#113d34','#092e28',2)
  disk(c,0,0,34,stops(c.createLinearGradient(0,-34,0,34),['#ffdc79','#ffe6a1','#c98131']))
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
  const extent=Math.max(...g.border.map(p=>p[0]))
  const rim=g.level<2 ? 43:36
  const scale=(W/2-16-rim)/extent
  return {rim,scale,diameter:2*g.radius*scale/W}
}
export class Painter {
  constructor(under,over) {
    this.c=under.getContext('2d')
    this.f=document.getElementById('face').getContext('2d')
    this.b=over.getContext('2d')
    this.host=document.getElementById('board')
    for(const c of [this.c,this.f,this.b]){
      c.canvas.width=c.canvas.height=c===this.b?VIEW:W
      c.lineCap=c.lineJoin='round'
    }
    this.wood=wood()
    this.noise=texture(this.c)
    this.sides=sideRenderer(document.getElementById('solid'),this.wood)
    this.tx=this.ty=0
    this.width=this.host.getBoundingClientRect().width
    this.reduce=matchMedia('(prefers-reduced-motion:reduce)')
    const resize=()=>{
      this.width=this.host.getBoundingClientRect().width
      if(this.g)this.tilt(this.tx,this.ty,true)
    }
    if(window.ResizeObserver)new ResizeObserver(resize).observe(this.host)
    else window.addEventListener('resize',resize)
  }
  tilt(x=0,y=0,force=false) {
    if(!this.g)return
    // Suppress sub-pixel sensor noise, but always settle back to exact neutral.
    if(!force&&Math.abs(x-this.tx)+Math.abs(y-this.ty)<.006 &&
      (x!==0||y!==0||(!this.tx&&!this.ty)))return
    this.tx=x;this.ty=y
    const view=this.view=pose(x,y,this.reduce.matches ? .3 : 1)
    this.c.canvas.style.transform=view.layer(0,this.width)
    this.f.canvas.style.transform=view.layer(this.height,this.width)
    this.sides(this.bands,view)
    this.moved=true
    if(force&&this.last)this.ball(this.last,this.sink)
  }
  board(g) {
    this.g=g;this.last=null
    const c=this.c,f=this.f
    c.clearRect(0,0,W,W)
    f.clearRect(0,0,W,W)
    const {rim,scale:k}=boardMetrics(g)
    this.k=k
    const unit=this.unit=([x,y])=>[x*k+CX,y*k+CY]
    const border=g.border.map(unit), w=g.wr*k
    this.height=Math.max(10,k*.165)
    const outer=polygon(border,rim-2,rim+18),bed=polygon(border,0,22)
    const inner=polygon(border,-w,Math.max(6,22-w))
    this.bands=joinery(g,border,unit,rim,w,this.height)
    fill(c,bed,stops(c.createRadialGradient(395,320,48,CX,CY,735),['#20594e','#184b44','#103936','#0c2f2e']))
    c.save();c.clip(bed)
    c.fillStyle=this.noise;c.fillRect(0,0,W,W)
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
    const path=new Path2D()
    for (const wall of g.walls) {
      path.moveTo(...unit(wall.a));path.lineTo(...unit(wall.b))
    }
    // Recessed pocket shadows are baked once per course, including the
    // contact area on both sides of each timber rail.
    for (const p of [path,bed]){
      c.shadowColor='#031817dc';c.shadowBlur=w*1.25;c.shadowOffsetY=w*.58;c.shadowOffsetX=w*.31
      stroke(c,p,'#111b17',2*w+1)
      c.shadowColor='#040b0adc';c.shadowBlur=w*.42;c.shadowOffsetY=w*.27;c.shadowOffsetX=w*.1
      stroke(c,p,'#24170c',2*w)
    }
    c.restore()
    goal(c,...unit(g.end),k/110)
    const oak=f.createPattern(this.wood,'repeat')
    const glint=stops(f.createLinearGradient(0,0,W,W),['#fff3bf80','#ef9c4d14','#71381038'])
    const frame=new Path2D(outer);frame.addPath(inner)
    // Rails have a lighter maple face so even the last course reads easily.
    f.save();f.clip(bed)
    stroke(f,path,'#ad5e25',2*w+.5)
    stroke(f,path,'#ffe2a1',2*w-.5,-.85)
    stroke(f,path,oak,2*w-3)
    stroke(f,path,'#ffe0a780',2*w-3)
    stroke(f,path,glint,2*w-3)
    stroke(f,path,this.noise,2*w-3)
    f.restore()
    f.save();f.clip(frame,'evenodd')
    f.fillStyle=oak;f.fillRect(0,0,W,W)
    // Mitred frame. Turn the grain parallel to each board edge.
    for(let i=0;i<border.length;i++) {
      const [x,y]=border[i],[a,b]=border[(i+1)%border.length]
      const q=new Path2D()
      q.moveTo(CX,CY);q.lineTo(2*x-CX,2*y-CY);q.lineTo(2*a-CX,2*b-CY);q.closePath()
      f.save();f.clip(q);f.translate(x,y);f.rotate(Math.atan2(b-y,a-x));f.fillRect(-2*rim,-2*rim,W+rim*3,4*rim)
      f.restore()
      const seam=new Path2D();seam.moveTo(CX,CY);seam.lineTo(2*x-CX,2*y-CY)
      stroke(f,seam,'#53200599',1.35)
    }
    f.fillStyle=glint;f.fillRect(0,0,W,W)
    f.fillStyle=this.noise;f.fillRect(0,0,W,W)
    stroke(f,outer,'#9d5626',7)
    stroke(f,polygon(border,rim-6,rim+14),'#ffdc9299',4)
    stroke(f,polygon(border,rim-11,rim+9),'#582506a1',2.6)
    stroke(f,polygon(border,rim-12.8,rim+7.2),'#ffe4a1db',1.5)
    stroke(f,inner,'#9b4f1b',5)
    stroke(f,polygon(border,3-w,Math.max(9,25-w)),'#ffdc8a',2)
    stroke(f,polygon(border,8-w,Math.max(14,30-w)),'#76330677',2.4)
    f.restore()
    for(const [x,y] of border) {
      const dx=x-CX,dy=y-CY,dist=Math.hypot(dx,dy),off=(rim-w)*.49
      fastener(f,x+off*dx/dist,y+off*dy/dist,Math.min(12.2,(w+rim)*.218),dx*dy>0?-.82:.7)
    }
    this.tilt(0,0,true)
  }
  ball(v,sink=0) {
    const c=this.b,g=this.g,k=this.k
    this.last=v;this.sink=sink;this.moved=false
    c.clearRect(0,0,VIEW,VIEW)
    const [cx,cy]=this.unit([v.x,v.y])
    const radius=g.radius*k*(1-sink)
    const [x,y,scale]=this.view.project(cx,cy,radius)
    const r=radius*scale
    if(r>1){
      const [sx,sy]=this.view.project(cx,cy,0)
      c.save();c.translate(sx+r*.09,sy+r*.045);c.scale(1,.88)
      const shadow=stops(c.createRadialGradient(0,0,0,0,0,r*1.37),['#000f','#000a','#0007','#0000'])
      disk(c,0,0,r*1.37,shadow);c.restore()
      c.save();c.translate(x,y);c.scale(r/40,r/40)
      disk(c,0,0,40,stops(c.createRadialGradient(-14,-18,2,-2,-2,42),['#ffc4a0','#ff7057','#ff4635','#ec271d','#bb1010','#7e100d']),'#6a190f',.9)
      disk(c,-1,-1,38,null,'#ff8e6640',1.7)
      c.save();c.rotate(v.angle)
      disk(c,18,6,6,'rgba(253,119,79,.16)')
      disk(c,24,10,2.6,'rgba(255,169,103,.19)')
      c.restore()
      c.beginPath();c.ellipse(-13,-20,10,5.7,-.58,0,T);c.fillStyle='#fff5d9';c.fill()
      disk(c,-24,-10,3.1,'#ffdda8')
      c.beginPath();c.arc(-1,0,34,.2,1.47);c.lineWidth=2.8;c.strokeStyle='#ff7e5669';c.stroke()
      c.restore()
    }
    const [fx,fy,fs]=this.view.project(...this.unit(g.end),0)
    flag(c,fx,fy,fs*k/110)
  }
}
