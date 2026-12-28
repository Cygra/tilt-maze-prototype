// Local coordinates are in corridor widths, measured from the top centre.
// Trim sits behind the case. Each face is clipped to the playable field.
import {disk,stroke} from './finish.js'

const tau=Math.PI*2
function gradient(g,colors) {
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color))
  return g
}
const linear=(c,x,y,u,v,...colors)=>gradient(c.createLinearGradient(x,y,u,v),colors)
const radial=(c,x,y,r,...colors)=>gradient(c.createRadialGradient(x,y,0,x,y,r),colors)
const gold=(c,x,y,u,v)=>linear(c,x,y,u,v,'#9e501d','#ffcd66','#fff4b1','#d28829','#ffdc83','#a65119')
function shape(c,d,fill,edge,width) {
  const p=new Path2D(d)
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge)stroke(c,p,edge,width)
}
function local(c,x,y,scale,angle,draw) {
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(scale,scale)
  draw()
  c.restore()
}
function light(c,x,y,r,color) {
  disk(c,x,y,r,radial(c,x,y,r,color,'#ffb45715','#ffac4900'))
}
function gleam(c,x,y,r,color='#fff3c0'){
  local(c,x,y,r,0,()=>shape(c,'M0 -1 Q.065 -.08 .72 0 Q.065 .08 0 1 Q-.065 .08 -.72 0 Q-.065 -.08 0 -1',color))
}
function jewel(c,x,y,r,colors) {
  const rim=gold(c,x-r,y-r,x+r,y+r)
  disk(c,x,y+.018,r*1.09,'#271119a0')
  disk(c,x,y,r,rim,'#55270f',r*.085)
  disk(c,x,y,r*.78,radial(c,x-r*.23,y-r*.32,r,...colors),'#5c2e19',r*.075)
  disk(c,x-r*.23,y-r*.36,r*.15,'#fff9dfd9')
}
const garnet=['#ff8f77','#ef2939','#7d001f','#fb4544']
const jet=['#50607a','#14223b','#030d1f','#354869']
function star(c,x,y,r) {
  const points=Array.from({length:10},(_,i)=>{
    const a=i*tau/10,d=i%2 ? .445 : 1
    return [d*Math.sin(a),-d*Math.cos(a)]
  })
  local(c,x,y,r,0,()=>{
    const path=new Path2D()
    for(const p of points)path.lineTo(...p)
    path.closePath()
    stroke(c,path,'#67371c',.13)
    stroke(c,path,'#ffdd84',.083)
    const tones=['#f5b840','#fff7c5','#d08b30','#fff4ab','#cd761d','#fada60','#b96317','#ffda64','#eb9b24','#fffac2']
    points.forEach(([u,v],i)=>{
      const [a,b]=points[(i+1)%10]
      const p=new Path2D()
      p.moveTo(0,0);p.lineTo(u,v);p.lineTo(a,b);p.closePath()
      const tone=linear(c,0,0,(u+a)/2,(v+b)/2,tones[i],i%2?'#ffdf70':'#a45013',tones[i])
      c.fillStyle=tone;c.fill(p)
      stroke(c,p,tone,.015)
    })
    stroke(c,path,'#fff4b3',.028)
  })
}
function snowflake(c,x,y,r,color) {
  local(c,x,y,r,Math.PI/12,()=>{
    const branch=new Path2D('M0 0V1 M-.19 .67L0 .49L.19 .67 M-.16 .91L0 .75L.16 .91 M0 .36L.31 .18')
    for(let i=0;i<6;i++){
      stroke(c,branch,color,.062)
      c.rotate(tau/6)
    }
  })
}

