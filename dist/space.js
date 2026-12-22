// The distant, sparse dust stays separate from the moving game. No image assets.
export function stars(canvas){
  const c=canvas.getContext('2d')
  let w=0,h=0
  function draw(){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(width===w && height===h)return
    w=width;h=height
    const d=Math.min(window.devicePixelRatio||1,2)
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
    c.setTransform(d,0,0,d,0,0)
    let seed=48186
    function rand(){
      seed=(Math.imul(seed,1664525)+1013904223)>>>0
      return seed/4294967296
    }
    const total=Math.max(180,Math.ceil(w*h/1890))
    for(let i=0;i<total;i++){
      const x=rand()*w,y=rand()*h,light=rand()**4
      const color=rand()>.68?'255,213,156':rand()>.46?'162,198,242':'234,238,247'
      const r=.31+.94*light
      if(light>.73){
        const g=c.createRadialGradient(x,y,0,x,y,r*6)
        g.addColorStop(0,'rgba('+color+',.24)');g.addColorStop(.3,'rgba('+color+',.055)');g.addColorStop(1,'rgba('+color+',0)')
        c.fillStyle=g;c.fillRect(x-r*6,y-r*6,r*12,r*12)
      }
      c.fillStyle='rgba('+color+','+(.17+light*.57)+')'
      c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill()
      if(light>.971){
        c.strokeStyle='rgba('+color+',.36)';c.lineWidth=.65
        c.beginPath();c.moveTo(x-3.6,y);c.lineTo(x+3.6,y);c.moveTo(x,y-4.2);c.lineTo(x,y+4.2);c.stroke()
      }
    }
  }
  draw()
  if(window.ResizeObserver)new ResizeObserver(draw).observe(canvas)
  else window.addEventListener('resize',draw)
}
