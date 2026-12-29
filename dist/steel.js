// The sphere is only a few dozen pixels across. Trace just that disc, sharing
// the board's actual material maps between the WebGL and 2D paths.
import {W} from './volume.js'

const clamp=t=>Math.min(1,Math.max(0,t))
function smooth(t){
  t=clamp(t)
  return t*t*(3-2*t)
}

// One filtered copy per level. Never read back the game canvases during play.
export function captureBoard(lid,bed,height,halfWall) {
  const canvas=document.createElement('canvas'), n=W/2
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d',{willReadFrequently:true})
  function read(layer){
    c.clearRect(0,0,n,n)
    const width=n*layer.width/layer.height
    c.drawImage(layer,(n-width)/2,0,width,n)
    return c.getImageData(0,0,n,n).data
  }
  return {wood:read(lid),felt:read(bed),n,height,step:Math.max(2,halfWall*.42)}
}

// Orthographic unit sphere in the tangent frame at the ball's projected
// centre. Store only covered pixels. The alpha ramp antialiases the silhouette.
export function sphere(size) {
  const normals=[]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const u=(2*x+1)/size-1,v=(2*y+1)/size-1
    const d=Math.sqrt(u*u+v*v)
    const a=clamp(.5+(1-d)*size*.5)
    if(!a)continue
    const z=Math.sqrt(Math.max(0,1-d*d))
    normals.push(4*(y*size+x),u,v,z,255*a)
  }
  return new Float32Array(normals)
}

// Work in the local coordinates of the box. The reflected ray can hit the
// horizontal top of a board, its upright edge, the baize or the open sky.
export function trace(out,disc,field,view,x,y,r,polish) {
  const {wood,felt,n,height,step}=field
  const {right:[ux,uy,uz],down:[vx,vy,vz],eye:[ex,ey,ez]}=view.basisAt(x,y,r)
  // At phone scale the last two balls may span only nine CSS pixels.
  // Preserve their bright outline and highlight after downsampling.
  const small=clamp((27-r)/12)
  const scale=n/W
  const px=(x-W/2)/W,py=(y-W/2)/W
  for(let i=0;i<disc.length;i+=5){
    const j=disc[i],a=disc[i+1],b=disc[i+2],c=disc[i+3]
    const nx=a*ux+b*vx+c*ex,ny=a*uy+b*vy+c*ey,nz=a*uz+b*vz+c*ez
    // reflect(-eye, normal), with dot(eye, normal) = c
    const dx=2*c*nx-ex,dy=2*c*ny-ey,dz=2*c*nz-ez
    const sx=x+r*nx,sy=y+r*ny,sz=r*(1+nz)
    let red,green,blue
    if(dz>0){
      // A broad overhead diffuser, a rectangular key and a narrow strip
      // opposite it. Nearby lights move in the reflection as the ball rolls.
      const lx=dx+px*.76*dz,ly=dy+py*.76*dz
      const sky=clamp(.36+.65*dz-.74*ly-.18*lx)
      const horizon=smooth(dz*7)
      const silver=13+horizon*(19+149*sky*sky)
      // Two bands of light reflected off a diffusing panel and its frame.
      const u=lx*.83-ly*.56,v=lx*.56+ly*.83
      const l=Math.max(Math.abs(u+.17)*2.3,Math.abs(v+.76)*6.4)
      const key=smooth((1.15-l)*3.4)*154+60*clamp(1.5-l)
      const bar=smooth((.062-Math.abs(v+.49))*21)*smooth((.46-Math.abs(u+.17))*10)
      const side=Math.abs(lx-.84+.14*ly)
      const strip=smooth((.102-side)*15)*smooth((.73-Math.abs(ly+.03))*7)
      const white=key+bar*102+strip*182
      const fill=clamp(1-side*3.9)*65+smooth((.38-dz)*3.6)*32
      const dim=smooth((ly+.35*lx-.12)*5)*smooth((.48-ly-.35*lx)*8)*22
      const base=silver+fill-dim
      red=base*.955+white*1.02
      green=base*1.01+white
      blue=base*1.083+6+white*.96
    }else{
      const steep=Math.max(.0001,-dz)
      const top=Math.max(0,(sz-height)/steep),end=sz/steep
      let t=top,hit=-1
      // Walk only the short span between rail height and floor. Step length
      // stays below the thinnest wall even in the last hexagonal maze.
      for(;t<=end;t+=step){
        const fx=(sx+dx*t)*scale,fy=(sy+dy*t)*scale
        if(fx<0||fy<0||fx>=n||fy>=n)break
        const k=((fy|0)*n+(fx|0))*4
        if(wood[k+3]>110){hit=k;break}
      }
      if(hit>=0) {
        const side=t>top||sz<height
        const bounce=side ? .53+.38*clamp((sz-t*steep)/height) : 1.08
        const edge=side ? 7 : 16
        red=wood[hit]*bounce+edge
        green=wood[hit+1]*bounce+edge
        blue=wood[hit+2]*bounce+edge+4
      }else{
        const fx=(sx+dx*end)*scale,fy=(sy+dy*end)*scale
        const k=((fy|0)*n+(fx|0))*4
        if(fx>=0&&fy>=0&&fx<n&&fy<n&&felt[k+3]>110){
          const ao=.24+.76*smooth(end/(r*1.6))
          red=12+felt[k]*ao*.92
          green=15+felt[k+1]*ao*.91
          blue=20+felt[k+2]*ao
        }else{
          red=18;green=23;blue=34
        }
      }
    }
    // Polished steel retains a cool silver grazing reflection around its edge.
    const edge=1-c,glaze=edge*edge*edge
    const rim=smooth((.41+small*.1-c)*3.7)
    // Faint polishing marks are carried by the rolling steel. The room and
    // timber stay fixed in space instead of rotating with those marks.
    const p=polish
    const grain=p ? p.lines[((nx*p.x+ny*p.y+nz*p.z)*94+96)|0] : 0
    const sheen=glaze*100+rim*117+grain+small*12
    const gain=(1-.57*rim)*(1+small*.28)
    out[j]=red*gain+sheen*.96
    out[j+1]=green*gain+sheen
    out[j+2]=blue*gain+sheen*1.04
    out[j+3]=disc[i+4]
  }
}

