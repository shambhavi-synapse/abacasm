import {normalizeConfig, summarize, canonical} from './core.js';
export const defaults={theme:'notebook',dark:false,rods:13,decimal:0,show:true,labels:true,bead:'#b66b30',frame:'#684630',motion:true,size:'standard'};
export const fresh=()=>({version:1,prefs:{...defaults},sessions:[],lifetime:{sessions:0,total:0,correct:0,time:0},bests:{},recent:null,practice:null,mental:null});
const finite=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0;
export function preferences(p) {
  if(!p||typeof p!=='object')throw Error('Missing preferences.');
  const out={...defaults};
  for(const k of Object.keys(defaults))if(Object.hasOwn(p,k))out[k]=p[k];
  if(!['notebook','green','editorial'].includes(out.theme)||![7,13,17,23].includes(out.rods)||!Number.isInteger(out.decimal)||out.decimal<0||out.decimal>6||out.decimal>=out.rods)throw Error('Invalid abacus preferences.');
  if(!['compact','standard','large'].includes(out.size))throw Error('Invalid abacus size.');
  for(const k of ['dark','show','labels','motion'])if(typeof out[k]!=='boolean')throw Error('Invalid preference.');
  for(const k of ['bead','frame'])if(!/^#[a-f\d]{6}$/i.test(out[k]))throw Error('Invalid colour.');
  return out;
}
export function parseBackup(x) {
  if(!x||x.version!==1||!Array.isArray(x.sessions)||x.sessions.length>500||!x.lifetime||!x.bests)throw Error('Unsupported or invalid backup.');
  const out=fresh();out.prefs=preferences(x.prefs);
  for(const k of Object.keys(out.lifetime))if(!finite(x.lifetime[k])||(k!=='time'&&!Number.isSafeInteger(x.lifetime[k])))throw Error('Invalid lifetime totals.');
  if(x.lifetime.correct>x.lifetime.total)throw Error('Invalid accuracy totals.');
  out.lifetime={...out.lifetime,...Object.fromEntries(Object.keys(out.lifetime).map(k=>[k,x.lifetime[k]]))};
  out.sessions=x.sessions.map(s=>{
    if(!s||!s.config||typeof s.config!=='object'||!Number.isFinite(Date.parse(s.date))||!Array.isArray(s.rows)||s.rows.length<1||s.rows.length>100)throw Error('Invalid session.');
    const config=normalizeConfig(s.config);
    if(s.rows.length>config.count)throw Error('Session has more answers than configured.');
    const rows=s.rows.map(r=>{
      if(!r||!['correct','incorrect','skipped'].includes(r.status)||!finite(r.time)||r.time>86400||!r.q||typeof r.q.text!=='string'||r.q.text.length>5000||canonical(r.q.answer)===null||typeof r.answer!=='string'||r.answer.length>1000)throw Error('Invalid answer record.');
      if(r.status!=='skipped'&&((canonical(r.answer)===canonical(r.q.answer))!==(r.status==='correct')))throw Error('Inconsistent answer status.');
      const q={text:r.q.text,answer:String(r.q.answer)};
      if(r.q.sequence){if(!Array.isArray(r.q.sequence)||r.q.sequence.length>30||r.q.sequence.some(n=>!/^[-+]?\d+(\.\d+)?$/.test(n)))throw Error('Invalid flash sequence.');q.sequence=[...r.q.sequence];}
      if(r.q.steps){if(!Array.isArray(r.q.steps)||r.q.steps.length>30||r.q.steps.some(t=>typeof t!=='string'||t.length>1000))throw Error('Invalid solution.');q.steps=[...r.q.steps];}
      return {q,answer:r.answer,status:r.status,time:r.time};
    });
    return {date:new Date(s.date).toISOString(),config,rows,summary:summarize(rows)};
  });
  if(out.lifetime.sessions<out.sessions.length||out.lifetime.total<out.sessions.reduce((n,s)=>n+s.rows.length,0))throw Error('Lifetime totals do not match history.');
  // Validate historical bests independently so they survive history pruning.
  if(typeof x.bests!=='object'||Array.isArray(x.bests)||Object.keys(x.bests).length>10000)throw Error('Invalid personal bests.');
  for(const [key,s] of Object.entries(x.bests)){
    const cfg=normalizeConfig(JSON.parse(key));
    if(!s||!['total','correct','skipped','incorrect','accuracy','time','average'].every(k=>finite(s[k]))||s.total<1||s.total>100||s.correct+s.skipped+s.incorrect!==s.total||Math.abs(s.accuracy-100*s.correct/s.total)>.00001||Math.abs(s.average-s.time/s.total)>.00001||!(s.fastest===null||finite(s.fastest)))throw Error('Invalid personal best.');
    out.bests[JSON.stringify(cfg)]={...s};
  }
  for(const k of ['recent','practice','mental'])out[k]=x[k]?normalizeConfig(x[k]):null;
  return out;
}
export function valid(x){try{parseBackup(x);return true}catch{return false}}
export let storageWarning='';
export function load(storage){
  try {storage??=globalThis.localStorage;const raw=storage.getItem('abacasm');return raw?parseBackup(JSON.parse(raw)):fresh();}
  catch {storageWarning='Saved data could not be read. Practice is available; import a backup in Settings to restore your records.';return fresh();}
}
export function save(x, storage){
  x.sessions=x.sessions.slice(0,500);
  let copy={...x,sessions:[...x.sessions]};
  for(;;){try{storage??=globalThis.localStorage;storage.setItem('abacasm',JSON.stringify(copy));storageWarning=copy.sessions.length<x.sessions.length?'Browser storage is nearly full. Older sessions were trimmed in the saved copy; lifetime totals and bests remain. Export a backup to keep all current records.':'';return true;}
    catch{if(!copy.sessions.length){storageWarning='Browser storage is unavailable or full. Progress is kept for this visit. Export a backup before closing the tab.';return false;}copy.sessions=copy.sessions.slice(0,Math.floor(copy.sessions.length/2));}}
}
export function record(x,s,storage){
  x.sessions.unshift(s); x.lifetime.sessions++;
  for(const k of ['total','correct','time'])x.lifetime[k]+=s.summary[k];
  const key=JSON.stringify(normalizeConfig(s.config)),old=x.bests[key];
  if(!old||s.summary.accuracy>old.accuracy||(s.summary.accuracy===old.accuracy&&s.summary.average<old.average))x.bests[key]={...s.summary};
  return save(x,storage);
}
