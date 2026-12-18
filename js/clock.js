/** A pausable monotonic clock. Paused time is excluded from all response times. */
export function scheduler(){
  let tasks=new Set(),paused=false,offset=0,pauseStart=0;
  const now=()=>performance.now()-offset-(paused?performance.now()-pauseStart:0);
  function arm(task){task.started=performance.now();task.id=setTimeout(()=>{tasks.delete(task);task.fn();},task.remaining);}
  return {now, get paused(){return paused;},
    after(fn,ms){const task={fn,remaining:ms};tasks.add(task);if(!paused)arm(task);return task;},
    pause(){if(paused)return;paused=true;pauseStart=performance.now();for(const t of tasks){clearTimeout(t.id);t.remaining=Math.max(0,t.remaining-(pauseStart-t.started));}},
    resume(){if(!paused)return;offset+=performance.now()-pauseStart;paused=false;for(const t of tasks)arm(t);},
    clear(){for(const t of tasks)clearTimeout(t.id);tasks.clear();},
    destroy(){this.clear();}
  };
}
