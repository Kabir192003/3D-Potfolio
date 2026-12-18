// Runs the driving and world test scripts in parallel (two at a time) so CI stays well inside its time limit.
import {spawn} from 'node:child_process'
import {availableParallelism} from 'node:os'
const scripts=['opentest.js','trailtest.js','sim.js','laptest.js','water-test.js','padtest.js','drive-test.js']
const limit=Math.min(2,availableParallelism())
let next=0,failed=0,running=0
function launch(){
 while(running<limit&&next<scripts.length){
 const name=scripts[next++];running++
 const start=Date.now(),out=[]
 const p=spawn(process.execPath,[name],{stdio:['ignore','pipe','pipe']})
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
