import {build} from 'esbuild'
import {existsSync,readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
const maps=['asphalt_02_diff','asphalt_02_nor_gl','asphalt_02_rough','gravel_road_diff','gravel_road_nor_gl','leafy_grass_diff']
const surfaces=maps.map(id=>'data:image/jpeg;base64,'+read('textures/'+id+'_1k.jpg').toString('base64'))
// Car bodies made by tools/cars/convert.py.
const cars=Object.fromEntries(['g63','raptor','huracan','mini'].filter(id=>existsSync('models/'+id+'.car')).map(id=>[id,read('models/'+id+'.car').toString('base64')]))
const tyre='data:image/jpeg;base64,'+read('textures/tyre.jpg').toString('base64')
const js=(await build({entryPoints:['src/main.js'],define:{__SURFACES__:JSON.stringify(surfaces),__CARS__:JSON.stringify(cars),__TYRE__:JSON.stringify(tyre)},bundle:true,format:'esm',target:'es2020',minify:true,write:false})).outputFiles[0].text
let page=read('src/index.html','utf8').replace('FONTDATA',()=>read('node_modules/@fontsource/inter/files/inter-latin-800-normal.woff2').toString('base64')).replace('DRIVEJS',()=>js.replaceAll('</script','<\\/script'))

// Keep redistribution notices with the self-contained file, including offline copies.
const notices = ['three.txt', 'helvetiker.txt', 'inter.txt', 'rapier.txt','surfaces.txt','cars.txt']
  .map(name => name + '\n' + read('licenses/' + name, 'utf8'))
  .join('\n\n')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
write('dist/index.html', page.replace('</body>', () => '<template id="third-party-licenses"><pre>' + notices + '</pre></template></body>'))
