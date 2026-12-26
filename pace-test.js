// The rhythm of the pictures: a pretend graphics card that needs a given time per picture.
import assert from 'node:assert/strict'
import {Pace,Auto,LADDER} from './src/pace.js'
const shares=[.8,.73,.67,.6,.54],cost=(full,p)=>full*(.5+.5*(shares[p.tier]/.8)**2)
function play(p,full,seconds,refresh=8.33){
 const out=[];let since=0,changes=0
 for(let t=0;t<seconds*1000;t+=refresh){
  p.beat(refresh);since+=refresh;if(p.skip(since,t))continue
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
// A chosen rate: 60 on a fast screen is even, 90 is 90 on average, and the highest never halves.
{const p=new Pace();p.limit=1000/60;const r=play(p,5,20);assert(r.uneven<.01);assert(Math.abs(p.goal-16.67)<.1)}
{const p=new Pace();p.limit=1000/90;const r=play(p,5,20),rate=r.out.length/20;assert(Math.abs(rate-90)<4,'90 a second: '+rate);assert.equal(p.tier,0)}
{const p=new Pace(2,true);p.free=true;const r=play(p,10,40);assert.equal(p.every,1,'as high as it goes')}
// Automatic graphics: finds the level, falls when it must, climbs back once, and remembers.
const box=()=>{const m={};return {getItem:k=>m[k]??null,setItem:(k,v)=>m[k]=v}}
for(const [full,want] of [[40,'low'],[14,'adaptive'],[6,'rapid'],[2.5,'max']]){const a=new Auto(box());a.recall('x');const at=await a.measure(16.67,async l=>full*{low:.4,adaptive:1,rapid:1.6,max:3}[l]);assert.equal(at,want,full+' ms gives '+at);assert(new Auto(a.memory).recall('x'));assert(!new Auto(a.memory).recall('y'))}
{const a=new Auto(box());a.on=true;a.at=a.best='max';let n=0;for(let i=0;i<3000&&a.at!=='low';i++)if(a.observe(30,16.67,true,false))n++;assert.equal(n,3);for(let i=0;i<9e4;i++)a.observe(16.6,16.67,false,true);assert.equal(a.at,'low','not up again after falling so often')}
{const a=new Auto(box());a.on=true;a.at='adaptive';a.best='rapid';for(let i=0;i<6000;i++)a.observe(16.6,16.67,false,true);assert.equal(a.at,'rapid','back up when calm')}
console.log('pace passed')
