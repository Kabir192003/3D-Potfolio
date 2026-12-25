// Makes "Downtown Drive.app" for Apple chips in app/out. First: npm run build, in the folder above.
import {packager} from '@electron/packager'
import {cpSync,existsSync,readdirSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {execFileSync} from 'node:child_process'
const here=fileURLToPath(new URL('.',import.meta.url)),game=here+'work/game'
rmSync(here+'work',{recursive:true,force:true});cpSync(here+'../dist',game,{recursive:true,filter:f=>!f.endsWith('dev.html')})
// The 4K surfaces, made by tools/fine/pack.py. Without them the app shows those of the website.
if(existsSync(here+'surfaces/list.json'))cpSync(here+'surfaces',game+'/surfaces',{recursive:true});else console.warn('No app/surfaces: this build has the small pictures only')
// The cars: yours has every triangle of its original (tools/cars/convert.py with WHOLE=1, into app/cars). Others
// on the road stay as they are: finer ones cost a quarter of the frame rate in the woods.
const cars=game+'/cars/';if(existsSync(here+'cars'))for(const f of readdirSync(here+'cars').filter(f=>f.endsWith('.car')))cpSync(here+'cars/'+f,cars+f);else console.warn('No app/cars: this build has the bodies of the website')
// The helper that shakes an Xbox controller on a cable.
execFileSync('xcrun',['swiftc','-O','-swift-version','5','-target','arm64-apple-macos12.0',here+'haptics/rumble.swift','-o',here+'work/rumble'],{stdio:'inherit'})
const [out]=await packager({dir:here,out:process.env.OUT||here+'out',overwrite:true,platform:'darwin',arch:'arm64',name:'Downtown Drive',icon:here+'icon.icns',appBundleId:'io.github.kabir192003.coastaldrive',appCategoryType:'public.app-category.racing-games',extraResource:[game,here+'work/rumble'],ignore:[/^\/work/,/^\/surfaces|^\/cars/,/^\/out/,/^\/build\.mjs/,/^\/haptics/,/^\/icon/],osxSign:{identity:'-',identityValidation:false,optionsForFile:()=>({hardenedRuntime:false})}})
rmSync(here+'work',{recursive:true,force:true});console.log(out)
