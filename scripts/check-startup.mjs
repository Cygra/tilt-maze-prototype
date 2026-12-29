import assert from 'node:assert/strict'
import {chromium,devices} from 'playwright-core'

const url='https://local.test/tilt-maze-prototype/'
const browser=await chromium.launch({channel:'chrome'})
try{
  const page=await browser.newPage(devices['iPhone 14'])
  page.setDefaultTimeout(8000)
  const errors=[],extras=[]
  page.on('pageerror',e=>errors.push(e.message))
  // No access to separately cached modules, CSS or optional assets.
  await page.route('**/*',route=>{
    const request=route.request()
    if(request.isNavigationRequest())return route.fulfill({path:'artifacts/pages/index.html'})
    if(['script','stylesheet'].includes(request.resourceType()))extras.push(request.url())
    return route.abort()
  })
  await page.addInitScript(()=>{
    delete Path2D.prototype.roundRect
    if(!location.search)HTMLCanvasElement.prototype.getContext=()=>{throw Error('Canvas unavailable')}
  })
  await page.goto(url)
  await page.waitForSelector('#startup:not([hidden])')
  assert.match(await page.innerText('#startup'),/Canvas unavailable/)
  await page.tap('#startup button')
  await page.waitForURL(url+'?retry=*')
  await page.waitForSelector('#calibration[open]')
  await page.tap('#skip')
  for(const n of [1,2,3]){
    if(n>1){
      await page.tap('#open-menu')
      await page.tap('#stages button:nth-child('+n+')')
      await page.tap('#ok')
    }
    assert.ok((await page.getAttribute('#board','aria-label')).includes('第 '+n+' 关'))
    assert(await page.locator('#tray').evaluate(canvas=>{
      const ctx=canvas.getContext('2d')
      return ctx.getImageData(canvas.width/2,canvas.height/2,1,1).data[3]>0
    }))
  }
  assert.equal(await page.locator('#startup').count(),0)
  assert.deepEqual(extras,[])
  assert.deepEqual(errors,['Canvas unavailable'])
  console.log('Pages starts and draws all three rulers with only HTML, including after a failed startup and retry.')
}finally{
  await browser.close()
}
