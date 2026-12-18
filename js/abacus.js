import {digits,value,moveBead} from './core.js';
/** One state per rod; click, keyboard and directional drags share the same mechanics. */
export function abacus(host,p,initial='0',hidden=false,readonly=false){
  let ds=digits(initial,p.rods,p.decimal),drag=null,suppress=false;
  const out=document.createElement('output'),scroll=document.createElement('div'),board=document.createElement('div');
  out.className='number board-value';out.setAttribute('aria-label','Abacus value');out.setAttribute('aria-live','polite');
  scroll.className='scroll abacus-scroll';scroll.tabIndex=0;scroll.setAttribute('aria-label','Abacus; scroll horizontally for all rods');
  board.className='board';board.dataset.size=p.size||'standard';board.setAttribute('role','group');board.setAttribute('aria-label',readonly?'Soroban display':'Interactive Soroban');scroll.append(board);host.append(out,scroll);
  const rods=[];
  function paint(){
    out.textContent=hidden||!p.show?'':value(ds,p.decimal);
    rods.forEach((bs,i)=>{
      const d=ds[i],l=d%5;
      bs[0].style.top=(d>=5?39:4)+'px';
      for(let j=0;j<4;j++)bs[j+1].style.top=(j<l?77+j*26:103+j*26)+'px';
      bs.forEach((b,j)=>{const active=j===0?d>=5:j<=l;b.setAttribute('aria-pressed',String(active));b.classList.toggle('engaged',active);});
    });
    host.dispatchEvent(new CustomEvent('abacuschange',{detail:value(ds,p.decimal)}));
  }
  for(let i=0;i<p.rods;i++){
    const rod=document.createElement('div'),bar=document.createElement('div'),bs=[],power=p.rods-i-1-p.decimal;
    rod.className='rod';bar.className='bar';rod.append(bar);
    if(power===0){bar.classList.add('unit-point');rod.classList.add('units');}
    for(let j=0;j<5;j++){
      const b=document.createElement('button');b.type='button';b.className='bead';b.disabled=readonly;
      b.setAttribute('aria-label',`${power===0?'Units':power===1?'Tens':power===2?'Hundreds':`10 to the power ${power}`}, ${j===0?'five bead':'lower bead '+j}`);
      b.onclick=e=>{if(suppress){suppress=false;e.preventDefault();return;}ds[i]=moveBead(ds[i],j);paint();};
      b.onkeydown=e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();ds[i]=moveBead(ds[i],j,e.key==='ArrowUp'?'up':'down');paint();}};
      b.onpointerdown=e=>{if(e.button!==0)return;suppress=false;drag={id:e.pointerId,y:e.clientY};b.setPointerCapture(e.pointerId);};
      b.onpointerup=e=>{if(!drag||drag.id!==e.pointerId)return;const delta=e.clientY-drag.y;drag=null;if(Math.abs(delta)>12){ds[i]=moveBead(ds[i],j,delta<0?'up':'down');paint();suppress=true;}};
      b.onpointercancel=()=>{drag=null;suppress=false;};rod.append(b);bs.push(b);
    }
    if(p.labels){const label=document.createElement('span');label.className='place';label.textContent=power===0?'1':power>0&&power<4?String(10**power):power<0&&power>-4?String(10**power):`10^${power}`;rod.append(label);}
    board.append(rod);rods.push(bs);
  }
  paint();
  // Start at the units side, including on narrow screens and 23-rod boards.
  requestAnimationFrame(()=>{scroll.scrollLeft=scroll.scrollWidth;});
  return {get:()=>value(ds,p.decimal),set:s=>{ds=digits(s,p.rods,p.decimal);paint();},clear:()=>{ds.fill(0);paint();}};
}
