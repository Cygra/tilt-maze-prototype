import {W} from './volume.js'
import {disk,stroke} from './finish.js'
import {rulers} from './world.js'

// Room above the maze for the hanging hole, and on its right for the scale.
// The same offset is used for the walls, ball, pocket and reflection map.
export function rulerMetrics(g){
  const scale=378/rulers[g.stage-1].size
  return {cx:519,cy:590.5,scale,diameter:2*g.radius*scale/W}
}

function round(x,y,w,h,r){
  const p=new Path2D()
  if(p.roundRect)p.roundRect(x,y,w,h,r)
  else{
    // Older iOS WebViews provide Path2D.arcTo but lack roundRect.
    p.moveTo(x+r,y)
    p.arcTo(x+w,y,x+w,y+h,r)
    p.arcTo(x+w,y+h,x,y+h,r)
    p.arcTo(x,y+h,x,y,r)
    p.arcTo(x,y,x+w,y,r)
    p.closePath()
  }
  return p
}
function paint(c,p,color){
  c.fillStyle=color;c.fill(p,'evenodd')
}
function linear(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v)
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function blank(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=W
  const c=canvas.getContext('2d')
  c.lineJoin=c.lineCap='round'
  return c
}
function shell(inset=0){
  const p=round(311+inset,16+inset,478-2*inset,1068-2*inset,Math.max(2,17-inset))
  p.moveTo(369+25+inset,67)
  p.arc(369,67,25+inset,0,Math.PI*2)
  return p
}

// Screen printed folded paper planes and fine pinstripes under the clear lid.
function plane(c,x,y,s,angle){
  c.save()
  c.translate(x,y);c.rotate(angle);c.scale(s,s)
  paint(c,new Path2D('M-40 -9 41 -26 -13 20 -16 3Z'),'#d8f7ff')
  paint(c,new Path2D('M-16 3 41 -26 -7 8 -13 20Z'),'#2382b9')
  paint(c,new Path2D('M-13 20 -7 8 4 10Z'),'#135388')
  paint(c,new Path2D('M-7 8 41 -26 18 24Z'),'#fff')
  paint(c,new Path2D('M-40 -9 41 -26 -16 3Z'),'#fff')
  c.restore()
}
function print(c,stage){
  c.save()
  c.clip(round(323,28,394,1043,18))
  const inks=[
    ['#089ad5e6','#46d1ecdc','#25bfe9de','#108ed6e6'],
    ['#008faee6','#32d5c8e6','#18c4c5e6','#008faee6'],
    ['#1764bff2','#448debf2','#277edbf2','#204bb4f2']
  ]
  c.fillStyle=linear(c,380,30,630,1060,...inks[stage-1])
  c.fillRect(320,20,400,1060)
  c.fillStyle=linear(c,323,0,717,0,'#0365a54f','#2bd7ff00','#abf6ff13','#0886ab00','#04659a57')
  c.fillRect(320,20,400,1060)
  c.lineWidth=1.4
  c.beginPath()
  for(let x=-800;x<720;x+=9){
    c.moveTo(x,20);c.lineTo(x+1100,1080)
  }
  c.strokeStyle='#dbfbff34';c.stroke()
  // Keep the printed flight paths noticeably quieter than the raised ribs.
  c.globalAlpha=.21
  for(const [x,y,s,a,path] of [
    [559,333,1.24,-.18,'M320 449 Q430 467 507 366'],
    [466,712,1.1,2.85,'M726 566 C542 655 604 748 654 659 S564 646 507 661'],
    [568,934,.82,.29,'M303 810 C433 775 342 993 515 947']
  ]){
    c.setLineDash([8,9])
    stroke(c,new Path2D(path),'white',3)
    c.setLineDash([])
    plane(c,x,y,s,a)
  }
  for(const [x,y,s] of [[377,269,.7],[617,203,1],[447,528,.8],[650,475,.6],[386,680,.7],[563,800,.75],[395,970,.9]]){
    c.save();c.translate(x,y);c.scale(s,s)
    paint(c,new Path2D('M-14 0 Q-2 -2 0 -18 Q2 -2 14 0 Q2 2 0 18 Q-2 2 -14 0'),'white')
    disk(c,13,-12,2.4,'white')
    c.restore()
  }
  c.restore()
}

