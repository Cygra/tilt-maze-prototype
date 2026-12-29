import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {maze,newBall,step,rulerLevel} from '../dist/world.js'
import {VIEW,W} from '../dist/volume.js'
import {firstRun} from '../taptap/demo.js'
import {Painter} from '../taptap/painter.js'
const game=maze(rulerLevel)
const run=firstRun(game)
for(let i=0;i<2;i++){
  const ball=newBall(game)
  let won=false,time=0
  for(const [x,y] of run){
    assert(Math.hypot(x,y)<=1.000001)
    for(let j=0;j<3&&!won;j++)won=step(game,ball,x,y,1/180).won
    time++
    if(won)break
  }
  assert(won)
  assert(time>=600&&time<=1500)
  console.log('Live ruler demo won in '+(time/60).toFixed(2)+'s')
}
const packs=await Promise.all(['zh-CN','en'].map(async language=>JSON.parse(await readFile(new URL('../taptap/locales/'+language+'.json',import.meta.url)))))
assert.deepEqual(Object.keys(packs[0]).sort(),Object.keys(packs[1]).sort())
for(const [key,value] of Object.entries(packs[0])){
  assert.deepEqual(JSON.stringify(value).match(/\{n\}/g),JSON.stringify(packs[1][key]).match(/\{n\}/g))
}
assert(!/[\u4e00-\u9fff]/.test(JSON.stringify(packs[1])))

// Check the printed corners at full deflection, including
// diagonals. The narrowest viewport has 1/1.98 board lengths of space.
const surface=()=>({style:{}})
const camera=Object.assign(Object.create(Painter.prototype),{
  sheet:surface(),glint:surface(),reduce:{matches:false},span:660
})
for(let i=0;i<360;i++){
  const angle=i*Math.PI/180
  camera.tilt(Math.cos(angle),Math.sin(angle),true)
  for(const x of [311,789])for(const y of [16,1084]){
    const [u,v]=camera.view.project(x,y,0)
    assert(Math.abs(u-VIEW/2)<W/1.98/2)
    assert(Math.abs(v-VIEW/2)<W*.505)
  }
}
camera.tilt(1,0,true)
assert(camera.view.yaw>.30)
for(let i=0;i<30;i++)camera.tilt(0,0)
assert.equal(camera.view.yaw,0)
camera.reduce.matches=true
camera.tilt(1,0,true)
assert(camera.view.yaw<.1)
