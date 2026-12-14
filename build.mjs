import {build} from 'esbuild'
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs'
mkdirSync('dist',{recursive:true})
const js=(await build({entryPoints:['src/main.js'],bundle:true,format:'esm',target:'es2020',minify:true,write:false})).outputFiles[0].text
let page=read('src/index.html','utf8').replace('FONTDATA',()=>read('node_modules/@fontsource/inter/files/inter-latin-800-normal.woff2').toString('base64')).replace('DRIVEJS',()=>js.replaceAll('</script','<\\/script'))

// Keep redistribution notices with the self-contained file, including offline copies.
const notices = ['three.txt', 'helvetiker.txt', 'inter.txt', 'rapier.txt']
  .map(name => name + '\n' + read('licenses/' + name, 'utf8'))
  .join('\n\n')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;')
write('dist/index.html', page.replace('</body>', () => '<template id="third-party-licenses"><pre>' + notices + '</pre></template></body>'))
