import {esc,metric} from './ui.js';
import {modeNames} from './core.js';
export function seriesChart(values,label,percent=false){
  if(!values.length)return '<p class="empty">Complete a session to see this chart.</p>';
  const max=percent?100:Math.max(1,...values.map(v=>v[1]));
  const points=values.map((v,i)=>[45+i*500/Math.max(1,values.length-1),170-v[1]*130/max]);
  return `<svg viewBox="0 0 580 210" role="img" aria-label="${esc(label)}"><title>${esc(label)}</title>${[0,.5,1].map(v=>`<path d="M45 ${170-130*v} H555" stroke="var(--line)"/><text x="4" y="${174-130*v}" class="chart-label">${(max*v).toFixed(max<10?1:0)}${percent?'%':''}</text>`).join('')}<polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${points.map(p=>p.join(',')).join(' ')}"/>${points.map(([x,y],i)=>`<circle tabindex="0" cx="${x}" cy="${y}" r="4" fill="var(--accent)"><title>${esc(values[i][0])}: ${values[i][1].toFixed(1)}${percent?'%':''}</title></circle>`).join('')}<text x="45" y="199" class="chart-label">${esc(values[0][0])}</text><text x="555" y="199" text-anchor="end" class="chart-label">${esc(values.at(-1)[0])}</text></svg>`;
}
export function barChart(values,label){
  if(!values.length)return '<p class="empty">Complete a session to see this chart.</p>';
  const max=Math.max(1,...values.map(v=>v[1]));
  return `<div class="bar-chart" role="img" aria-label="${esc(label)}">${values.map(([name,n])=>`<div class="bar-row"><span>${esc(name)}</span><div><i style="width:${n/max*100}%"></i></div><strong>${Number(n.toFixed(1))}</strong></div>`).join('')}</div>`;
}
export function progressCharts(sessions){
  const rows=sessions.slice(0,30).reverse(),date=s=>new Date(s.date).toLocaleDateString(undefined,{month:'short',day:'numeric'});
  const daily=new Map(),ops=new Map();
  for(const s of sessions){const d=new Date(s.date).toLocaleDateString('en-CA');daily.set(d,(daily.get(d)||0)+1);const op=s.config.type==='mental'?modeNames[s.config.mode]:s.config.op;ops.set(op,(ops.get(op)||0)+s.summary.total);}
  const today=new Date();const days=Array.from({length:14},(_,i)=>{const d=new Date(today);d.setDate(d.getDate()-13+i);return [d.toLocaleDateString(undefined,{month:'short',day:'numeric'}),daily.get(d.toLocaleDateString('en-CA'))||0];});
  const charts=[['Accuracy',seriesChart(rows.map(s=>[date(s),s.summary.accuracy]),'Session accuracy',true)],['Response time',seriesChart(rows.map(s=>[date(s),s.summary.average]),'Average response time in seconds')],['Practice frequency',barChart(days,'Sessions per day, last 14 days')],['Questions completed',seriesChart(rows.map(s=>[date(s),s.summary.total]),'Questions per session')],['Practice by operation & mode',barChart([...ops],'Questions by operation and mode')]];
  return charts.map(([title,svg])=>`<section class="chart-panel"><h2>${title}</h2>${svg}</section>`).join('');
}
export function recentComparison(sessions){
  const a=sessions.slice(0,5),b=sessions.slice(5,10),avg=(arr,k)=>arr.reduce((n,s)=>n+s.summary[k],0)/arr.length;
  if(!a.length)return '<p>No sessions yet. Your first session starts the picture.</p>';
  return `<p>Latest ${a.length} sessions${b.length?` compared with the previous ${b.length}`:''}. Filters apply to both groups.</p><div class="metrics">${metric('Average accuracy',avg(a,'accuracy').toFixed(1),'%')}${metric('Average response',avg(a,'average').toFixed(1),'s')}${b.length?metric('Accuracy change',(avg(a,'accuracy')-avg(b,'accuracy')).toFixed(1),'pp')+metric('Response change',(avg(a,'average')-avg(b,'average')).toFixed(1),'s'):''}</div><p class="muted">Compare similar settings: more difficult questions may take longer.</p>`;
}
