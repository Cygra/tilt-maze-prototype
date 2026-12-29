// Render the game's actual print, clear lid and steel at build time. The
// runtime still projects the board, rolls the ball and renders highlights.
import {chromium} from 'playwright-core'
import {writeFile,mkdir} from 'node:fs/promises'
import {serveGame} from './local-game.mjs'

await mkdir('taptap/art',{recursive:true})
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage()
  const url='https://local.test/maze/'
  await serveGame(page,url)
  await page.goto(url)
  await page.waitForSelector('#board[data-kind=ruler]')
  const images=await page.evaluate(async()=>{
    const {W,VIEW}=await import('./volume.js')
    const {maze,rulerLevel,newBall}=await import('./world.js')
    const {Painter}=await import('./board.js')
    const painter=new Painter(document.createElement('canvas'),document.createElement('canvas'))
    const result={}
    function surface(w,h){
      const el=document.createElement('canvas')
      el.width=w;el.height=h
      const ctx=el.getContext('2d',{willReadFrequently:true})
      ctx.imageSmoothingQuality='high'
      return ctx
    }
    const encode=(ctx,q=.94)=>ctx.canvas.toDataURL('image/webp',q).split(',')[1]
    for(let i=1;i<=3;i++){
      const game=maze(rulerLevel+i-1)
      painter.board(game)
      const c=surface(550,1100)
      c.translate(-W/4,0)
      c.drawImage(painter.c.canvas,W/4,0,W/2,W)
      c.drawImage(painter.lid,0,0)
      result['ruler-'+i]=encode(c,.89)
      if(i!==1)continue
      const cover=surface(600,800)
      const g=cover.createLinearGradient(0,0,560,800)
      g.addColorStop(0,'#f2fcff');g.addColorStop(1,'#97cbe6')
      cover.fillStyle=g;cover.fillRect(0,0,600,800)
      cover.strokeStyle='#237dac2a';cover.lineWidth=1.6
      for(let m=0;m<820;m+=38){
        cover.beginPath();cover.moveTo(m,0);cover.lineTo(m,800);cover.moveTo(0,m);cover.lineTo(600,m);cover.stroke()
      }
      cover.translate(289,384);cover.rotate(-.43);cover.scale(1.5,1.5);cover.translate(-525,-401)
      cover.shadowColor='#07345169';cover.shadowBlur=30;cover.shadowOffsetX=8;cover.shadowOffsetY=18
      cover.drawImage(c.canvas,W/4,0,W/2,W)
      cover.shadowColor='transparent'
      const ball=newBall(game)
      ball.x=-.5;ball.y=-5
      painter.ball(ball)
      const [cx,cy]=painter.unit([ball.x,ball.y])
      const radius=game.radius*painter.k
      const [x,y,s]=painter.view.project(cx,cy,radius)
      const r=radius*s*1.65
      const marble=painter.b.canvas
      cover.drawImage(marble,x-r,y-r,2*r,2*r,cx-r,cy-r,2*r,2*r)
      result.cover=encode(cover,.95)
    }
    return result
  })
  for(const [name,data] of Object.entries(images))await writeFile('taptap/art/'+name+'.webp',Buffer.from(data,'base64'))
}finally{await browser.close()}
