import {build} from 'esbuild'
import {cp,mkdir,readFile,writeFile} from 'node:fs/promises'
import {join} from 'node:path'

// GitHub Pages caches each URL independently. Publish the frame, styles and
// all startup modules as one response so a phone can't mix two releases.
const out='artifacts/pages'
const {outputFiles:[script]}=await build({
  entryPoints:['dist/app.js'],bundle:true,format:'esm',target:'safari15.4',
  charset:'utf8',write:false
})
const html=await readFile('dist/index.html','utf8')
const css=await readFile('dist/app.css','utf8')
const page=html
  .replace('<link rel="stylesheet" href="app.css">',()=>`<style>\n${css}</style>`)
  .replace('<script type="module" src="app.js"></script>',()=>`<script type="module">\n${script.text}</script>`)
if(!page.includes(script.text)||!page.includes(css))throw Error('Could not inline the game')
await mkdir(out,{recursive:true})
// Keep the old URLs available for previously cached HTML and open tabs.
await cp('dist',out,{recursive:true})
await writeFile(join(out,'index.html'),page)
