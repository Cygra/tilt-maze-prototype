import {readFile} from 'node:fs/promises'

// Serve the production files by default. Only the local regression suite and
// the old preview generator need the dormant course picker mounted.
export async function serveGame(page,url,withCourses=false){
  await page.route(url+'**',async route=>{
    const asset=route.request().url().slice(url.length)||'index.html'
    if(withCourses&&asset==='index.html'){
      const html=await readFile('dist/index.html','utf8')
      return route.fulfill({contentType:'text/html; charset=utf-8',body:html.replace(' data-ruler-only','')})
    }
    return route.fulfill({path:'dist/'+asset})
  })
}
