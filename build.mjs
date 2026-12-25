import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync,readdirSync,copyFileSync,rmSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
// Road scans packed by tools/roads/pack.py: colour and slope of each surface.
const roads=[0,1,2,3,4,5,6].flatMap(i=>['c','d'].map(k=>'data:image/webp;base64,'+read(`textures/roads/${i}${k}.webp`).toString('base64')))
// Palm leaves drawn by tools/palms/draw.py: colour, cover and slope of each sheet, then the bark scan.
const palms=['0c','0a','0d','1c','1a','1d','2c','2a','2d','3c','3d'].map(f=>'data:image/webp;base64,'+read(`textures/palms/${f}.webp`).toString('base64'))
// Twigs, needles and bark made by tools/leaves.
const leaves=['sprays','needles','bark','meadow'].map(id=>'data:image/webp;base64,'+read('textures/leaves/'+id+'.webp').toString('base64'))
// Car bodies made by tools/cars/convert.py.
const list=dir=>readdirSync(dir).filter(f=>f.endsWith('.car')).map(f=>f.slice(0,-4)),bodies=list('models'),lites=list('models/lite').filter(id=>bodies.includes(id)),crowd=['mid','far'].flatMap(d=>list('models/'+d).map(id=>d+'/'+id))
rmSync('dist/cars',{recursive:true,force:true});for(const d of ['lite','mid','far'])mkdirSync('dist/cars/'+d,{recursive:true});for(const f of [...bodies,...lites.map(id=>'lite/'+id),...crowd])copyFileSync('models/'+f+'.car','dist/cars/'+f+'.car')
// Surfaces and rooms of the city, made by tools/city.
rmSync('dist/city',{recursive:true,force:true});mkdirSync('dist/city/rooms',{recursive:true});for(const d of ['','rooms/'])for(const f of readdirSync('textures/city/'+d))if(f.endsWith('.webp'))copyFileSync('textures/city/'+d+f,'dist/city/'+d+f)
// Photo layers of the ground and rock, made by tools/ground/pack.py.
rmSync('dist/ground',{recursive:true,force:true});mkdirSync('dist/ground');for(const f of readdirSync('textures/ground'))copyFileSync('textures/ground/'+f,'dist/ground/'+f)
// Recordings of real engines, cut by tools/sound/tape.py.
rmSync('dist/sounds',{recursive:true,force:true});mkdirSync('dist/sounds');for(const f of readdirSync('sounds'))copyFileSync('sounds/'+f,'dist/sounds/'+f)
// Pictures of the cars for the menus, taken by tools/cars/picture.mjs.
mkdirSync('models/pictures',{recursive:true});for(const f of readdirSync('models/pictures').filter(f=>f.endsWith('.webp')))copyFileSync('models/pictures/'+f,'dist/cars/'+f)
const tyre='data:image/jpeg;base64,'+read('textures/tyre.jpg').toString('base64')
// three.js remembers one set-up of the vertex data per shape. Groups of trees that share a shape and differ in their
// places then lose it at every draw, two thousand times a picture. Here every group keeps its own.
const swap=(text,a,b)=>{if(text.split(a).length!==2)throw Error('three.js has changed: '+a);return text.replace(a,b)}
export const patched={name:'vertex-setups',setup(b){b.onLoad({filter:/three\/build\/three\.module\.js$/},a=>{
 let text=read(a.path,'utf8')
 text=swap(text,'const state = getBindingState( geometry, program, material );','const state = getBindingState( geometry, program, material, object );')
 text=swap(text,'function getBindingState( geometry, program, material ) {','function getBindingState( geometry, program, material, object ) {')
 text=swap(text,'const wireframe = ( material.wireframe === true );',"const wireframe = object.isInstancedMesh ? 'i' + object.id : material.wireframe === true;")
 return {contents:text,loader:'js'}
})}}
const js=(await build({plugins:[patched],entryPoints:['src/main.js'],define:{__ROADS__:JSON.stringify(roads),__LEAVES__:JSON.stringify(leaves),__PALMS__:JSON.stringify(palms),__BODIES__:JSON.stringify(bodies),__LITES__:JSON.stringify(lites),__BUILD__:JSON.stringify(Date.now().toString(36)),__TYRE__:JSON.stringify(tyre)},bundle:true,format:'esm',target:'es2020',minify:true,write:false})).outputFiles[0].text
const font=name=>read('node_modules/@fontsource/inter/files/inter-latin-'+name+'.woff2').toString('base64')
let page=read('src/index.html','utf8').replace('FONTDATA',()=>font('800-normal')).replace('FONTSLANT',()=>font('800-italic')).replace('FONTTEXT',()=>font('600-normal')).replace('DRIVEJS',()=>js.replaceAll('</script','<\\/script'))

// Keep redistribution notices with the self-contained file, including offline copies.
const notices = ['three.txt', 'helvetiker.txt', 'inter.txt', 'rapier.txt','surfaces.txt','cars.txt','sounds.txt']
  .map(name => name + '\n' + read('licenses/' + name, 'utf8'))
  .join('\n\n')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
write('dist/index.html', page.replace('</body>', () => '<template id="third-party-licenses"><pre>' + notices + '</pre></template></body>'))
