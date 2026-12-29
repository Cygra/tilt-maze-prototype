import {build} from 'esbuild'
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const out=process.env.TAPTAP_OUT||'artifacts/taptap'
const read=file=>readFile(file,'utf8')
const json=async file=>JSON.parse(await read(file))
const cfg=await json('taptap/game.json')
const zh=await json('taptap/locales/zh-CN.json')
const en=await json('taptap/locales/en.json')
assert.deepEqual(Object.keys(zh).sort(),Object.keys(en).sort())
assert.deepEqual(Object.keys(zh._meta).sort(),Object.keys(en._meta).sort())
for(const pack of [zh,en])assert.equal(pack._meta.title,'tilt maze')
assert.equal(cfg.slug,'tilt-maze')
const {outputFiles:[script]}=await build({entryPoints:['taptap/app.js'],bundle:true,format:'esm',target:'safari15.4',charset:'utf8',write:false})
const css=(await read('dist/app.css')).split('/* Archived courses')[0]+await read('taptap/style.css')
const original=await read('dist/index.html')
const html=original.slice(0,original.indexOf('<noscript>'))
  .replace('<link rel="stylesheet" href="app.css">',()=>'<link rel="preload" href="ruler-1.webp" as="image" crossorigin="anonymous">\n<style>'+css+'</style>')
  .replace(/<template id="course-ui">[\s\S]*?<dialog id="modal"/,'<dialog id="modal"')
  .replace(/<button class="primary" id="authorize".*?<\/button>/,'')
  .replaceAll('重力迷宫',zh._meta.title)
  .replace(' autofocus','')
  .replace('<div id="board"', '<div data-feed-anchor id="board"')
  .replace(/<canvas id="trim"[\s\S]*?<canvas id="face"/,'<div id="paper"><canvas id="tray"></canvas><div id="glint"></div></div>\n        <canvas id="face"')
  .replace('</main>',`<template id="tilt-notice"><aside id="leveling">
      <svg aria-hidden="true"><use href="#device"/></svg>
      <div role="status"><strong id="leveling-title"></strong><div id="leveling-tip"></div></div>
      <progress id="leveling-bar" value="0" max="100"></progress>
    </aside></template>
  </main>
  <div id="cue">
    <span id="demo-motion" aria-hidden="true" hidden>
      <span id="demo-phone"></span>
      <svg id="direction" viewBox="0 0 24 24"><path d="M3 12H21M14 5l7 7-7 7"/></svg>
    </span>
    <span id="cue-text"></span>
  </div>`)
  +'<script type="module">\n'+script.text+'</script>\n</body></html>\n'
assert(html.includes('id="paper"')&&html.includes('data-feed-anchor')&&!html.includes('id="course-ui"'))
// Restore the public game ID on clean builds. The CLI may have a newer
// publication in progress, so never overwrite its working copy.
await mkdir(out,{recursive:true})
if(!process.env.TAPTAP_OUT)await cp('taptap/.taptap-play.json',join(out,'.taptap-play.json'),{force:false})
await cp('taptap/art',out,{recursive:true})
for(const item of ['dist/sounds','dist/numerals.ttf','dist/numerals-license.txt','dist/emblem.svg','taptap/locales']){
  await cp(item,join(out,item.split('/').pop()),{recursive:true})
}
await writeFile(join(out,'game.json'),JSON.stringify({...zh._meta,...cfg},null,2)+'\n')
await writeFile(join(out,'index.html'),html)
