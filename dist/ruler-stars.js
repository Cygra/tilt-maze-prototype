// The embossed stars, their sockets and the sparks share one silhouette.
// Bake the facets once so idle twinkles only need a sprite and a glint.
const tau=2*Math.PI
function starShape(){
  const path=new Path2D(),points=[]
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5,r=i%2?.52:1
    const p=[r*Math.sin(a),-r*Math.cos(a)]
    points.push(p)
    path.lineTo(...p)
  }
  path.closePath()
  const sprite=document.createElement('canvas')
  sprite.width=sprite.height=96
  const c=sprite.getContext('2d')
  c.translate(48,48);c.scale(38,38)
  c.lineJoin='round'
  c.strokeStyle='#693010';c.lineWidth=.22
  c.save();c.translate(0,.09);c.stroke(path);c.restore()
  c.strokeStyle='#fff9c7';c.lineWidth=.17;c.stroke(path)
  const facets=['#ffe450','#ffbf19','#ffdc28','#f18b09','#ffb708','#ffdc21','#fda015','#fff16c','#ffd830','#fffab6']
  c.lineWidth=.025
  for(const [i,p] of points.entries()){
    c.beginPath();c.moveTo(0,0);c.lineTo(...p);c.lineTo(...points[(i+1)%10]);c.closePath()
    c.strokeStyle=c.fillStyle=facets[i]
    c.stroke();c.fill()
  }
  return {path,sprite}
}

function glow(c,r,alpha){
  const light=c.createRadialGradient(0,0,0,0,0,r)
  light.addColorStop(0,'#fff')
  light.addColorStop(.28,'#fffaad')
  light.addColorStop(.58,'#ffbc3375')
  light.addColorStop(1,'#ffac1a00')
  c.save()
  c.globalAlpha*=alpha
  c.fillStyle=light
  c.fillRect(-r,-r,2*r,2*r)
  c.restore()
}

// Use time since impact for every particle, independent of frame rate.
function burst(c,star,glint,t,reduced){
  if(reduced){
    glow(c,32,.7*(1-t))
    return
  }
  const fade=1-t,spread=1-fade**3
  c.save()
  c.globalAlpha=fade**2
  glow(c,53+spread*37,1)
  c.fillStyle='white'
  c.save()
  c.scale(84*fade**3,49*fade**3);c.fill(glint)
  c.restore()
  c.strokeStyle='#fff7ad';c.lineWidth=4*fade
  c.beginPath();c.arc(0,0,12+spread*56,0,tau);c.stroke()
  c.strokeStyle='#d8ffff';c.lineWidth=1.6*fade
  c.beginPath();c.arc(0,0,10+spread*68,0,tau);c.stroke()
  c.restore()

  for(let j=0;j<24;j++){
    const a=j*tau/24+.18*Math.sin(j*2)+t*.17
    const d=9+(59+((j*31)%49))*spread
    c.save()
    c.translate(0,21*t*t)
    c.rotate(a)
    c.globalAlpha=Math.min(1,fade*2)
    if(j%2===0){
      // Each trail contracts toward its leading spark.
      c.strokeStyle=j%4?'#ffea69':'#fff'
      c.lineWidth=2.8*fade
      c.beginPath();c.moveTo(d*(.26+.74*spread),0);c.lineTo(d,0);c.stroke()
    }
    c.translate(d,0)
    const r=(j%3===0?11:j%2?6:3)*Math.sqrt(fade)*(.84+.16*Math.sin(t*24+j))
    c.scale(r,r)
    if(j%3===0){
      c.rotate(t*5)
      c.lineWidth=.2;c.strokeStyle='#fffada';c.stroke(star)
      c.fillStyle=j%2?'#ffae14':'#ffe739';c.fill(star)
    }else{
      c.rotate(-a);c.fillStyle=j%2?'white':'#fffabb';c.fill(glint)
    }
    c.restore()
  }
}

export function rulerStars(game,unit,k){
  const {path,sprite}=starShape()
  const glint=new Path2D('M0 -1 Q.09 -.09 1 0 Q.09 .09 0 1 Q-.09 .09 -1 0 Q-.09 -.09 0 -1Z')
  const positions=game.stars.map(unit)
  function gold(c,r){
    const half=r*48/38
    c.drawImage(sprite,-half,-half,2*half,2*half)
  }
  return (c,view,ball,reduced)=>{
    const {time,collected}=ball
    const duration=reduced?.24:.84
    let active=false
    for(const [i,star] of game.stars.entries()){
      const age=time-collected.get(star)
      if(collected.has(star)&&age>=duration)continue
      const [x,y,s]=view.project(...positions[i],k*.15)
      c.save();c.translate(x,y);c.scale(s,s)
      if(collected.has(star)){
        burst(c,path,glint,age/duration,reduced)
        active=true
      }else{
        const phase=reduced?0:time*3+i*2.3
        const pulse=Math.sin(phase)
        glow(c,k*.84,.58+.13*pulse)
        c.rotate(.075*pulse)
        gold(c,k*(.39+.02*pulse))
        const shine=5+5*Math.cos(phase*1.6)
        c.translate(-6,-7);c.scale(shine,shine)
        c.fillStyle='#fff';c.fill(glint)
      }
      c.restore()
    }
    // Fill sockets in pickup order, regardless of the route taken.
    const times=[...collected.values()]
    for(let i=0;i<game.stars.length;i++){
      const [x,y,s]=view.project(536+30*(i-(game.stars.length-1)/2),89,0)
      c.save();c.translate(x,y);c.scale(s,s)
      if(i<times.length){
        const pop=reduced?0:Math.max(0,1-(time-times[i])/.4)
        if(pop)glow(c,23,pop)
        gold(c,12+6*Math.sin(pop*Math.PI))
      }else{
        c.scale(11,11)
        c.fillStyle='#134886';c.fill(path)
        c.strokeStyle='#c4ebff';c.lineWidth=.14;c.stroke(path)
      }
      c.restore()
    }
    // Moving balls redraw every frame. Idle stars can twinkle more slowly.
    if(active)return time
    return !reduced&&collected.size<game.stars.length?time+1/24:Infinity
  }
}