// A cut star and a graduated string of tiny lights along each bough.
function treeTrim(c) {
  light(c,0,-.65,1.28,'#ffc34bba')
  shape(c,'M-.14 -.26L-.09 -.89H.09L.14 -.26Z',gold(c,-.14,0,.14,0))
  star(c,0,-1.01,.7)
  gleam(c,-.34,-1.15,.19)
  for(const [x,y,r] of [[-1.39,.38,.16],[1.62,-.23,.09],[2.39,.95,.21],[-2.78,.91,.08],[-4.5,3.2,.16],[5.1,5,.12],[-5.23,6.95,.1]]){
    light(c,x,y,r*2,'#f5b1459c')
    gleam(c,x,y,r)
  }
}
function garland(c,y,width,drop,lamps){
  const cord=new Path2D()
  cord.moveTo(-width,y)
  cord.quadraticCurveTo(0,y+2*drop,width,y)
  stroke(c,cord,'#021e1b',.063,.02)
  stroke(c,cord,gold(c,-width,y,width,y+drop),.031)
  for(let i=0;i<=lamps;i++){
    const t=i/lamps*2-1,x=t*width,v=y+drop*(1-t*t)
    if(i%4===2){
      shape(c,'M'+x+' '+v+'v.115',null,'#ffdd89',.025)
      jewel(c,x,v+.224,.155,garnet)
    }else{
      light(c,x,v,.29,'#ffba32d4')
      disk(c,x,v,.051,'#fffadc','#ffcc69',.015)
      if(i%3===0)gleam(c,x,v,.145)
    }
  }
}
function tree(c) {
  c.fillStyle='#052524'
  c.fillRect(-6,0,12,12)
  // Layered, engraved fir sprays on an emerald enamel ground.
  for(const [y,h,w] of [[0,3,3.15],[3,3,4.2],[6,4,5.5]]){
    c.fillStyle=radial(c,-w*.26,y+h*.46,w*1.08,'#11745a','#0a5746','#053831','#012824')
    c.fillRect(-6,y,12,h)
    c.fillStyle=linear(c,0,y,0,y+h,'#021b23a1','#187b6200','#03262642')
    c.fillRect(-6,y,12,h)
    for(const sign of [-1,1]){
      c.save()
      c.translate(0,y)
      c.scale(sign,1)
      for(let i=-2;i<5;i++){
        local(c,0,h*(i*.23-.2),1,.36,()=>{
          const sprig=new Path2D()
          sprig.moveTo(0,0);sprig.quadraticCurveTo(w*.5,.7,w,.22)
          for(let j=0;j<40;j++){
            const t=j/40,x=t*w,v=t*(1.4-1.18*t)
            for(const s of [-1,1]){
              sprig.moveTo(x,v)
              sprig.quadraticCurveTo(x+.18,v+s*.18,x+.45,v+s*.22)
            }
          }
          stroke(c,sprig,'#9edb9c25',.017)
        })
      }
      c.restore()
    }
  }
  c.fillStyle=linear(c,-1.5,0,1.5,0,'#231524','#743b23','#ae6d32','#5f301d','#301926')
  c.fillRect(-2,10,4,2)
  for(let i=-7;i<=7;i++){
    shape(c,'M'+(i*.2)+' 10v1.5',null,'#28151263',.036)
  }
  garland(c,1.76,1.92,.63,12)
  garland(c,4.37,2.95,.98,16)
  garland(c,7.41,3.54,1.01,20)
  for(const [x,y,r] of [[-1,1.38,.2],[1,1.38,.2],[-2,2.54,.19],[2,2.54,.19],[0,3.46,.22],
    [-2.76,5.49,.21],[2.76,5.49,.21],[-1,6.51,.2],[1,6.51,.2],[-3,8.47,.19],[3,8.47,.19],
    [-4.34,9.54,.25],[4.34,9.54,.25],[0,9.44,.24]]){
    light(c,x,y,.36,'#f4b6428c')
    star(c,x,y,r)
  }
  for(const [x,y] of [[0,1.66],[1.04,3.45],[-1.83,4.13],[2.25,6.85],[-2,7.38],[-3.8,8.6],[3.79,8.55],[-1.16,9.6],[1.7,9.4]]){
    gleam(c,x,y,.135)
  }
}