// Rotate the grain axis about the instantaneous axis of rolling, by the
// distance actually travelled after collisions. No change to the simulation.
export function rolledAxis(){
  const lines=Float32Array.from({length:193},(_,i)=>
    2*Math.sin(i*123.11)+1.2*Math.sin(i*.85)+(i%37===0 ? 6 : 0))
  return {x:.6,y:0,z:.8,lines,roll(dx,dy,r){
    const d=Math.hypot(dx,dy)
    if(d<1e-6)return
    const ux=dx/d,uy=dy/d,along=this.x*ux+this.y*uy
    const cos=Math.cos(d/r),sin=Math.sin(d/r)
    const delta=along*(cos-1)+this.z*sin
    this.x+=delta*ux;this.y+=delta*uy
    this.z=this.z*cos-along*sin
  }}
}

export function steelBall(lid,bed,height,halfWall,radius) {
  const field=captureBoard(lid,bed,height,halfWall)
  const size=Math.max(48,8*Math.ceil(radius*2.7/8))
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d',{willReadFrequently:true})
  const pixels=ctx.createImageData(size,size),disc=sphere(size)
  let prevX,prevY,last,polish
  return (c,view,cx,cy,r,x,y,screenR,ball)=>{
    if(last!==ball)polish=rolledAxis()
    else polish.roll(cx-prevX,cy-prevY,radius)
    last=ball;prevX=cx;prevY=cy
    trace(pixels.data,disc,field,view,cx,cy,r,polish)
    ctx.putImageData(pixels,0,0)
    c.drawImage(canvas,x-screenR,y-screenR,2*screenR,2*screenR)
  }
}
