// The rhythm of the pictures: a pretend graphics card that needs a given time per picture.
import assert from 'node:assert/strict'
import {Pace} from './src/pace.js'
const shares=[.8,.73,.67,.6,.54],cost=(full,p)=>full*(.5+.5*(shares[p.tier]/.8)**2)
function play(p,full,seconds,refresh=8.33){
 const out=[];let since=0,changes=0
 for(let t=0;t<seconds*1000;t+=refresh){
  p.beat(refresh);since+=refresh;if(p.skip(since))continue
  const need=cost(full,p);if(since<need)continue
  out.push(since);p.cost=need;if(p.observe(since,shares))changes++;since=0
 }
 return {out,changes,uneven:out.slice(out.length>>1).filter(v=>Math.abs(v-p.goal)>1).length/(out.length/2)}
}
{const p=new Pace(),r=play(p,6,10);assert.equal(p.every,1);assert.equal(p.tier,0);assert(r.uneven<.01,'a light view runs on every refresh')}
{const p=new Pace(),r=play(p,10,30);assert.equal(p.every,1);assert(p.tier>0,'a heavier view gives up pixels first');assert(r.uneven<.05,'and stays even '+r.uneven)}
{const p=new Pace(),r=play(p,20,40);assert.equal(p.every,2);assert(r.uneven<.03,'a very heavy view runs on every second refresh, evenly: '+r.uneven);const q=play(p,5,60);assert.equal(p.every,1,'and speeds up again');assert.equal(p.tier,0);assert(q.uneven<.03)}
{const p=new Pace(2,true),r=play(p,12,40);assert.equal(p.every,2);assert.equal(p.tier,0,'Max halves the rate and keeps every pixel');assert(r.uneven<.03,'evenly: '+r.uneven);play(p,5,60);assert.equal(p.every,1,'and takes the full rate where it can');assert.equal(p.tier,0)}
{const p=new Pace(2,true);play(p,24,40);assert.equal(p.every,2);assert(p.tier>0,'only a view too heavy for that gives up pixels')}
{const p=new Pace(),r=play(p,14,10,16.67);assert.equal(p.every,1,'a 60 Hz screen is never halved');assert(r.uneven<.05)}
console.log('pace passed')