// The branches and free end of the scarf extend outside the cast rim.
function snowTrim(c) {
  for(const sign of [-1,1]){
    c.save()
    c.scale(sign,1)
    const twig=new Path2D('M3.8 10Q4.87 8.92 5.51 7.86L5.62 7.12 M5.46 7.98L6.36 7.48 M4.87 8.76L5.98 8.58 M5.12 8.46L4.91 7.57')
    stroke(c,twig,'#381919',.24,.05)
    stroke(c,twig,gold(c,4,8,6.4,9.3),.206)
    stroke(c,twig,'#7e411e',.098)
    stroke(c,twig,'#efb46b',.04,-.032)
    shape(c,'M5.54 7.88Q5.81 7.48 6.33 7.39 M5.07 8.62Q5.4 8.39 5.95 8.46',null,'#ebf8ff',.09)
    for(const [x,y] of [[5.62,7.12],[6.36,7.48],[5.98,8.58],[4.91,7.57]])disk(c,x,y,.065,'#fff7dc')
    c.restore()
  }
  const silk=linear(c,3,0,6.4,0,'#6e0721','#e22c41','#8d1026','#ed4850','#af1328')
  const tail='M2.3 7.53 C4.34 7.68 4.36 5.04 6.57 5.89 L6.32 6.8 C4.59 6.08 4.2 8.76 2.3 8.28Z'
  shape(c,tail,silk,'#641923',.055)
  c.save()
  c.clip(new Path2D(tail))
  for(let x=2.75;x<6.86;x+=.112)shape(c,'M'+x+' 5.5l-.56 3',null,'#ffcd932f',.055)
  for(const [x,y] of [[3.38,7.67],[3.91,7.3],[4.41,6.86],[4.94,6.47],[5.47,6.23]])gleam(c,x,y,.127)
  c.restore()
  shape(c,'M2.3 7.57 C4.34 7.72 4.36 5.08 6.57 5.93',null,'#ff9384',.05)
  shape(c,'M2.3 8.18 C4.2 8.66 4.59 5.98 6.32 6.7',null,'#ffca76',.044)
  for(const x of [5.9,6.13])shape(c,'M'+x+' 5.725l-.24 .88',null,'#f4cd88',.079)
  for(let i=0;i<8;i++){
    const y=5.91+i*.115,x=6.56-i*.03
    shape(c,'M'+x+' '+y+'l.31 .12',null,i%2?'#ffbd65':'#ca3940',.061)
  }
  for(const [x,y,r] of [[-4.55,2,.35],[4.8,3.4,.31],[-5.6,5.83,.23],[5.6,11.72,.26],[-3.9,13.42,.17],[3,.26,.17]]){
    snowflake(c,x,y,r,'#cce8ffb5')
    light(c,x,y,r*1.5,'#c4ebff40')
  }
}
function snowman(c) {
  c.fillStyle=radial(c,-1.25,9.6,5.4,'#fffef7','#ebfafb','#c6e4f5','#94bdd6','#5480ac')
  c.fillRect(-5,0,10,15)
  c.fillStyle=radial(c,-.59,4.53,3.77,'#fffef9','#fbfbf2','#d9eef2','#a3c8df','#75a4c7')
  c.fillRect(-4,2.5,8,5.2)
  for(const [x,y,r] of [[-2.81,9.86,.51],[3.11,11.8,.51],[-1.99,12.77,.36],[1.98,9.8,.35],[-3.34,11.8,.28],[.81,13.7,.24]]){
    snowflake(c,x,y,r,'#5d99ba94')
    snowflake(c,x,y-.034,r,'#fffef5')
  }
  // Top hat with a ruby silk band and a lacquered brim.
  c.fillStyle=linear(c,-2,0,2,0,'#10172e','#324767','#1b2a43','#0b1228','#293854')
  c.fillRect(-4,0,8,2.8)
  c.fillStyle=linear(c,-2,0,2,0,'#721529','#ed4950','#c31230','#8f0c28','#de3744')
  c.fillRect(-2,1.19,4,.81)
  c.fillStyle=linear(c,0,2,0,2.8,'#3d536c','#192639','#071120')
  c.fillRect(-4,2,8,.8)
  shape(c,'M-2 1.2H2 M-3.3 2H3.3 M-3.3 2.69H3.3',null,gold(c,-2,1,2,2),.044)
  for(const angle of [-.5,.65,1.65]){
    local(c,1.32,1.57,1,angle,()=>shape(c,'M0 0Q-.12 -.28 -.34 -.29Q-.13 -.44 0 -.82Q.11 -.5 .32 -.37Q.08 -.31 0 0Z','#167155','#b8cf7c',.024))
  }
  for(const [x,y] of [[1.15,1.53],[1.41,1.47],[1.33,1.7]])jewel(c,x,y,.145,garnet)
  for(const sign of [-1,1]){
    const x=sign*1.14
    disk(c,sign*1.94,5.2,.64,radial(c,sign*1.94,5.2,.64,'#fa8879','#ffb19788','#ffaba100'))
    disk(c,x,4.56,.286,'#91bbcb')
    disk(c,x,4.52,.26,radial(c,x-.05,4.36,.31,...jet))
    disk(c,x-.07,4.42,.075,'#fff')
    disk(c,x+.091,4.59,.031,'#fff')
  }
  shape(c,'M-.12 4.72 Q-.72 5.06 -.1 5.34 L.95 5.1Z','#597ea066')
  shape(c,'M-.15 4.65Q-.67 4.96 -.15 5.26Q.45 5.18 .99 4.98Q.5 4.82 -.15 4.65Z',
    linear(c,0,4.64,0,5.26,'#ffcc67','#ff9227','#db4e08','#943011'),'#b84f1b',.025)
  shape(c,'M-.13 4.78L.61 4.96',null,'#ffe387',.04)
  for(let i=-3;i<=3;i++){
    const x=i*.428,y=5.88-x*x*.258
    disk(c,x,y,.105,radial(c,x-.035,y-.04,.134,...jet))
  }
  // Ribbed scarf and buttonholes on the snowy body.
  c.fillStyle=linear(c,0,7.06,0,8.49,'#781223','#ec4851','#c11935','#930f30','#5a0c1e')
  c.fillRect(-3,7.07,6,1.34)
  for(let i=-25;i<=25;i++)shape(c,'M'+(i*.112)+' 7.1l-.13 1.3',null,'#ffad832b',.05)
  for(const y of [7.2,7.36,8.09,8.24])shape(c,'M-3 '+y+'h6',null,'#ffc986',.052)
  for(let i=-5;i<=5;i++)gleam(c,.42*i,7.72,.139)
  for(const y of [9.05,10.85,12.65])jewel(c,0,y,.233,jet)
}

