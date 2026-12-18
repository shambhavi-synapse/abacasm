import test from 'node:test';
import assert from 'node:assert/strict';
import {scheduler} from '../js/clock.js';
test('pause freezes pending callbacks and response time, resume keeps the remainder',()=>{
  let elapsed=0,nextId=0,calls=0;const pending=new Map();
  const clock=scheduler({time:()=>elapsed,schedule:(fn,ms)=>{const id=++nextId;pending.set(id,{fn,ms});return id;},cancel:id=>pending.delete(id)});
  clock.after(()=>calls++,1000);
  elapsed=250;clock.pause();assert.equal(pending.size,0);assert.equal(clock.now(),250);
  elapsed=2000;assert.equal(clock.now(),250);clock.resume();assert.equal(clock.now(),250);
  const [id,task]=[...pending.entries()][0];assert.equal(task.ms,750);pending.delete(id);task.fn();assert.equal(calls,1);
  elapsed=2500;assert.equal(clock.now(),750);clock.after(()=>calls++,100);clock.clear();assert.equal(pending.size,0);
  assert.equal(calls,1);
});
