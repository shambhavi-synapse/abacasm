import test from 'node:test';
import assert from 'node:assert/strict';
import {digits,value,equal,moveBead,normalizeConfig,generate,generateFlash,summarize} from '../js/core.js';
// Independent rational parser verifies displayed expressions, without JS eval or floating point.
function evaluate(text){
 const tokens=text.match(/\d+(?:\.\d+)?|[()+−×÷]/g);let index=0;
 const number=s=>{const [a,b='']=s.split('.');return [BigInt(a+b),10n**BigInt(b.length)];};
 function operand(){if(tokens[index]==='('){index++;const n=expression();assert.equal(tokens[index++],')');return n;}return number(tokens[index++]);}
 function expression(){let [n,d]=operand();while(index<tokens.length&&tokens[index]!==')'){const op=tokens[index++],[b,e]=operand();if(op==='+'){n=n*e+b*d;d*=e;}if(op==='−'){n=n*e-b*d;d*=e;}if(op==='×'){n*=b;d*=e;}if(op==='÷'){assert.notEqual(b,0n);n*=e;d*=b;}}return [n,d];}
 return expression();
}
function rng(){let seed=123456789;return ()=>{seed=(1664525*seed+1013904223)>>>0;return seed/2**32;};}
test('all bead states: click transitions and directional drags',()=>{
 for(let d=0;d<10;d++)for(let j=0;j<5;j++){
  const next=moveBead(d,j);assert.ok(next>=0&&next<=9);
  if(j===0){assert.equal(moveBead(d,j,'up'),d%5);assert.equal(moveBead(d,j,'down'),5+d%5);}
  else {assert.equal(moveBead(d,j,'up'),(d>=5?5:0)+Math.max(d%5,j));assert.equal(moveBead(d,j,'down'),(d>=5?5:0)+Math.min(d%5,j-1));}
 }
});
test('capacity limits, decimals and 23 digit exact values',()=>{
 for(const r of [7,13,17,23])for(let dp=0;dp<=6;dp++){
  const s='9'.repeat(r-dp)+(dp?'.'+'9'.repeat(dp):'');assert.equal(value(digits(s,r,dp),dp),s);
  assert.throws(()=>digits('1'+'0'.repeat(r-dp),r,dp));
 }
 for(const bad of ['-1','NaN','Infinity','1e3','.5','2.','<img>'])assert.throws(()=>digits(bad,7));
 assert.throws(()=>digits('1',7,7));assert.throws(()=>value([11]));
 assert.ok(equal('-0.00','0'));assert.ok(equal('001.200','1.2'));assert.ok(!equal('0.30000000000000004','0.3'));
});
test('30,000 generated expressions: exact answers, bounds, signs, decimals, division',()=>{
 const random=rng();let count=0;
 for(let digits=1;digits<=6;digits++)for(const op of ['+','−','×','÷','mixed'])for(const decimals of [false,true])for(const negative of [false,true])for(let i=0;i<250;i++){
  const q=generate({digits,op,decimals,negative,terms:2+i%29},random);
  const [n,d]=evaluate(q.text),[a,b]=evaluate(q.answer.startsWith('-')?q.answer.slice(1):q.answer);
  assert.equal(n*b,(q.answer.startsWith('-')?-a:a)*d,q.text);
  if(!negative)assert.ok(n>=0n);
  const terms=q.text.match(/\d+(?:\.\d+)?/g);for(const term of terms)assert.ok(BigInt(term.split('.')[0])<10n**BigInt(digits),term);
  if(op==='÷'){assert.equal(terms.length,2);assert.notEqual(Number(terms[1]),0);}
  if(op==='mixed'&&i%29>0)assert.ok(q.text.includes('('));
  count++;
 }
 assert.equal(count,30000);
});
test('Flash Anzan uses valid signed terms and exact running totals',()=>{
 const random=rng();for(const op of ['+','−','mixed'])for(const negative of [false,true])for(let i=0;i<1000;i++){
  const c={type:'mental',mode:'Flash Anzan',op,digits:1+i%6,terms:2+i%29,negative};const q=generateFlash(c,random);
  assert.equal(q.sequence.length,c.terms);let total=0n;
  for(const term of q.sequence){assert.match(term,/^[-+]?\d+$/);assert.ok(BigInt(term)<=999999n);total+=BigInt(term);if(!negative)assert.ok(total>=0n);}
  assert.equal(String(total),q.answer);
 }
});
test('invalid settings fail before a session starts',()=>{
 for(const c of [{digits:0},{digits:7},{terms:31},{count:-1},{limit:NaN},{duration:1},{op:'bad'},{type:'mental',mode:'Bad'},{negative:'yes'}])assert.throws(()=>normalizeConfig(c));
});
test('summary distinguishes mistakes, skips, empty results and fastest correct answer',()=>{
 const s=summarize([{status:'correct',time:2},{status:'incorrect',time:3},{status:'skipped',time:4}]);
 assert.equal(s.accuracy,100/3);assert.equal(s.incorrect,1);assert.equal(s.skipped,1);assert.equal(s.time,9);assert.equal(s.fastest,2);assert.equal(summarize([]).fastest,null);
});
