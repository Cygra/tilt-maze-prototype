// Festive inlays are flush with the felt. Coordinates use corridor units from the top edge.
import {disk,stroke} from './finish.js'

function gradient(g,...colors) {
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
function star(c,x,y,r,color) {
  c.beginPath()
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5, d=i%2?r*.48:r
    c.lineTo(x+d*Math.sin(a),y-d*Math.cos(a))
  }
  c.closePath()
  c.fillStyle=color
  c.fill()
}
function tree(c) {
  c.fillStyle=gradient(c.createLinearGradient(-4,0,4,11),'#148061','#04563e','#06372e')
  c.fillRect(-6,0,12,10)
  c.fillStyle='#793821'
  c.fillRect(-2,10,4,2)
  star(c,0,.54,.49,'#ffdc7d')
  for(const [y,width] of [[2.5,2],[5.5,3],[9.5,4]]){
    const cord=new Path2D()
    cord.moveTo(-width,y-.38)
    cord.quadraticCurveTo(0,y+.68,width,y-.38)
    stroke(c,cord,'#ffe794b3',.026)
    for(let x=-width;x<=width;x+=2){
      const v=y+.28-.51*(x/width)**2
      c.fillStyle='#facf79'
      c.fillRect(x-.055,v-.23,.11,.13)
      const red=(x+width)%4===0
      const enamel=gradient(c.createRadialGradient(x-.06,v-.07,0,x,v,.195),'#fff7c4',
        red?'#ff6562':'#ffdf6e',red?'#cb1934':'#eca128',red?'#84152a':'#a35713')
      disk(c,x,v,.18,enamel,'#ffdc85',.017)
    }
  }
  for(const [x,y] of [[-1,1.55],[1,1.45],[-1,3.6],[2,4.6],[-2,4.4],[0,6.6],[-3,7.5],[3,7.6],[-1,8.4],[1,8.3]]){
    star(c,x,y,.14,'#ffe59d')
  }
}
function snowman(c) {
  c.fillStyle=gradient(c.createRadialGradient(-1,7,0,0,7,6),'#edfaff','#b7e4f5','#73b5d1')
  c.fillRect(-5,0,10,13)
  c.fillStyle=gradient(c.createLinearGradient(-3,0,3,1),'#102038','#364d68','#10152a')
  c.fillRect(-4,0,8,2.8)
  c.fillStyle='#c93142'
  c.fillRect(-2,1.19,4,.63)
  c.fillRect(-3,5.8,6,1)
  c.fillRect(1.55,6.5,.9,2.58)
  c.fillStyle='#ffcd76'
  for(const y of [1.23,1.72,5.92,6.62,8.72,8.91]) c.fillRect(-3+(y>8?4.55:0),y,y>8?.9:6,.065)
  for(const x of [-1,1]){
    disk(c,x,3.41,.204,'#182837')
    disk(c,x-.056,3.34,.05,'#fff')
    disk(c,2*x,4.28,.23,'#f98c86')
  }
  c.fillStyle='#e6681d'
  c.fill(new Path2D('M-.08 4.08 L.46 4.32 L-.08 4.5 Q-.44 4.29 -.08 4.08'))
  for(const x of [-1,-.67,-.32,0,.32,.67,1]) disk(c,x,5.36-.34*x*x,.075,'#22394b')
  for(const y of [7.3,9.3,11.3]){
    disk(c,0,y,.19,'#203859','#4f7a95',.025)
    for(const x of [-.055,.055]) disk(c,x,y,.029,'#acceeb')
  }
  for(const [x,y] of [[-2,7.4],[3,9.3],[-3,10.2],[1,10.4],[-1,12.32]]){
    c.save()
    c.translate(x,y)
    for(let i=0;i<6;i++){
      stroke(c,new Path2D('M0 0V.27M-.07 .14L0 .2L.07 .14'),'#ffffffcc',.03)
      c.rotate(Math.PI/3)
    }
    c.restore()
  }
}
function crackers(c) {
  c.fillStyle=gradient(c.createLinearGradient(-2,0,2,0),'#8a111d','#e33326','#971020')
  c.fillRect(-6,0,12,17)
  const gold=gradient(c.createLinearGradient(0,0,1,2),'#fe9f29','#fff0a4','#ffbf42')
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    c.transform(1,.55,0,1,1.5,-.825)
    for(const y of [3,7.35,11.7]){
      c.fillStyle=gradient(c.createLinearGradient(0,y,0,y+2.4),'#a41420','#fc4932','#db211e','#8c0d21')
      c.fillRect(0,y,4,2.4)
      c.fillStyle=gradient(c.createLinearGradient(0,y,0,y+2.4),'#cf711a','#fff1a0','#f4ae2b','#d58318')
      for(const x of [.12,3.61]) c.fillRect(x,y,.27,2.4)
      for(const x of [.47,3.46]) c.fillRect(x,y,.07,2.4)
      for(const x of [1.5,2.5]) star(c,x,y+(x===1.5?.48:1.72),.19,'#ffcf51')
    }
    c.restore()
  }
  // Gold knot and a small 福 seal on the red paper.
  for(const y of [1.5,6.375,10.725,14.675]){
    c.save()
    c.translate(0,y)
    c.rotate(Math.PI/4)
    c.fillStyle=gold
    c.fillRect(-.31,-.31,.62,.62)
    c.restore()
    c.save()
    c.translate(0,y)
    c.scale(.01,.01)
    stroke(c,new Path2D('M-18 -23L-14 -18 M-24 -11H-9L-24 6 M-16 0V21 M-14 1L-9 7 M-3 -21H22 M0 -13H19V-5H0Z M-2 2H21V21H-2Z M-2 11H21 M9 2V21'),'#ab1314',3.6)
    c.restore()
  }
}

export const winterArt={tree,snowman,crackers}
