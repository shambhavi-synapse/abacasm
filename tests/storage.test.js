import test from 'node:test';import assert from 'node:assert/strict';
import {fresh,load,save,record,parseBackup,valid} from '../js/storage.js';
import {normalizeConfig,summarize} from '../js/core.js';
const memory=()=>({value:null,getItem(){return this.value;},setItem(k,v){this.value=v;}});
const session=()=>{const rows=[{q:{text:'1 + 1',answer:'2'},answer:'2',status:'correct',time:2}];return {date:'2026-12-18T10:00:00.000Z',config:normalizeConfig({}),rows,summary:summarize(rows)};};
test('backup round trip retains preferences, configs, history, totals and bests',()=>{
 const x=fresh(),storage=memory();record(x,session(),storage);const y=load(storage);assert.deepEqual(y,x);assert.ok(valid(y));
});
test('malformed imports fail and summary values are recomputed',()=>{
 const x=fresh();record(x,session(),memory());
 for(const mutate of [x=>x.version=2,x=>x.prefs.rods=1000,x=>x.prefs.bead='url(x)',x=>x.sessions[0].rows[0].time=-1,x=>x.sessions[0].rows[0].status='wrong',x=>x.sessions[0].rows[0].answer='3',x=>x.lifetime.correct=100,x=>x.recent={mode:'Bad',type:'mental'},x=>x.sessions[0].date='bad']){const bad=structuredClone(x);mutate(bad);assert.throws(()=>parseBackup(bad));}
 const changed=structuredClone(x);changed.sessions[0].summary.accuracy=900;assert.equal(parseBackup(changed).sessions[0].summary.accuracy,100);
});
test('retention caps history at 500 while preserving lifetime totals and bests',()=>{
 const x=fresh(),s=memory();for(let i=0;i<510;i++)record(x,session(),s);assert.equal(x.sessions.length,500);assert.equal(x.lifetime.sessions,510);assert.equal(x.lifetime.total,510);assert.equal(Object.keys(x.bests).length,1);assert.ok(valid(load(s)));
});
test('storage quota pruning preserves in-memory data and lifetime records',()=>{
 const x=fresh();for(let i=0;i<10;i++){x.sessions.push(session());x.lifetime.sessions++;x.lifetime.total++;x.lifetime.correct++;x.lifetime.time+=2;}
 const storage={setItem(k,v){if(JSON.parse(v).sessions.length>2)throw Error('QuotaExceededError');this.value=v;}};
 assert.equal(save(x,storage),true);assert.equal(x.sessions.length,10);assert.ok(JSON.parse(storage.value).sessions.length<=2);assert.equal(JSON.parse(storage.value).lifetime.total,10);
});
test('unavailable and corrupted storage fail gracefully',()=>{
 const unavailable={getItem(){throw Error('denied');},setItem(){throw Error('denied');}};
 assert.deepEqual(load(unavailable),fresh());assert.equal(save(fresh(),unavailable),false);assert.deepEqual(load({getItem:()=>'{bad'}),fresh());
});
test('personal best prioritizes accuracy then response time',()=>{
 const x=fresh(),s=memory(),a=session();record(x,a,s);const b=session();b.rows[0].time=1;b.summary=summarize(b.rows);record(x,b,s);assert.equal(Object.values(x.bests)[0].average,1);
 const c=session();c.rows[0].status='incorrect';c.rows[0].answer='3';c.rows[0].time=.1;c.summary=summarize(c.rows);record(x,c,s);assert.equal(Object.values(x.bests)[0].accuracy,100);
});
