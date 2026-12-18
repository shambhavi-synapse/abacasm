/** Exact decimal arithmetic. Values use integer tenths when decimal practice is enabled. */
export function capacity(rods, decimal = 0) {
  if (!Number.isInteger(rods) || rods < 1 || rods > 23 || !Number.isInteger(decimal) || decimal < 0 || decimal >= rods) throw Error('Invalid abacus capacity.');
}
export function digits(number, rods, decimal = 0) {
  capacity(rods, decimal);
  const s = String(number).trim();
  if (!/^\d+(\.\d+)?$/.test(s)) throw Error('Enter a nonnegative number.');
  let [whole, fraction = ''] = s.split('.');
  whole = whole.replace(/^0+(?=\d)/, '');
  if (fraction.length > decimal || whole.length > rods - decimal) throw Error('Number exceeds the selected capacity.');
  return [...(whole + fraction.padEnd(decimal, '0')).padStart(rods, '0')].map(Number);
}
export function value(ds, decimal = 0) {
  capacity(ds.length, decimal);
  if (ds.some(d => !Number.isInteger(d) || d < 0 || d > 9)) throw Error('Invalid rod value.');
  let s = ds.join('');
  if (decimal) s = s.slice(0, -decimal) + '.' + s.slice(-decimal);
  return s.replace(/^0+(?=\d)/, '');
}
export function canonical(input) {
  const s = String(input).trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const negative = s.startsWith('-');
  let [a, b = ''] = s.replace('-', '').split('.');
  a = a.replace(/^0+(?=\d)/, ''); b = b.replace(/0+$/, '');
  return (negative && (a !== '0' || b) ? '-' : '') + a + (b ? '.' + b : '');
}
export const equal = (a, b) => canonical(a) !== null && canonical(a) === canonical(b);
export function moveBead(digit, bead, direction) {
  if (!Number.isInteger(digit) || digit < 0 || digit > 9 || !Number.isInteger(bead) || bead < 0 || bead > 4) throw Error('Invalid bead.');
  const upper = digit >= 5, lower = digit % 5;
  if (bead === 0) return (direction === 'down' ? true : direction === 'up' ? false : !upper) * 5 + lower;
  const n = direction === 'up' ? Math.max(lower, bead) : direction === 'down' ? Math.min(lower, bead - 1) : bead <= lower ? bead - 1 : bead;
  return (upper ? 5 : 0) + n;
}
export const modeNames = {Recognition:'Bead Recognition', Visualization:'Number Visualization', Memory:'Memory Recall', 'Mental calculation':'Mental Calculation', 'Flash Anzan':'Flash Anzan'};
export const baseConfig = {type:'practice',op:'+',digits:2,terms:3,count:10,limit:0,timing:'question',duration:1000,interval:300,countdown:3,display:'Number',negative:false,decimals:false,board:false,guided:true};
export function normalizeConfig(input = {}) {
  const c = {...baseConfig, ...input};
  for (const [k, lo, hi] of [['digits',1,6],['terms',2,30],['count',1,100],['limit',0,3600],['duration',200,10000],['interval',0,5000],['countdown',0,5]]) {
    c[k] = Number(c[k]);
    if (!Number.isInteger(c[k]) || c[k] < lo || c[k] > hi) throw Error(`Invalid ${k}.`);
  }
  if (!['practice','mental'].includes(c.type) || !['+','−','×','÷','mixed'].includes(c.op) || !['question','session'].includes(c.timing) || !['Number','Beads'].includes(c.display)) throw Error('Invalid session settings.');
  if (c.type === 'mental' && !Object.hasOwn(modeNames,c.mode)) throw Error('Invalid mental exercise.');
  if (c.type === 'practice') delete c.mode;
  for (const k of ['negative','decimals','board','guided']) { if (typeof c[k] !== 'boolean') throw Error(`Invalid ${k}.`); }
  return Object.fromEntries([...Object.keys(baseConfig), ...(c.mode ? ['mode'] : [])].map(k=>[k,c[k]]));
}
const abs = n => n < 0n ? -n : n;
export function format(n, scale = 1n) {
  return (n < 0n ? '-' : '') + (abs(n)/scale) + (scale===10n ? '.' + abs(n)%10n : '');
}
/** Random terms have at most digits integer places; division is exact, never rounded.
 * Mixed questions are explicitly parenthesized, left-associated expressions. */
