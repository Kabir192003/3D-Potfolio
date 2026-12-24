// Pictures of cars for the cards in the garage: node tools/cars/picture.mjs <car>...
// Run it from the project folder after a build, and build again after it. It serves dist itself, opens
// the showroom in a hidden Chrome and writes models/pictures/<car>.webp, 720 by 405 on a clear ground.
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {existsSync,mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,normalize} from 'node:path'
const ids=process.argv.slice(2),chromePath=process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',sleep=ms=>new Promise(r=>setTimeout(r,ms))
if(!ids.length)throw Error('Say which car, by its id in the table of cars')
if(!existsSync('dist/index.html'))throw Error('Build the game first: node build.mjs')
const types={html:'text/html',js:'text/javascript',webp:'image/webp',css:'text/css',json:'application/json'}
const server=createServer((q,r)=>{const f=join('dist',normalize(decodeURIComponent(new URL(q.url,'http://a').pathname)).replace(/^[/\\]$/,'index.html'));if(!existsSync(f)||!/\.\w+$/.test(f)){r.writeHead(404);return r.end()}r.writeHead(200,{'content-type':types[f.split('.').pop()]||'application/octet-stream'});r.end(readFileSync(f))})
await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port+'/',profile=mkdtempSync(join(tmpdir(),'picture-'))
const chrome=spawn(chromePath,['--headless=new','--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--no-first-run','--disable-extensions','--user-data-dir='+profile,'--remote-debugging-port=0','--window-size=1280,720','about:blank'],{stdio:'ignore'})
let failed=0
const end=async()=>{chrome.kill();server.close();await sleep(400);try{rmSync(profile,{recursive:true,force:true})}catch{}process.exit(failed)}
setTimeout(()=>{console.log('Took too long');failed=1;end()},1000*(25+30*ids.length))
let port;while(!port){await sleep(150);try{port=readFileSync(join(profile,'DevToolsActivePort'),'utf8').split('\n')[0]}catch{}}
const page=(await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(t=>t.type==='page'),ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r)
let n=0;const wait=new Map();ws.onmessage=e=>{const m=JSON.parse(e.data);wait.get(m.id)?.(m.result);wait.delete(m.id)}
const send=(method,params={})=>new Promise(r=>{wait.set(++n,r);ws.send(JSON.stringify({id:n,method,params}))})
const run=async code=>{const r=await send('Runtime.evaluate',{expression:`(async()=>{${code}})()`,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value}
mkdirSync('models/pictures',{recursive:true})
for(const id of ids)try{
 await send('Page.navigate',{url:base+'?debug&menu=garage&bay=cars&quality=ultra&car='+id});await sleep(500)
 while(!await run(`return document.querySelector('#load')?.hidden===true&&!!window.game?.room()?.on&&game.game.bodied.has('${id}')`).catch(()=>false))await sleep(250)
 // Let the reflections of the room settle, then take it large and halve it for clean edges.
 const data=await run(`await new Promise(r=>setTimeout(r,2000));if(game.game.car!=='${id}')throw Error('No car called ${id}');const big=await game.room().portrait(game.renderer,'${id}',1440,810),c=document.createElement('canvas');c.width=720;c.height=405;const g=c.getContext('2d');g.imageSmoothingQuality='high';g.drawImage(big,0,0,720,405);return c.toDataURL('image/webp',.86)`)
 const file='models/pictures/'+id+'.webp',bytes=Buffer.from(data.split(',')[1],'base64');writeFileSync(file,bytes);console.log(file,(bytes.length/1024).toFixed(0)+' KB')
}catch(e){console.log(id,e.message);failed=1}
await end()
