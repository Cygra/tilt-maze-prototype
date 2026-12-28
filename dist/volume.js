// All geometry uses the same right/down coordinates as the physics board.
// Positive z is toward the viewer. The two textured horizontal planes use
// the same pinhole projection as the mesh and marble.
export const W=1100, VIEW=W*1.1
const D=3940, SCALE=.98, RAD=Math.PI/180
export function pose(x=0,y=0,amount=1,flat=false) {
  // The thin ruler lies nearly flat, keeping the graduation spacing legible.
  const shift=flat?-8:-44
  const pitch=((flat?6:21)-7.5*y*amount)*RAD, yaw=7.5*x*amount*RAD
  const s=Math.sin(pitch),c=Math.cos(pitch),u=Math.sin(yaw),v=Math.cos(yaw)
  function project(x,y,z,out=[]) {
    x-=W/2;y-=W/2
    const a=x*v+z*u, b=z*v-x*u
    const depth=y*s+b*c
    const k=SCALE*D/(D-depth)
    out[0]=VIEW/2+a*k;out[1]=VIEW/2+shift+(y*c-b*s)*k
    out[2]=k;out[3]=depth
    return out
  }
  function layer(z,width) {
    const r=width/W
    return 'translateY('+shift*r+'px) scale('+SCALE+') perspective('+D*r+'px) rotateX('+pitch+'rad) rotateY('+yaw+'rad) translateZ('+z*r+'px)'
  }
  // Camera frame expressed in board coordinates at an off-axis point.
  function basisAt(x,y,z){
    const a=W/2-x-D*u*c,b=W/2-y+D*s,d=D*v*c-z
    const norm=Math.hypot(a,b,d),ex=a/norm,ey=b/norm,ez=d/norm
    const dot=v*ex+u*ez,q=Math.sqrt(1-dot*dot)
    const rx=(v-dot*ex)/q,ry=-dot*ey/q,rz=(u-dot*ez)/q
    return {eye:[ex,ey,ez],right:[rx,ry,rz],down:[ey*rz-ez*ry,ez*rx-ex*rz,ex*ry-ey*rx]}
  }
  return {pitch,yaw,project,layer,basisAt}
}