// A braided hanger, six turned end caps and a silk fringe on the reverse.
function fuse(c,y,lit,up){
  c.save()
  c.translate(6.02,y)
  c.scale(1,up)
  c.beginPath()
  c.ellipse(-.18,0,.64,1.47,0,0,tau)
  c.fillStyle=gold(c,0,-1.4,0,1.4);c.fill()
  c.strokeStyle='#713515';c.lineWidth=.05;c.stroke()
  c.beginPath()
  c.ellipse(-.07,0,.395,1.24,0,0,tau)
  c.fillStyle=radial(c,.07,.1,1.18,'#200d16','#5d1422','#a23327');c.fill()
  c.strokeStyle='#802111';c.stroke()
  disk(c,.11,0,.171,'#230f13','#ecaf4c',.052)
  const cord=new Path2D('M.1 0C.83 .15 .86 -.86 1.59 -.84')
  stroke(c,cord,'#572721',.16)
  stroke(c,cord,'#f0b964',.11)
  c.save()
  c.setLineDash([.051,.066])
  stroke(c,cord,'#ba481e',.1)
  c.restore()
  c.translate(1.59,-.84)
  if(lit){
    light(c,0,0,1.79,'#ff983fbf')
    light(c,0,0,.75,'#ffc763')
    for(let i=0;i<17;i++){
      c.rotate(2.4)
      const size=.58+.42*Math.cos(i*4.52)
      shape(c,'M0 .14L.048 .29L0 '+size+'Z',i%3?'#ffba3d':'#fff9b4')
      disk(c,0,size+.13,.032,'#ffdd7f')
    }
    gleam(c,0,0,.82)
    disk(c,0,0,.14,'#fffbea')
  }else{
    disk(c,0,0,.075,'#ffb33c')
    light(c,0,0,.26,'#ff9b23')
  }
  c.restore()
}
function crackersTrim(c) {
  const loop=new Path2D('M0 0C-1.8 -2.04 1.8 -2.04 0 -.03')
  stroke(c,loop,'#592410',.3)
  stroke(c,loop,gold(c,-.6,0,.58,0),.245)
  stroke(c,loop,'#a71b24',.129)
  for(const sign of [-1,1]){
    c.save()
    c.scale(sign,1)
    for(let i=0;i<3;i++)fuse(c,6.4+i*4.35,i===(sign===1?0:1),i===1?-1:1)
    c.restore()
  }
  for(const side of [-1,1,0]){
    local(c,side*.86,17.17,side ? .74 : 1,-side*.22,()=>{
      const thread=linear(c,-.43,0,.43,0,'#65142a','#ef2731','#ff8541','#ae121c','#6a0a1f')
      for(let i=-7;i<=7;i++){
        const x=i*.058
        shape(c,'M'+x*.49+' .2L'+x+' '+(1.34+.15*Math.cos(i*.25)),null,thread,.052)
      }
      shape(c,'M-.16 -.6H.16L.24 .48H-.24Z',gold(c,-.23,0,.23,0))
      shape(c,'M-.22 .32H.22 M-.21 .23H.21',null,'#6e2417',.04)
      jewel(c,0,0,.16,garnet)
    })
  }
}
function plum(c,x,y,r) {
  local(c,x,y,r,0,()=>{
    for(let i=0;i<5;i++){
      c.rotate(tau/5)
      shape(c,'M0 -.12C-.99 -.6 -.26 -1.14 0 -.92C.36 -1.12 .91 -.47 0 -.12','#ffe28438','#ffda7b',.047)
      shape(c,'M0 -.12V-.48',null,'#ffe29b',.044)
      disk(c,0,-.48,.065,'#ffe391')
    }
    disk(c,0,0,.175,'#ffcc57')
  })
}
function seal(c) {
  local(c,0,1.405,1,0,()=>{
    const plate='M0 -.64L.69 0L0 .64L-.69 0Z'
    shape(c,plate,'#8e071c','#571025',.13)
    shape(c,plate,linear(c,0,-.6,0,.6,'#be1026','#e83625','#7a021d'),gold(c,-.63,0,.63,0),.069)
    // A single engraved 福, kept inside the clear space between the rails.
    shape(c,'M-.237 -.262L-.172 -.2 M-.32 -.129H-.14Q-.19 .003 -.325 .102 M-.212 -.008V.241 M-.21 .005L-.126 .092 M-.071 -.248H.292 M-.035 -.167H.246V-.046H-.035Z M-.079 .023H.294V.232H-.079Z M-.072 .126H.294 M.105 .023V.223',
      null,'#fff2a4',.047)
  })
}
function crackers(c) {
  c.fillStyle=linear(c,-2,0,2,0,'#5e0923','#ad1b29','#650a1b','#a71626','#520614')
  c.fillRect(-6,0,12,17)
  // Stamped wave pattern in the red lacquer.
  const waves=new Path2D()
  for(let i=0;i<54;i++)for(let j=0;j<9;j++){
    const x=(j+(i%2)*.5)*.5,y=i*.27
    for(const r of [.12,.177,.235]){
      waves.moveTo(x-r,y)
      waves.arc(x,y,r,Math.PI,tau)
    }
  }
  for(const side of [-1,1]){
    c.save()
    c.scale(side,1)
    const braid=new Path2D('M1 2.96V15.22')
    stroke(c,braid,'#56081c',.41)
    stroke(c,braid,linear(c,.82,0,1.18,0,'#891026','#df392b','#f45630','#aa131d','#69091c'),.36)
    const thread=new Path2D()
    for(let y=3;y<15.2;y+=.17){
      thread.moveTo(.84,y)
      thread.lineTo(1,y+.116)
      thread.lineTo(1.16,y)
    }
    stroke(c,thread,'#ffbf617a',.03)
    c.transform(1,.55,0,1,1.5,0)
    for(const y of [3,7.35,11.7]){
      c.fillStyle=linear(c,0,y,0,y+2.4,'#7c0b19','#de2824','#fa5334','#d8211b','#a30921','#5c081d')
      c.fillRect(-.02,y,4.14,2.4)
      c.save()
      c.beginPath()
      c.rect(0,y,4.1,2.4)
      c.clip()
      stroke(c,waves,'#ffd28440',.015)
      const foiling=gold(c,0,y,0,y+2.4)
      for(const x of [.16,3.5]){
        c.fillStyle='#871622'
        c.fillRect(x-.04,y,.4,2.4)
        c.fillStyle=foiling
        c.fillRect(x,y,.32,2.4)
        c.fillRect(x+(x<1?.421:-.171),y,.071,2.4)
        for(let i=0;i<10;i++)disk(c,x+.16,y+.127+i*.238,.052,'#9b381b')
      }
      for(const [x,v] of [[1.46,.57],[2.52,1.77]]){
        local(c,x,y+v,1,0,()=>{
          c.transform(1,-.55,0,1,0,0)
          plum(c,0,0,.386)
        })
      }
      c.restore()
    }
    c.restore()
  }
  for(const y of [6.335,10.7,14.65]){
    local(c,0,y,y>14 ? .64 : 1,0,()=>{
      const knot=new Path2D('M0 -.75L.32 -.41L0 -.06L-.32 -.41Z M0 -.46L.32 0L0 .46L-.32 0Z M0 .75L.32 .41L0 .06L-.32 .41Z')
      stroke(c,knot,'#570f1d',.115)
      stroke(c,knot,gold(c,0,-.78,0,.78),.071)
      jewel(c,0,0,.172,garnet)
    })
  }
  for(const x of [-1.59,1.59])plum(c,x,1.99,.325)
  seal(c)
}

export const winterArt={
  tree:{face:tree,trim:treeTrim},
  snowman:{face:snowman,trim:snowTrim},
  crackers:{face:crackers,trim:crackersTrim}
}
