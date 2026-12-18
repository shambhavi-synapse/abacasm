/** A monotonic clock and scheduled callbacks that exclude paused time. */
export function scheduler({time=()=>performance.now(),schedule=setTimeout,cancel=clearTimeout}={}) {
  const tasks=new Set();
  let paused=false,offset=0,pauseStart=0;
  const now=()=>(paused?pauseStart:time())-offset;
  function arm(task) {
    task.started=time();
    task.id=schedule(()=>{tasks.delete(task);task.fn();},task.remaining);
  }
  return {
    now,
    get paused(){return paused;},
    after(fn,ms) {
      const task={fn,remaining:ms};tasks.add(task);
      if(!paused)arm(task);
      return task;
    },
    pause() {
      if(paused)return;
      paused=true;pauseStart=time();
      for(const task of tasks) {
        cancel(task.id);
        task.remaining=Math.max(0,task.remaining-(pauseStart-task.started));
      }
    },
    resume() {
      if(!paused)return;
      offset+=time()-pauseStart;paused=false;
      for(const task of tasks)arm(task);
    },
    clear(){for(const task of tasks)cancel(task.id);tasks.clear();},
    destroy(){this.clear();}
  };
}