// Offset the outline. On inward bends the fillet centre is outside the
// board, and the arc turns the other way.
export function contour(vertices,pad,radius,samples=10) {
  const points=[], n=vertices.length
  for(let i=0;i<n;i++) {
    const [x,y]=vertices[i],[a,b]=vertices[(i+n-1)%n],[q,t]=vertices[(i+1)%n]
    const start=Math.atan2(a-x,y-b)
    let end=Math.atan2(x-q,t-y)
    if(end-start < -Math.PI) end+=Math.PI*2
    if(end-start > Math.PI) end-=Math.PI*2
    const r=end<start ? -Math.min(11,radius) : radius
    const m=(start+end)/2,d=(pad-r)/Math.cos((end-start)/2)
    const cx=x+Math.cos(m)*d, cy=y+Math.sin(m)*d
    for(let j=0;j<=samples;j++) {
      const k=start+(end-start)*j/samples
      points.push([cx+r*Math.cos(k),cy+r*Math.sin(k)])
    }
  }
  return points
}
function capsule(a,b,r) {
  const angle=Math.atan2(b[1]-a[1],b[0]-a[0])
  const coords=[]
  for(let i=0;i<2;i++){
    const p=i?a:b
    for(let j=0;j<=7;j++) {
      const v=angle-Math.PI/2+Math.PI*(i+j/7)
      coords.push([p[0]+r*Math.cos(v),p[1]+r*Math.sin(v)])
    }
  }
  return coords
}
// Adjacent collinear wall cells are made from a single piece of wood.
// Round only the actual ends, so a long rail has no scallops or texture seams.
export function railCuts(g,unit){
  const groups=new Map()
  for(const wall of g.walls){
    let a=unit(wall.a),b=unit(wall.b)
    let dx=b[0]-a[0],dy=b[1]-a[1]
    const len=Math.hypot(dx,dy)
    if(dx<-.0001 || (Math.abs(dx)<.0001 && dy<0)){
      ;[a,b]=[b,a]
      dx=-dx;dy=-dy
    }
    dx/=len;dy/=len
    const key=[dx,dy,a[0]*dy-a[1]*dx].map(v=>Math.round(v*1e4)).join(':')
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push({a,b,pos:a[0]*dx+a[1]*dy})
  }
  const rails=[]
  for(const group of groups.values()){
    let rail=null
    for(const {a,b} of group.sort((i,j)=>i.pos-j.pos)){
      if(rail&&Math.hypot(rail.b[0]-a[0],rail.b[1]-a[1])<.001)rail.b=b
      else {rail={a,b};rails.push(rail)}
    }
  }
  return rails.sort((a,b)=>Math.hypot(a.b[0]-a.a[0],a.b[1]-a.a[1])-Math.hypot(b.b[0]-b.a[0],b.b[1]-b.a[1]))
}
export function joinery(g,border,unit,rim,w,height,rails=railCuts(g,unit)){
  const bands=[]
  // A thinner frame keeps the gaps between branches visible when pitched.
  const depth=Math.min(1,rim/49)
  const ring=(offset,z)=>({points:contour(border,rim+offset,rim*.79+offset),z:z<0?z*depth:z})
  // Stepped walnut base, narrow brass stringing, recessed joint and lid.
  const profile=g.rim ? [
    [-10,-215],[-5,-210,'#644126'],[-1,-205,'#be8544'],
    [0,-191,'#fbd889',1],[-3,-187,'#644126'],[-4,-175,'#23171a'],
    [-4,-88,'#50332a'],[-3,-81,'#2b1916'],[-2,-75,'#dca455',1],
    [-2,-67,'#ffdf91',1],[-3,-62,'#382018'],[-3,-22,'#563126'],
    [0,-16,'#cc8a45'],[0,height-4,'#9c612c'],[-2,height,'#f4d791',1]
  ] : [
    [-11,-220],[-6,-218,'#341608'],[-2,-214,'#6b351c'],
    [0,-208,'#914b24'],[0,-199,'#572812'],[0,-195,'#452008'],
    [0,-190,'#dea353',1],[0,-187,'#36180d'],[0,-70,'#8f4621'],
    [-3,-65,'#562913'],[-5,-60,'#220e08'],[-1,-56,'#723519'],
    [0,-51,'#af6032'],[0,height-6,'#a45528'],[-2,height,'#c27b44']
  ]
  let outer=ring(...profile[0])
  for(const [offset,z,color,metal] of profile.slice(1)){
    const next=ring(offset,z)
    bands.push({lo:outer,hi:next,color,metal,timber:true})
    outer=next
  }
  const inner=contour(border,-w,Math.max(6,22-w)).reverse()
  const wall=(points,color)=>bands.push({lo:{points,z:-.4},hi:{points,z:height},color})
  wall(inner,g.rim?'#59321f':'#80401e')
  // Concave rims can project onto the floor below a branch or the hat brim.
  // Use the already projected inner lip to mask just the outside of the case.
  const aperture=g.rim ? bands.at(-1).lo : null
  for(const {a,b} of rails)wall(capsule(a,b,w),g.rim?'#875222':'#ad632c')
  // Reuse the geometry and the projection buffers until the course changes.
  const rows=[...new Set(bands.flatMap(b=>[b.lo,b.hi]))]
  for(const row of rows)row.screen=row.points.map(()=>new Float32Array(4))
  const faces=[]
  for(const band of bands){
    const p=band.lo.points,lo=band.lo.screen,hi=band.hi.screen
    const value=parseInt(band.color.slice(1),16)
    const r=value>>16,g=(value>>8)&255,b=value&255
    let end=0
    for(let i=0;i<p.length;i++){
      const j=(i+1)%p.length
      const dx=p[j][0]-p[i][0],dy=p[j][1]-p[i][1],len=Math.hypot(dx,dy)
      if(len<.0001)continue
      end+=len
      const nx=dy/len,ny=-dx/len
      const shine=Math.pow(Math.max(0,-.54*nx+.84*ny),14)
      const base=1.03-.34*nx-.065*ny+shine*(band.metal ? .74 : .2)
      faces.push({a:lo[i],f:lo[j],e:hi[j],d:hi[i],r,g,b,base,nx,band,end,len})
    }
  }
  return {rows,faces,depth,aperture}
}

