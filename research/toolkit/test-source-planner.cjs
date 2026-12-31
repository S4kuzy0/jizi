'use strict';
const A=require('node:assert/strict'),{plan,exactCover}=require('./planner-candidate-dp.cjs');
let seed=310031;const rnd=()=>seed=(Math.imul(seed,1664525)+1013904223)>>>0;let checks=0;
for(let it=0;it<400;it++){
 const n=1+rnd()%11,k=1+((rnd()>>>6)%9),keys=Array.from({length:k},(_,i)=>'B'+i);
 const masks=new Map(keys.map(a=>[a,BigInt((rnd()>>>6)&((1<<n)-1))]));
 const pin=it%4===0?keys[0]:null,full=[...masks.values()].reduce((a,b)=>a|b,0n);
 const before=new Map(masks);let optimum=Infinity;
 for(let b=0;b<(1<<k);b++){
  if(pin&&masks.get(pin)&&!(b&1))continue;
  let c=0n,m=0;for(let j=0;j<k;j++)if(b&(1<<j)){m++;c|=masks.get(keys[j])}
  if(c===full)optimum=Math.min(optimum,m);
 }
 const r=exactCover(masks,full,pin,50000);
 A.equal(r.optimal,true);A.equal(r.upper,optimum);A.equal(r.lower,optimum);
 A.equal(r.keys.reduce((c,k)=>c|masks.get(k),0n),full);A.deepEqual(masks,before);checks++;
}
const greedyTrap=new Map([['A',15n],['B',19n],['C',44n]]);
A.equal(exactCover(greedyTrap,63n).upper,2);
const cut=exactCover(greedyTrap,63n,null,1);A.equal(cut.budgetCutoff,true);A.equal(cut.optimal,false);A.equal(cut.upper,3);A.equal(cut.lower,2);
const digest='0'.repeat(64),book=(key,script='行',artist='X')=>({key,name:key,script,artist,real:true,nativeOriginal:true,sourceSHA:digest,lockSHA:digest,fixtureSHA:digest});
const books=[book('A'),book('B'),book('C', '行','Y'),book('D','楷'),{key:'guess',artist:'Y',script:'行',real:false,nativeOriginal:false}];
const q=(work,index,opts={})=>({work,id:work+'/0/'+(index+1),line:0,order:index+1,form:String(index),box:[0,10*index,10,10],sourceSHA:digest,lockSHA:digest,fixtureSHA:digest,alphaSHA:digest,outlineSHA:digest,approved:true,complete:true,real:true,...opts});
const input={books,columns:[[0,1,2,3,4,5,6].map(i=>({ch:String(i),pool:[...(i<4?[q('A',i)]:[]),...([0,1,4].includes(i)?[q('B',i)]:[]),...([2,3,5].includes(i)?[q('C',i)]:[]),...(i===6?[q('guess',i),q('C',i,{complete:false}),q('A',i,{restored:true})]:[])]}))]};
const out=plan(input);A.equal(out.coverage.filled,6);A.equal(out.coverage.missing,1);A.deepEqual(out.sources.map(b=>b.key),['B','C']);A.equal(out.minimumProved,true);
A.equal(plan(input,{book:'A',strict:true}).coverage.filled,4);
A.equal(plan(input,{book:'A'}).sourceCount,3);
A.equal(plan(input,{artist:'X'}).coverage.filled,5);
A.equal(plan(input,{script:'楷'}).coverage.filled,0);
A.equal(out.slots[6].source,null);
const mutation=structuredClone(input);mutation.columns[0][0].pool[0].lockSHA='1'.repeat(64);A.throws(()=>plan(mutation),/unbound evidence/);
const duplicate=structuredClone(input);duplicate.columns[0][1].pool[0].id=duplicate.columns[0][0].pool[0].id;A.throws(()=>plan(duplicate),/invalid source location/);const duplicateBox=structuredClone(input); duplicateBox.columns[0][0].pool.push({...duplicateBox.columns[0][0].pool[0],box:[1,0,10,10]});A.throws(()=>plan(duplicateBox),/contradictory same ID/);
// Repeated tokens counted by position for coverage, not distinct characters.
const repeated={books,columns:[[{ch:'月',pool:[q('B',1)]}],[{ch:'月',pool:[q('B',1)]}],[{ch:'无',pool:[]}]]};
const r=plan(repeated);A.equal(r.coverage.filled,2);A.equal(r.coverage.missing,1);A.equal(r.slots[1].column,1);
console.log(JSON.stringify({seed:310031,randomExactCases:checks,greedyTrap:{ordinaryGreedy:3,optimal:2},cutoff:cut,scenarioChecks:'pin,strict,artist,script,holes,repetition,unverified,special/restored,provenance corruption,duplicate ID',passed:true},null,2));
