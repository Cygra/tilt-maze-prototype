// Use the game's own front-facing planes for the picker. Leave out the moving
// steel ball and the perspective side faces, as on the classic thumbnails.
import {writeFile} from 'node:fs/promises'
import {chromium} from 'playwright-core'
import {sizes} from '../dist/world.js'
import {serveGame} from './local-game.mjs'

const browser=await chromium.launch({channel:'chrome'})
try {
  const page=await browser.newPage({reducedMotion:'reduce'})
  const url='https://local.test/maze/'
  await serveGame(page,url,true)
  await page.goto(url)
  await page.waitForSelector('#board[data-kind=ruler]')
  if(await page.isVisible('#skip'))await page.click('#skip')
  for(const [i,spec] of sizes.entries()){
    if(!spec.rows)continue
    await page.click('#open-menu')
    await page.click('#levels')
    await page.click('.course[aria-label^="第 '+(i+1)+' 关"]')
    await page.click('#ok')
    await page.waitForSelector('#board[data-kind="'+spec.kind+'"]')
    const jpeg=await page.evaluate(()=>{
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=152
      const c=canvas.getContext('2d')
      c.fillStyle='#151b26'
      c.fillRect(0,0,152,152)
      c.imageSmoothingQuality='high'
      const trim=document.getElementById('trim'),tray=document.getElementById('tray')
      const pad=(trim.width-tray.width)/2
      const image=trim.getContext('2d').getImageData(0,0,trim.width,trim.height)
      let top=trim.height,bottom=0
      for(let i=3;i<image.data.length;i+=4){
        if(image.data[i]<96)continue
        const y=Math.floor(i/4/image.width)
        top=Math.min(top,y)
        bottom=Math.max(bottom,y)
      }
      top=Math.min(top,pad)
      bottom=Math.max(bottom,trim.height-pad)
      const k=148/(bottom-top)
      c.translate(76,76-k*(top+bottom)/2)
      c.scale(k,k)
      c.drawImage(trim,-trim.width/2,0)
      for(const surface of [tray,document.getElementById('face')]){
        c.drawImage(surface,-surface.width/2,pad)
      }
      return canvas.toDataURL('image/jpeg',.94).split(',')[1]
    })
    await writeFile('dist/previews/preview'+i+'.jpg',Buffer.from(jpeg,'base64'))
    console.log(spec.name)
  }
} finally {
  await browser.close()
}
