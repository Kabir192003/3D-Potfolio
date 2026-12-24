// Makes "Coastal Drive.app" for Apple chips in app/out. First: npm run build, in the folder above.
import {packager} from '@electron/packager'
import {cpSync,rmSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
const here=fileURLToPath(new URL('.',import.meta.url)),game=here+'work/game'
rmSync(here+'work',{recursive:true,force:true});cpSync(here+'../dist',game,{recursive:true,filter:f=>!f.endsWith('dev.html')})
const [out]=await packager({dir:here,out:process.env.OUT||here+'out',overwrite:true,platform:'darwin',arch:'arm64',name:'Coastal Drive',icon:here+'icon.icns',appBundleId:'io.github.kabir192003.coastaldrive',appCategoryType:'public.app-category.racing-games',extraResource:[game],ignore:[/^\/work/,/^\/out/,/^\/build\.mjs/,/^\/icon/],osxSign:{identity:'-',identityValidation:false,optionsForFile:()=>({hardenedRuntime:false})}})
rmSync(here+'work',{recursive:true,force:true});console.log(out)
