// Tells the game that it runs as the app, which starts with the Max graphics setting.
const {contextBridge,ipcRenderer}=require('electron')
// cable: there is an Xbox controller on a cable, which only the app can shake (haptics/rumble.swift).
let cable=false;ipcRenderer.on('cable',(e,on)=>{cable=on});ipcRenderer.send('cable')
contextBridge.exposeInMainWorld('driveApp',{version:1,cable:()=>cable,rumble:(...v)=>ipcRenderer.send('rumble',v.slice(0,4).map(Number))})