function headerArt(c,g){
  c.save()
  c.translate(450,67)
  c.transform(1,0,-.24,1,0,0)
  for(const [i,color] of ['#ff6960','#ffda58','#fffdeb'].entries()){
    c.fillStyle=color;c.fillRect(-34,-12+i*10,27,7)
  }
  c.restore()
  c.save()
  c.translate(537,g.stars.length?53:67)
  c.transform(1,0,-.22,1,0,0)
  c.textAlign='right'
  c.fillStyle='#fff'
  c.font='bold 39px Arial, sans-serif'
  c.fillText(String(g.stage).padStart(2,'0'),-5,14)
  c.fillStyle='#d3f7ff'
  c.fillRect(4,-12,2.5,26)
  c.font='bold 25px Arial, sans-serif'
  c.fillText(String(rulers.length).padStart(2,'0'),44,12)
  c.restore()
  plane(c,668,68,.86,-.04)
}

function graduations(c){
  c.save()
  // 20 major intervals with a half-length stroke at each 5 mm mark.
  const ink='#0a3149'
  c.fillStyle=ink;c.textBaseline='middle';c.textAlign='right'
  c.font='bold 22px Arial, sans-serif'
  for(let i=0;i<=200;i++){
    const y=50+i*5,major=i%10===0
    const len=major?29:i%5===0?21:13
    const width=major?2.6:i%5===0?2:1.4
    c.fillRect(785-len,y-width/2,len,width)
    if(major)c.fillText(String(i/10),752,y+1)
  }
  c.font='bold 17px Arial, sans-serif'
  c.fillText('cm',752,74)
  c.restore()
}

function markers(c,g,unit,ratio){
  c.save()
  c.translate(...unit(g.start));c.scale(ratio,ratio)
  disk(c,0,0,25,'#e2ffff6b','#fffbd4',2.5)
  for(let i=0;i<3;i++){
    const a=34+i*13
    paint(c,new Path2D(`M${a} -9l9 9 -9 9h7l9 -9 -9 -9Z`),['#fff','#fffefaab','#fffefa75'][i])
  }
  c.restore()
  // Printed chequered pennant and a bright ferrule distinguish the empty
  // pocket from the moving, mirror-finished ball.
  c.save()
  c.translate(...unit(g.end));c.scale(ratio,ratio)
  disk(c,0,2,27,'#07547d99')
  disk(c,0,0,26.5,linear(c,-15,-17,14,21,'#fff0a2','#ffab40','#f16525','#ffcb58'),'#fff7ce',2)
  disk(c,0,0,20,linear(c,0,-13,0,18,'#01192b','#053754','#145370'),'#ac481c',1.8)
  c.translate(-10,-6)
  c.rotate(-.12)
  stroke(c,new Path2D('M0 9V-47'),'#143756',6)
  stroke(c,new Path2D('M0 9V-47'),'white',3)
  disk(c,0,-47,3,'#ffb239','#aa551c')
  const flag=new Path2D('M2 -45H34V-21H2Z')
  stroke(c,flag,'#10334d',2)
  for(let i=0;i<4;i++)for(let j=0;j<3;j++){
    c.fillStyle=(i+j)%2?'#112d46':'#fffeed'
    c.fillRect(2+i*8,j*8-45,8.3,8.3)
  }
  c.restore()
}

