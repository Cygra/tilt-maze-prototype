const PI=Math.PI,T=2*PI
const W=1100, CX=W/2,CY=CX-9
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
function wood(c) {
  const plank=document.createElement('canvas')
  plank.width=plank.height=W
  const a=plank.getContext('2d'),rnd=random(22)
  a.fillStyle=stops(a.createLinearGradient(0,0,140,W),['#ffdf9f','#f6c17e','#f8ca84','#f1b46b'])
  a.fillRect(0,0,W,W)
  for(let i=0;i<740;i++){
    const y=rnd()*W, x=rnd()*W-300, len=rnd()*930+35, depth=rnd()*5+1
    const h=(rnd()-.48)*16
    a.beginPath();a.moveTo(x,y)
    a.bezierCurveTo(x+len*.23,y+h,x+len*.52,y-h,x+len,y+h*.4)
    a.bezierCurveTo(x+len*.52,y-h-depth,x+len*.23,y+h+depth*1.6,x,y)
    a.fillStyle=rnd()>.47?'rgba(158,72,15,.098)':'rgba(255,248,182,.23)'
    a.fill()
  }
  return c.createPattern(plank,'repeat')
}
function polygon(points,pad,round) {
  const p=new Path2D(),n=points.length
  const r=points.map(([x,y],i)=>{
    const [u,v]=points[(i+n-1)%n],[a,b]=points[(i+1)%n]
    const l=Math.hypot(u-x,v-y),h=Math.hypot(a-x,b-y)
    const dx=(y-v)/l+(b-y)/h,dy=(u-x)/l+(x-a)/h
    const factor=2*pad/(dx*dx+dy*dy)
    return [x+factor*dx,y+factor*dy]
  })
  p.moveTo((r[0][0]+r[n-1][0])*.5,(r[0][1]+r[n-1][1])*.5)
  for(let i=0;i<n;i++)p.arcTo(...r[i],...r[(i+1)%n],round)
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
function stamp(c,x,y,s,type) {
  const art=[
    'M-22 14 L-5 -14 L13 14 Z M4 0 L11 -10 L25 14 L12 14 M-13 -1 L-8 0 L-5 4 L-1 0 L3 -1',
    'M-8 -20 L-18 -3 H-13 L-22 10 H6 L-3 -3 H2 Z M-8 10 V18 M7 12 H22 L15 2 H19 L12 -10 L6 0 M12 12 V18',
    'M-16 17 Q0 10 6 -16 M-6 8 Q-25 8 -19 -11 Q-5 -8 -6 8 M-4 6 Q6 -8 20 1 Q14 15 -4 6 M3 -8 Q2 -23 18 -22 Q18 -8 3 -8'
  ]
  c.save();c.translate(x,y);c.scale(s,s)
  c.globalAlpha=.23
  stroke(c,new Path2D(art[type]),'#9ad8ae',3.2)
  if(type===0)disk(c,8,-16,3.4,'#9ad8ae')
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
    this.b=over.getContext('2d')
    for(const c of [this.c,this.b]){
      c.canvas.width=W;c.canvas.height=W
      c.lineCap=c.lineJoin='round'
    }
    this.wood=wood(this.c)
    this.noise=texture(this.c)
  }
  board(g) {
    this.g=g
    const c=this.c
    c.clearRect(0,0,W,W)
    const {rim,scale:k}=boardMetrics(g)
    this.k=k
    const unit=this.unit=([x,y])=>[x*k+CX,y*k+CY]
    const border=g.border.map(unit), w=g.wr*k,depth=w*.68
    const outer=polygon(border,rim,rim+20),bed=polygon(border,0,22)
    // Laminated outside rim and recessed felt tray.
    fill(c,outer,'#703914',19)
    fill(c,outer,'#985124',16)
    fill(c,outer,'#b26832',12)
    fill(c,outer,'#c67c3c',6)
    fill(c,outer,'#fce3a3')
    fill(c,bed,stops(c.createRadialGradient(435,420,90,CX,CY,708),['#24695d','#1b6155','#115347','#094638']))
    c.save();c.clip(bed)
    c.fillStyle=this.noise;c.fillRect(0,0,W,W)
    for(const a of g.centers) {
      const [x,y]=unit(a)
      for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
        disk(c,x+i*k/3,y+j*k/3,k*.011,'rgba(198,239,192,.105)')
    }
    const indices=g.level===0 ? [13,29,4] : g.links.map((l,i)=>l.length===1?i:-1).filter(i=>i>1&&i<g.links.length-2)
    const selected=[]
    for(const i of indices){
      const [x,y]=unit(g.centers[i])
      if(selected.some(([u,v])=>Math.hypot(x-u,y-v)<k*1.8))continue
      stamp(c,x,y,k/143,selected.length%3)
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
    // Contact shadows stay fixed while the ball rolls over the baize.
    c.shadowColor='#001e20dc';c.shadowBlur=w*.89;c.shadowOffsetY=depth*.83;c.shadowOffsetX=w*.18
    stroke(c,bed,'#032924',2*w+1.5,depth)
    stroke(c,path,'#032924',2*w+1.5,depth)
    c.shadowBlur=0;c.shadowColor='transparent';c.shadowOffsetX=c.shadowOffsetY=0
    for (const p of [path,bed]) {
      stroke(c,p,'#62310f',w*2+.5,depth+1)
      stroke(c,p,'#9c5626',w*2,depth)
      stroke(c,p,'#c57a3d',w*2,depth*.69)
      stroke(c,p,'#d48e4a',w*2,depth*.3)
      stroke(c,p,'#d59953',w*2+.25)
      stroke(c,p,'#fff4c4',w*2-.5,-1.2)
      stroke(c,p,this.wood,2*w-3.5)
      stroke(c,p,'rgba(255,235,182,.55)',2*w-4.2,-.3)
      stroke(c,p,this.noise,2*w-3.7)
    }
    c.restore()
    const frame=new Path2D(outer)
    frame.addPath(polygon(border,-w,Math.max(6,22-w)))
    c.save();c.clip(frame,'evenodd')
    c.fillStyle=this.wood;c.fillRect(0,0,W,W)
    c.fillStyle=this.noise;c.fillRect(0,0,W,W)
    stroke(c,outer,'#bc733a',7)
    stroke(c,polygon(border,rim-5,rim+15),'#ffe9ac',4)
    stroke(c,polygon(border,rim-10,rim+10),'#ffe7a344',5)
    const inset=polygon(border,-w,Math.max(6,22-w))
    stroke(c,inset,'#ffe4a3',7)
    stroke(c,polygon(border,5-w,Math.max(11,27-w)),'#b56d3045',1.6)
    c.restore()
    for(const [x,y] of border) {
      const dx=x-CX,dy=y-CY,dist=Math.hypot(dx,dy)
      const off=(rim-w)*.52
      fastener(c,x+off*dx/dist,y+off*dy/dist,Math.min(11.7,(w+rim)*.207),dx*dy>0?-.82:.7)
    }
    goal(c,...unit(g.end),k/110)
  }
  ball(v,sink=0) {
    const c=this.b,g=this.g,k=this.k
    c.clearRect(0,0,W,W)
    const [x,y]=this.unit([v.x,v.y]),r=g.radius*k*(1-sink)
    if(r>1){
      c.save();c.translate(x,y);c.scale(r/40,r/40)
      c.shadowColor='#001714ed';c.shadowBlur=k*.059;c.shadowOffsetY=k*.037;c.shadowOffsetX=k*.015
      disk(c,1.3,4,39,'#06231c')
      c.shadowColor='transparent'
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
    flag(c,...this.unit(g.end),k/110)
  }
}
