// Runs the driving and world test scripts in parallel: two at a time on small CI machines, more where there are cores to spare.
import {spawn} from 'node:child_process'
import {availableParallelism} from 'node:os'
const scripts=['opentest.js a','opentest.js b1','opentest.js b2','trailtest.js','sim.js','laptest.js','water-test.js','padtest.js','handling-test.js','stunts-test.js','suspension-test.js','pace-test.js','roadtest.js','join-test.js','ring-test.js','strip-test.js','bridge-test.js','camera-test.js','drag-test.js','upgrade-test.js','crash-test.js','drive-test.js','traffic-test.js','queue-test.js','lane-test.js','performance-test.js','engine-test.js','body-test.js','race-test.js loop,dirt','race-test.js ring','race-test.js city,deck','race-test.js upgrades,garage,places,stunts']
const limit=Math.max(1,Math.min(scripts.length,Math.max(2,Math.floor(availableParallelism()/2))))
let next=0,failed=0,running=0
function launch(){
 while(running<limit&&next<scripts.length){
 const name=scripts[next++];running++
 const start=Date.now(),out=[]
 const p=spawn(process.execPath,name.split(' '),{stdio:['ignore','pipe','pipe']})
 p.stdout.on('data',d=>out.push(d));p.stderr.on('data',d=>out.push(d))
 p.on('close',code=>{
 running--
 console.log('\n===== '+name+(code?' FAILED':' passed')+' ('+((Date.now()-start)/1000).toFixed(1)+' s) =====')
 console.log(Buffer.concat(out).toString().split('\n').slice(-25).join('\n'))
 if(code)failed++
 if(next>=scripts.length&&!running)process.exit(failed?1:0)
 launch()
 })
 }
}
launch()