function bottom(c,body,noise,g){
  // The notebook shows through the edges, the clear flange and the punch.
  paint(c,body,linear(c,312,0,789,0,'#98d5e699','#e3fcff68','#58c2e056','#c0eff666','#deffff49'))
  stroke(c,body,'#32607b99',3)
  stroke(c,shell(3),'#fff',3)
  stroke(c,shell(6),'#488caf8c',3)
  stroke(c,shell(9),'#f6ffffc4',3)
  c.save()
  c.clip(body,'evenodd')
  print(c,g.stage)
  c.restore()
  disk(c,369,67,30,null,linear(c,353,45,385,89,'#1b617e','#9be2f7','#f9ffff'),9)
  disk(c,369,67,26,null,'#416b8199',1.5)
  c.fillStyle=linear(c,717,0,789,0,'#548dad69','#c5ffff32','#fff3','#fff5','#2b7cae30')
  c.fillRect(717,29,68,1040)
  headerArt(c,g)
  graduations(c)
  c.save()
  c.clip(body,'evenodd')
  c.globalAlpha=.42
  c.fillStyle=noise;c.fillRect(311,16,478,1068)
  c.restore()
}

export function rulerArt(c,g,unit,path,w,noise){
  const body=shell(),ratio=rulerMetrics(g).scale/63
  bottom(c,body,noise,g)
  markers(c,g,unit,ratio)
  const [x,y]=unit(g.border[0]),[u,v]=unit(g.border[2])
  const rails=new Path2D(path)
  rails.addPath(round(x,y,u-x,v-y,12*ratio))

  // Refraction at the foot of a rib gives a short blue shadow followed by
  // a narrow line of concentrated light. Its crown moves on a separate plane.
  c.save()
  c.shadowColor='#004275b8';c.shadowOffsetX=6*ratio;c.shadowOffsetY=10*ratio;c.shadowBlur=10*ratio
  stroke(c,rails,'#1473939e',w*2+1)
  c.restore()
  c.save();c.translate(2.6*ratio,4*ratio)
  stroke(c,rails,'#cfffffc9',w*2-1)
  c.restore()
  stroke(c,rails,'#00527cab',w*2)
  stroke(c,rails,'#a9f7ff9e',w*1.1)
  const top=blank()
  const edge=linear(top,315,42,781,1075,'#fff','#80bcd498','#fffeff','#acdcf1b8','#fff','#78c7e0a3','#fff','#c9f4ffcf','#fff')
  stroke(top,shell(1.5),'#29577282',3)
  stroke(top,shell(3),edge,3.2)
  stroke(top,shell(7),'#faffff91',2)
  stroke(top,round(322,27,395,1045,18),'#1e6f9896',4)
  stroke(top,round(321,26,397,1047,19),edge,2.7)
  stroke(top,round(324,29,391,1041,16),'#fff9',2.1)
  disk(top,369,67,32,null,'#18678b9e',3)
  disk(top,369,67,34,null,'#defbff',2)
  // Stroke the merged network as a whole to avoid seams at T junctions.
  stroke(top,rails,'#0d658c8c',w*2+2.6)
  stroke(top,rails,edge,w*2)
  stroke(top,rails,'#3b9fc889',w*1.24)
  top.save();top.translate(-1.9*ratio,-1.9*ratio)
  stroke(top,rails,'#f5fffff0',w*.62)
  top.restore()
  return top.canvas
}

export function rulerShine(c,lid,x,y){
  c.clearRect(0,0,W,W)
  c.drawImage(lid,0,0)
  c.save()
  const glint=linear(c,310,10+240*y,820,690+200*x,'#fff0','#fff0','#fff','#fff1','#fff0','#fff0','#fff9','#fff0')
  stroke(c,shell(4),glint,6)
  stroke(c,round(322,27,395,1045,18),glint,4)
  c.clip(shell(2),'evenodd')
  // Two reflected window panes sweep over the cover with the tilt.
  const offset=240*x+310*y
  const light=c.createLinearGradient(311,40+offset,859,958+offset)
  for(const [t,a] of [[0,.04],[.16,.09],[.161,.26],[.235,.13],[.236,.035],[.25,.035],
    [.251,.17],[.27,.14],[.271,.012],[.6,.01],[.77,.08],[.771,.17],[.91,0],[1,.06]]){
    light.addColorStop(t,'rgba(255,255,255,'+a+')')
  }
  c.fillStyle=light;c.fillRect(308,10,490,1080)
  c.restore()
}
