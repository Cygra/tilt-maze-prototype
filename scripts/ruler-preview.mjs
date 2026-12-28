// Take an angled detail of the actual ruler, including the steel ball at rest.
import {writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {serveGame} from './local-game.mjs'

const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage({reducedMotion:'reduce'})
  const url='https://local.test/maze/'
  await serveGame(page,url)
  await page.goto(url)
  await page.waitForSelector('#board[data-kind=ruler]')
  const data=await page.evaluate(async()=>{
    const {W,VIEW}=await import('./volume.js')
    const canvas=document.createElement('canvas')
    canvas.width=420;canvas.height=240
    const c=canvas.getContext('2d')
    c.imageSmoothingQuality='high'
    c.translate(82,46);c.rotate(-.97);c.scale(.5,.5)
    c.translate(-W/2,0)
    for(const id of ['tray','face']){
      const layer=document.getElementById(id),width=W*layer.width/layer.height
      c.drawImage(layer,(W-width)/2,0,width,W)
    }
    c.drawImage(document.getElementById('marble'),(W-VIEW)/2,(W-VIEW)/2,VIEW,VIEW)
    return canvas.toDataURL('image/webp',.95).split(',')[1]
  })
  await writeFile('dist/previews/ruler.webp',Buffer.from(data,'base64'))
}finally{await browser.close()}
