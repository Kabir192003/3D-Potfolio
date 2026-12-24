// Tells the game that it runs as the app, which starts with the Max graphics setting.
require('electron').contextBridge.exposeInMainWorld('driveApp',{version:1})