export function generate(input, random = Math.random) {
  const c = normalizeConfig(input), scale = c.decimals ? 10n : 1n;
  const max = 10 ** c.digits - 1;
  const pick = upper => BigInt(1 + Math.floor(Math.min(.999999999999,Math.max(0,random())) * Number(upper)));
  const term = () => pick(BigInt(max)*scale);
  let current = term(), text = format(current,scale), sequence=[text], steps=[];
  const count = ['×','÷'].includes(c.op) ? 2 : c.terms;
  // Exact division keeps BOTH displayed operands within the chosen size.
  if (c.op==='÷') {
    const divisor=pick(BigInt(max)), quotient=pick(BigInt(max)*scale/divisor);
    const dividend=divisor*quotient;
    return {text:`${format(dividend,scale)} ÷ ${divisor}`, answer:format(quotient,scale), steps:[`${format(dividend,scale)} ÷ ${divisor} = ${format(quotient,scale)}`]};
  }
  for (let i=1;i<count;i++) {
    let op = c.op==='mixed' ? ['+','−','×','÷'][Number(pick(4n))-1] : c.op;
    let b = ['×','÷'].includes(op) ? pick(BigInt(max)) : term();
    if (op==='−' && !c.negative && b>current) b=current;
    if (op==='÷') {
      // Try bounded divisors, with 1 a guaranteed exact fallback.
      for (let j=0;j<25 && current%b!==0n;j++) b=pick(BigInt(max));
      if(current%b!==0n)b=1n;
    }
    const before=current;
    current = op==='+' ? current+b : op==='−' ? current-b : op==='×' ? current*b : current/b;
    const rhs=['×','÷'].includes(op)?String(b):format(b,scale);
    steps.push(`${format(before,scale)} ${op} ${rhs} = ${format(current,scale)}`);
    text = c.op==='mixed' && i>1 ? `(${text}) ${op} ${rhs}` : `${text} ${op} ${rhs}`;
    if(op==='+'||op==='−')sequence.push((op==='−' && b!==0n?'-':'+')+format(b,scale));
  }
  return {text,answer:format(current,scale),steps,...(['+','−'].includes(c.op)?{sequence}:{})};
}
export function generateFlash(input, random = Math.random) {
  const c=normalizeConfig(input), max=10**c.digits-1;
  const pick=upper=>Math.floor(random()*(upper+1));
  let current=1+pick(max-1), sequence=[String(current)], steps=[];
  for(let i=1;i<c.terms;i++) {
    const negative=c.op==='−'||(c.op==='mixed'&&random()<.5);
    const b=negative&&!c.negative?pick(Math.min(max,current)):1+pick(max-1);
    const before=current;current+=negative?-b:b;
    sequence.push((negative?'-':'+')+b);
    steps.push(`${before} ${negative?'−':'+'} ${b} = ${current}`);
  }
  return {text:sequence.join(' '),answer:String(current),sequence,steps};
}
export function summarize(rows) {
  const correct=rows.filter(r=>r.status==='correct'), skipped=rows.filter(r=>r.status==='skipped').length;
  const total=rows.length, time=rows.reduce((s,r)=>s+r.time,0);
  return {total,correct:correct.length,skipped,incorrect:total-correct.length-skipped,accuracy:total?100*correct.length/total:0,time,average:total?time/total:0,fastest:correct.length?correct.reduce((m,r)=>Math.min(m,r.time),Infinity):null};
}
