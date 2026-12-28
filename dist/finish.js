import {W,contour} from './volume.js'

const tau=Math.PI*2
function surface(w,h=w){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  return c.getContext('2d')
}
function grad(g,colors){
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function line(c,p,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.stroke(p)
}
function dot(c,r,color){
  c.beginPath();c.arc(0,0,r,0,tau);c.fillStyle=color;c.fill()
}
export function disk(c,x,y,r,color,border,w=1){
  c.beginPath();c.arc(x,y,r,0,tau)
  if(color){c.fillStyle=color;c.fill()}
  if(border){c.strokeStyle=border;c.lineWidth=w;c.stroke()}
}
export function stroke(c,p,color,w,dy=0) {
  c.save();c.translate(0,dy);c.lineWidth=w;c.strokeStyle=color;c.stroke(p);c.restore()
}
export function outline(points,pad,radius){
  const p=new Path2D()
  contour(points,pad,radius).forEach(([x,y],i)=>i?p.lineTo(x,y):p.moveTo(x,y))
  p.closePath()
  return p
}
export function stock(image){
  // Three grades of the same timber: oiled heartwood, light rails and a
  // power-of-two, single-channel grain texture for the side-face renderer.
  const n=1024
  const rich=surface(n),light=surface(n),side=surface(n)
  rich.drawImage(image,0,0,n,n)
  const walnut=rich.getImageData(0,0,n,n),rails=light.createImageData(n,n),relief=side.createImageData(n,n)
  const a=walnut.data,b=rails.data,c=relief.data
  for(let i=0;i<a.length;i+=4){
    const tone=.55*a[i]+.38*a[i+1]+.07*a[i+2]-95
    b[i]=213+tone*.72;b[i+1]=155+tone*.85;b[i+2]=94+tone*.76;b[i+3]=255
    c[i]=c[i+1]=c[i+2]=151+1.52*tone;c[i+3]=255
    a[i]=a[i]*1.1+16;a[i+1]=a[i+1]*1.18+12;a[i+2]=a[i+2]*1.23+9
  }
  rich.putImageData(walnut,0,0)
  light.putImageData(rails,0,0)
  side.putImageData(relief,0,0)
  return {heart:rich.canvas,rail:light.canvas,grain:side.canvas}
}

// A round-over is applied to the outline of the whole milled surface, not
// each individual line. Inside elbows stay smooth, without duplicate caps.
function roundOver(c,lip,h) {
  const w=W,n=w*w,im=c.getImageData(0,0,w,w),p=im.data
  // A short distance transform produces a normal for each bevel texel.
  const d=new Float32Array(n)
  for(let i=w;i<n-w;i++) {
    if(!p[4*i+3])continue
    d[i]=Math.min(1+d[i-1],1+d[i-w],1.414+d[i-w-1],1.414+d[i-w+1],lip+2)
  }
  for(let i=n-w-1;i>=w;i--)if(d[i])d[i]=Math.min(d[i],1+d[i+1],1+d[i+w],1.414+d[i+w-1],1.414+d[i+w+1])
  for(let i=w;i<n-w;i++){
    if(!d[i]||d[i]>lip+.5)continue
    const a=i*4,angle=Math.max(0,1-(d[i]-.45)/lip)
    const nx=(d[i-1]-d[i+1])*.5,ny=(d[i-w]-d[i+w])*.5
    const x=nx*angle,y=ny*angle,z=Math.sqrt(Math.max(.02,1-x*x-y*y))
    const diffuse=z*.69-x*.33-y*.64
    const lum=.52+.7*diffuse-h*angle*angle
    const shine=Math.pow(Math.max(0,.9*z-.165*x-.4*y),56)*110
    p[a]=p[a]*lum+shine
    p[a+1]=p[a+1]*lum+shine*.9
    p[a+2]=p[a+2]*lum+shine*.76
  }
  c.putImageData(im,0,0)
}
function railFaces(c,plank,rails,w,bed,kind) {
  c.save();c.clip(bed)
  // Every continuous rail has a different cut and its own longitudinal UVs.
  for(const [i,{a:[x,y],b:[u,v]}] of rails.entries()){
    const l=Math.hypot(x-u,y-v)
    c.save();c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
    c.beginPath();c.roundRect(-w,-w,l+2*w,w*2,w);c.clip()
    const sx=(i*197+68)%415,sy=(i*129+94)%885
    c.drawImage(plank,sx,sy,Math.min(1024-sx,(l+2*w)*.95),w*2.8,
      -w-.6,-w-.6,l+2*w+1.2,2*w+1.2)
    c.restore()
  }
  c.restore()
  if(kind)gild(c,kind)
  roundOver(c,Math.max(2,w*(kind ? .52 : .36)),kind ? .18 : .23)
}

function screw(c,x,y,r,angle) {
  c.save();c.translate(x,y);c.scale(r/15,r/15)
  const linear=(a,b,l)=>grad(c.createLinearGradient(a,b,-a,-b),l)
  dot(c,15.6,linear(-4,-12,['#442310','#734a25','#ffdda0']))
  dot(c,13.6,'#2b140a')
  dot(c,11.9,linear(-5,-12,['#f9d291','#63350d','#bd8642','#49230a']))
  dot(c,10.8,grad(c.createRadialGradient(-5,-6,.4,0,0,12),
    ['#fff8c6','#ffe1a0','#d39e52','#ac7028','#764616','#f1c98c']))
  c.rotate(angle)
  const slot=new Path2D()
  slot.roundRect(-9.1,-1.55,18.2,3.1,1)
  c.translate(0,1);c.fillStyle='#ffe1a3';c.fill(slot)
  c.translate(0,-1);c.fillStyle='#49280c';c.fill(slot)
  c.fillStyle='#24150b';c.fillRect(-8.7,-1.55,17.4,1.2)
  c.restore()
}
function frameFaces(c,plank,border,rim,w){
  const rr=rim*.79
  const outer=outline(border,rim-2,rr-2)
  const inner=outline(border,-w,Math.max(6,22-w))
  const frame=new Path2D(outer);frame.addPath(inner)
  const mid=W*.5
  const cuts=[327,142,651,513,87,763,422,286]
  c.save();c.clip(frame,'evenodd')
  c.fillStyle='#391c0b';c.fillRect(0,0,W,W)
  for(let i=0;i<border.length;i++){
    const [x,y]=border[i],[u,v]=border[(i+1)%border.length]
    const length=Math.hypot(u-x,v-y),pad=rim+4
    const wedge=new Path2D()
    wedge.moveTo(mid,mid);wedge.lineTo(2*x-mid,2*y-mid);wedge.lineTo(2*u-mid,2*v-mid);wedge.closePath()
    c.save();c.clip(wedge);c.translate(x,y);c.rotate(Math.atan2(v-y,u-x))
    c.drawImage(plank,0,cuts[i],1024,Math.min(202,Math.round((pad+w)*1.48)),-pad,-pad,length+2*pad,pad+w+3)
    c.restore()
  }
  // Contact lines at the mitres, with an exposed edge catching the light.
  for(const [x,y] of border) {
    const seam=new Path2D()
    seam.moveTo(mid,mid);seam.lineTo(2*x-mid,2*y-mid)
    c.save();c.translate(1.2,0);line(c,seam,'#ffd19470',1.6);c.restore()
    line(c,seam,'#37190ed4',1.7)
  }
  c.restore()
  roundOver(c,10,.31)
  // Brass stringing set into a dark fillet. Color changes with position
  // along the strip to mimic the soft-box reflection in polished brass.
  const wire=grad(c.createLinearGradient(0,0,W,W*.63),['#bc7c37','#ffedb4','#bc8236','#f8ce85','#82531e','#ffe9aa','#b88035','#ffe9a6'])
  const detail=outline(border,rim-14,rr-14)
  line(c,detail,'#341907ab',4.3)
  line(c,detail,wire,1.65)
  const lining=outline(border,11-w,Math.max(16,33-w))
  line(c,lining,'#2f170bb0',6.4)
  line(c,lining,'#351904',4.2)
  line(c,lining,wire,2.3)
  for(let i=0;i<border.length;i++){
    const [x,y]=border[i],l=Math.hypot(x-mid,y-mid)
    const offset=(rim-w)*.52
    screw(c,x+(x-mid)*offset/l,y+(y-mid)*offset/l,
      Math.min(15.6,(rim+w)*.227),[.72,-.49,1.36,-.58,.25,-1.2,.88,-.15][i])
  }
}
// Polished edges catch the same bands of light across the whole casting.
// Paint the recessed enamel and beading once, before the moving varnish pass.
function winterFrame(c,border,rim,w,kind) {
  const enamel={tree:'#0b3930',snowman:'#172c47',crackers:'#5a101b'}[kind]
  const brass=grad(c.createLinearGradient(0,90,W,W*.68),[
    '#8f4b1b','#ffda85','#fff8cf','#c18340','#fdd483','#a95e20','#fff4b1',
    '#e8ae56','#fffad2','#bc7a30','#fdd98c','#a65c1f','#fff5b5'
  ])
  const ring=offset=>outline(border,offset,rim*.79+offset-rim)
  const outer=ring(rim-2),inner=outline(border,-w,Math.max(6,22-w))
  const frame=new Path2D(outer)
  frame.addPath(inner)
  c.save()
  c.clip(frame,'evenodd')
  c.fillStyle=brass
  c.fillRect(0,0,W,W)
  const mid=(rim-w)*.5,band=(rim+w)*.52
  const channel=outline(border,mid,mid+13)
  line(c,channel,'#4b2715',band+4)
  line(c,channel,brass,band+1)
  line(c,channel,enamel,band-3)
  line(c,inner,'#5c3017',5)
  line(c,outer,'#fff5c7',6)
  c.setLineDash([.1,8])
  c.lineCap='round'
  line(c,channel,'#040916',5.6)
  line(c,channel,brass,3.8)
  c.restore()
  roundOver(c,5,.19)
}

function gild(c,kind) {
  c.save()
  c.globalCompositeOperation='source-atop'
  const colors=kind==='snowman'
    ? ['#95734b','#e0c090','#b78a55','#f8d596','#ab7945']
    : ['#ffe58b','#fff9d7','#dc983d','#ffecac','#dc9333','#ffe8a3','#fff9cc']
  c.fillStyle=grad(c.createLinearGradient(0,0,W,W*.6),colors)
  c.globalAlpha=.84
  c.fillRect(0,0,W,W)
  c.restore()
}
export function lid(stock,rails,border,rim,w,bed,kind) {
  const c=surface(W)
  railFaces(c,stock.rail,rails,w,bed,kind)
  if(kind){
    const frame=surface(W)
    winterFrame(frame,border,rim,w,kind)
    c.drawImage(frame.canvas,0,0)
    return c.canvas
  }
  const railLayer=c.getImageData(0,0,W,W)
  c.clearRect(0,0,W,W)
  frameFaces(c,stock.heart,border,rim,w)
  const base=surface(W)
  base.putImageData(railLayer,0,0)
  base.drawImage(c.canvas,0,0)
  base.globalCompositeOperation='source-atop'
  base.fillStyle=grad(base.createLinearGradient(90,0,740,W),['#ffedbc1c','#e1a25005','#2c110b21'])
  base.fillRect(0,0,W,W)
  return base.canvas
}
export function varnish(c,wood,x,y) {
  c.clearRect(0,0,W,W)
  c.drawImage(wood,0,0)
  c.save();c.globalCompositeOperation='source-atop'
  // Broad reflection of the key light moves opposite the surface normal.
  const u=210+285*x,v=155-245*y
  c.fillStyle=grad(c.createRadialGradient(u,v,5,u,v,570),['#fff4d927','#ffeccc12','#ffdb9e00'])
  c.fillRect(0,0,W,W)
  const left=650+310*x+180*y
  c.fillStyle=grad(c.createLinearGradient(left,0,left+365,125),['#ffffff00','#ffe4c004','#ffedcf14','#ffedcf09','#fcdbbb00'])
  c.fillRect(0,0,W,W)
  c.restore()
}

// The small catch is fitted to the vertical face of the front board.
// Drawing it in its own local coordinates preserves the hinges and shadows
// as a single texture when the case is foreshortened.
export function brassCatch(){
  const c=surface(308,398)
  c.scale(2,2);c.translate(77,12)
  function block(x,y,w,h,r,colors,vertical=false,glow=true){
    const p=new Path2D()
    p.roundRect(x,y,w,h,r)
    c.save()
    if(glow){c.shadowColor='#190e06e8';c.shadowBlur=6;c.shadowOffsetY=5;c.shadowOffsetX=2}
    c.fillStyle='#321908';c.fill(p)
    c.restore()
    c.fillStyle=grad(c.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y),colors)
    c.fill(p);line(c,p,'#3a210b',1.6)
    const edge=new Path2D()
    edge.roundRect(x+1.5,y+1.8,w-3,h-4,Math.max(1,r-1.7))
    line(c,edge,'#ffe5a492',1.3)
  }
  const brass=['#86511e','#e3b261','#f4d287','#bc8b43','#976428','#dfaf5d','#ffdf98','#976629']
  const rounded=['#422409','#ffdb86','#ffefb3','#d89e4c','#8e571f','#552d10','#be8037']
  const shadow=['#2f1706','#744514','#341906']
  block(-56,6,112,65,8,brass)
  block(-56,76,112,70,8,brass)
  for(const x of [-40,40])for(const y of [34,112])screw(c,x,y,7.7,x*y*.012)
  block(-24,23,48,113,9,shadow)
  block(-21,11,42,126,7,brass)
  block(-31,8,62,25,5,rounded,true)
  block(-20,8,40,25,3,rounded,true,false)
  block(-16,23,32,98,4,['#ffdc7f','#c49245','#fff2b5','#cb8f36','#ae7034'])
  block(-22,91,44,37,5,shadow)
  block(-17,96,34,24,4,rounded,true)
  block(-17,123,34,25,4,rounded,true)
  return c.canvas
}
export function placeCatch(c,catchPlate,view,front,depth) {
  const halfWidth=77*depth
  const [left,top]=view.project(W/2-halfWidth,front+2,13)
  const [right,topR]=view.project(W/2+halfWidth,front+2,13)
  const [bottomX,bottom]=view.project(W/2-halfWidth,front+2,-186*depth)
  if(bottom-top<3)return
  c.save()
  c.transform((right-left)/154,(topR-top)/154,(bottomX-left)/199,(bottom-top)/199,left,top)
  c.drawImage(catchPlate,0,0,154,199)
  c.restore()
}