// Projected vertices are shared by the WebGL and Canvas paths.
export function drawFaces(mesh,view,visit) {
  for(const row of mesh.rows){
    for(let i=0;i<row.points.length;i++)view.project(row.points[i][0],row.points[i][1],row.z,row.screen[i])
  }
  for(const {a,f,e,d,r,g,b,base,nx,band,end,len} of mesh.faces){
    if((f[0]-a[0])*(d[1]-a[1])-(f[1]-a[1])*(d[0]-a[0]) <= .006)continue
    const k=base+view.yaw*.55*nx+.38*(view.pitch-.365)
    visit(a,f,e,d,r*k,g*k,b*k,band,end,len)
  }
}

// A single textured triangle batch for the upright faces and edge laminations.
const vertex=`
attribute vec2 pos;
attribute vec3 tint;
attribute vec2 uv;
varying vec3 col;
varying vec2 st;
void main(){
  gl_Position=vec4(pos,0.0,1.0);
  st=uv;
  col=tint;
}`
const fragment=`
precision mediump float;
varying vec3 col;
varying vec2 st;
uniform sampler2D grain;
void main(){
  float fiber=texture2D(grain,st).g;
  gl_FragColor=vec4(col*(0.24+fiber*1.28),1.0);
}`
function accelerated(gl,wood){
  const program=gl.createProgram()
  for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
    const sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh)
    if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh))
    gl.attachShader(program,sh);gl.deleteShader(sh)
  }
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  for(const [name,len,offset] of [['pos',2,0],['tint',3,8],['uv',2,20]]) {
    const attr=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(attr);gl.vertexAttribPointer(attr,len,gl.FLOAT,false,28,offset)
  }
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,wood)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.REPEAT)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.REPEAT)
  gl.generateMipmap(gl.TEXTURE_2D)
  gl.uniform1i(gl.getUniformLocation(program,'grain'),0)
  gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
  gl.clearColor(0,0,0,0)
  let data=new Float32Array(0)
  const stencil=gl.getContextAttributes().stencil
  let n=0,split=0
  function point(p,r,g,b,u,v) {
    data[n++]=p[0]*2/VIEW-1;data[n++]=1-p[1]*2/VIEW
    data[n++]=r/255;data[n++]=g/255;data[n++]=b/255
    data[n++]=u;data[n++]=v
  }
  function add(a,f,e,d,r,g,b,band,end,len) {
    const left=(end-len)/1024,right=end/1024
    const top=.24-band.hi.z/860,base=.24-band.lo.z/860
    const shade=band.timber ? (band.metal ? .95 : .81) : .56
    point(a,r*shade,g*shade,b*shade,left,base);point(f,r*shade,g*shade,b*shade,right,base);point(e,r,g,b,right,top)
    point(a,r*shade,g*shade,b*shade,left,base);point(e,r,g,b,right,top);point(d,r,g,b,left,top)
    if(band.timber)split=n
  }
  return (bands,view)=>{
    const mask=stencil && bands.aperture?.screen
    const capacity=bands.faces.length*42+(mask?mask.length*7:0)
    if(data.length<capacity)data=new Float32Array(capacity)
    n=split=0
    drawFaces(bands,view,add)
    const count=n/7
    if(mask)for(const p of mask)point(p,0,0,0,0,0)
    gl.clear(gl.COLOR_BUFFER_BIT | (mask?gl.STENCIL_BUFFER_BIT:0))
    gl.bufferData(gl.ARRAY_BUFFER,data.subarray(0,n),gl.DYNAMIC_DRAW)
    if(mask){
      // Even-odd fill handles inward corners without re-triangulating.
      gl.enable(gl.STENCIL_TEST)
      gl.colorMask(false,false,false,false)
      gl.stencilFunc(gl.ALWAYS,0,1)
      gl.stencilOp(gl.KEEP,gl.KEEP,gl.INVERT)
      gl.drawArrays(gl.TRIANGLE_FAN,count,mask.length)
      gl.colorMask(true,true,true,true)
      gl.stencilFunc(gl.EQUAL,0,1)
      gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP)
      gl.drawArrays(gl.TRIANGLES,0,split/7)
      gl.disable(gl.STENCIL_TEST)
      gl.drawArrays(gl.TRIANGLES,split/7,count-split/7)
    }else gl.drawArrays(gl.TRIANGLES,0,count)
  }
}
function software(canvas,wood){
  const c=canvas.getContext('2d')
  const pattern=c.createPattern(wood,'repeat')
  c.lineJoin='round';c.lineWidth=.9
  function paint(a,f,e,d,r,g,b,band,end,len) {
    c.fillStyle=c.strokeStyle='rgb('+Math.round(r)+','+Math.round(g)+','+Math.round(b)+')'
    c.beginPath();c.moveTo(a[0],a[1]);c.lineTo(f[0],f[1]);c.lineTo(e[0],e[1]);c.lineTo(d[0],d[1]);c.closePath()
    if(len>22&&!band.metal){
      const light=c.createLinearGradient(d[0],d[1],a[0],a[1])
      const shade=band.timber ? .64 : .51
      light.addColorStop(0,c.fillStyle)
      light.addColorStop(1,'rgb('+Math.round(r*shade)+','+Math.round(g*shade)+','+Math.round(b*shade)+')')
      c.fillStyle=light
    }
    c.stroke();c.fill()
    if(len>22&&!band.metal){
      c.save();c.clip()
      const h=Math.max(1,band.hi.z-band.lo.z)
      c.transform((f[0]-a[0])/len,(f[1]-a[1])/len,(a[0]-d[0])/h,(a[1]-d[1])/h,d[0],d[1])
      c.translate(-(end-len),-327+band.hi.z)
      c.globalCompositeOperation='overlay';c.globalAlpha=.65
      c.fillStyle=pattern;c.fillRect(end-len-1,326-band.hi.z,len+2,h+2)
      c.restore()
    }
  }
  return (bands,view)=>{
    c.clearRect(0,0,VIEW,VIEW)
    if(!bands.aperture)return drawFaces(bands,view,paint)
    let clipped=false
    drawFaces(bands,view,(a,f,e,d,r,g,b,band,end,len)=>{
      if(band.timber && !clipped){
        c.save()
        const exterior=new Path2D()
        exterior.rect(0,0,VIEW,VIEW)
        bands.aperture.screen.forEach(([x,y],i)=>i?exterior.lineTo(x,y):exterior.moveTo(x,y))
        c.clip(exterior,'evenodd')
        clipped=true
      }else if(!band.timber && clipped){
        c.restore()
        clipped=false
      }
      paint(a,f,e,d,r,g,b,band,end,len)
    })
    if(clipped)c.restore()
  }
}
export function sideRenderer(canvas,wood) {
  canvas.width=canvas.height=VIEW
  let gl
  try{gl=canvas.getContext('webgl',{alpha:true,antialias:true,depth:false,stencil:true,powerPreference:'low-power'})}catch{}
  if(!gl)return software(canvas,wood)
  let render
  const fallback=()=>{
    const copy=canvas.cloneNode(false)
    canvas.replaceWith(copy);render=software(copy,wood)
  }
  try{render=accelerated(gl,wood)}catch{fallback()}
  let current
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    fallback()
    if(current)render(...current)
  })
  return (bands,view)=>{current=[bands,view];render(bands,view)}
}
