// The Mac app: shows the built game from its own files, full screen and without the internet.
const {app,BrowserWindow,ipcMain,Menu,protocol,session,shell,powerSaveBlocker}=require('electron')
const {readFile}=require('node:fs/promises'),{spawn}=require('node:child_process'),{existsSync,createReadStream}=require('node:fs'),{Readable}=require('node:stream'),path=require('node:path')
const packed=path.join(process.resourcesPath,'game'),root=existsSync(packed)?packed:path.join(__dirname,'..','dist')
const types={'.html':'text/html; charset=utf-8','.webp':'image/webp','.car':'application/octet-stream','.flac':'audio/flac','.json':'application/json','.js':'text/javascript','.wasm':'application/wasm'}
const HOME='game://drive/index.html'+(process.env.DRIVE_OPTIONS?'?'+process.env.DRIVE_OPTIONS:'')
// A proper origin of its own, so that saved progress stays with the app.
protocol.registerSchemesAsPrivileged([{scheme:'game',privileges:{standard:true,secure:true,supportFetchAPI:true,stream:true}}])
for(const [k,v] of [['force_high_performance_gpu'],['ignore-gpu-blocklist'],['autoplay-policy','no-user-gesture-required'],['disable-renderer-backgrounding']])v?app.commandLine.appendSwitch(k,v):app.commandLine.appendSwitch(k)
// The game used to be called Coastal Drive: progress stays where it was saved.
if(!app.commandLine.hasSwitch('user-data-dir'))for(const name of ['Coastal Drive','coastal-drive-app']){
 const old=path.join(app.getPath('appData'),name);if(existsSync(old)){app.setPath('userData',old);break}
}
if(!app.requestSingleInstanceLock())app.quit()
let win
// macOS does not pass vibration on to an Xbox controller on a cable. A small helper does.
let shaker,cable=false
const tell=on=>{cable=on;if(win&&!win.isDestroyed())win.webContents.send('cable',on)}
function shake(){
 const file=[path.join(process.resourcesPath,'rumble'),path.join(__dirname,'haptics','rumble')].find(existsSync);if(!file)return
 const p=shaker=spawn(file,{stdio:['pipe','pipe','ignore']}),end=()=>{if(shaker===p){shaker=null;tell(false)}}
 p.stdout.on('data',d=>tell(String(d).trim().endsWith('ready')));p.on('error',end);p.on('exit',end);p.stdin.on('error',()=>{})
}
ipcMain.on('cable',()=>tell(cable))
ipcMain.on('rumble',(e,v)=>{if(shaker&&cable&&Array.isArray(v)&&v.length===4&&v.every(Number.isFinite))shaker.stdin.write(v.map(x=>x.toFixed(2)).join(' ')+'\n')})
app.on('will-quit',()=>shaker?.stdin.end())
const outside=url=>{if(/^(https|mailto):/.test(url))shell.openExternal(url)}
function open(){
 win=new BrowserWindow({title:'Downtown Drive',width:1440,height:900,minWidth:960,minHeight:600,backgroundColor:'#0d1417',fullscreen:!process.env.DRIVE_WINDOW,show:false,webPreferences:{sandbox:true,contextIsolation:true,nodeIntegration:false,backgroundThrottling:true,preload:path.join(__dirname,'preload.cjs')}})
 win.once('ready-to-show',()=>win.show());win.on('closed',()=>win=null)
 win.webContents.setWindowOpenHandler(({url})=>{outside(url);return {action:'deny'}})
 win.webContents.on('will-navigate',(e,url)=>{if(!url.startsWith('game://drive/')){e.preventDefault();outside(url)}})
 win.loadURL(HOME)
}
app.on('second-instance',()=>{if(win){win.restore();win.focus()}})
app.on('window-all-closed',()=>app.quit())
app.whenReady().then(()=>{
 protocol.handle('game',async req=>{
  const file=path.normalize(path.join(root,decodeURIComponent(new URL(req.url).pathname)))
  if(!file.startsWith(root+path.sep))return new Response('',{status:403})
  // Some surfaces are hundreds of megabytes: hand them over piece by piece.
  if(file.endsWith('.astc'))return existsSync(file)?new Response(Readable.toWeb(createReadStream(file,{highWaterMark:1<<22})),{headers:{'content-type':'application/octet-stream'}}):new Response('',{status:404})
  try{return new Response(await readFile(file),{headers:{'content-type':types[path.extname(file)]||'application/octet-stream'}})}catch{return new Response('',{status:404})}
 })
 // Nothing in the game needs the internet, a camera or a microphone.
 const s=session.defaultSession
 s.webRequest.onBeforeRequest({urls:['http://*/*','https://*/*','ws://*/*','wss://*/*']},(d,done)=>done({cancel:true}))
 s.setPermissionRequestHandler((w,kind,done)=>done(['fullscreen','pointerLock'].includes(kind)))
 Menu.setApplicationMenu(Menu.buildFromTemplate([{role:'appMenu'},{role:'editMenu'},{label:'View',submenu:[{role:'togglefullscreen'},{role:'reload'},{role:'toggleDevTools'}]},{role:'windowMenu'}]))
 // A gamepad does not count as activity, so keep the screen awake.
 powerSaveBlocker.start('prevent-display-sleep');shake();open()
})
