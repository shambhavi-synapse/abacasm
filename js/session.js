import {abacus} from './abacus.js';
import {generate,generateFlash,normalizeConfig,equal,summarize,modeNames} from './core.js';
import {scheduler} from './clock.js';
import {$,esc,heading,metric} from './ui.js';
const tips={Recognition:'Read each rod from left to right. An upper bead at the bar adds 5; count the lower beads touching the bar.',Visualization:'Picture the digits in their place-value columns. Move the upper bead for five, then add the remaining lower beads.',Memory:'Hold the pattern in your mind one place at a time. Reconstruct it from the highest place to the units.', 'Mental calculation':'Visualize one place-value movement at a time. Use the small and big friends when direct movement is unavailable.', 'Flash Anzan':'Keep a running total. Picture each signed term moving the beads. Accuracy comes before speed.'};
export function runSession(app,input,{prefs,retry,onFinish,onConfig}){
  const config=normalizeConfig(input),clock=scheduler();let rows=[],seen=new Set(),questionIndex=0,stopped=false,questionStart=0,answerReady=false,locked=false,sessionStart=clock.now(),lastQuestion=null;
  onConfig(config);
  const mode=config.mode;
  function timerExpired(){return config.limit>0&&config.timing==='session'&&(clock.now()-sessionStart)/1000>=config.limit;}
  function finish(){if(stopped)return;stopped=true;clock.destroy();document.removeEventListener('visibilitychange',onVisibility);if(rows.length)onFinish({date:new Date().toISOString(),config,rows,summary:summarize(rows)});else onFinish(null);}
  function next(){
    clock.clear();if(stopped)return;
    if(questionIndex>=config.count||timerExpired()){finish();return;}
    let q;
    if(retry)q=retry[questionIndex];
    else for(let i=0;i<50;i++){
      if(['Recognition','Visualization','Memory'].includes(mode)){const max=10**config.digits-1;const n=String(1+Math.floor(Math.random()*max));q={text:n,answer:n};}
      else q=mode==='Flash Anzan'?generateFlash(config):generate(config);
      if(!seen.has(q.text))break;
    }
    seen.add(q.text);lastQuestion=q;answerReady=false;locked=false;
    app.innerHTML=heading(config.type==='mental'?'Mental workspace':'Arithmetic workspace',esc(modeNames[mode]||'Arithmetic practice'))+`<div class="session-top"><span>Question ${questionIndex+1} of ${config.count}</span><div class="controls"><span id="clock" role="timer"></span><button id="pause">Pause</button><button id="stop">End session</button></div></div><progress value="${questionIndex}" max="${config.count}"></progress><section class="exercise"><div id="activeExercise"><div id="phase" class="eyebrow"></div><div id="prompt" class="question" aria-live="polite"></div><div id="exerciseBoard"></div><form id="answer" class="controls answer-controls" hidden><input id="response" aria-label="Your answer" inputmode="decimal" autocomplete="off" maxlength="1000" placeholder="Your answer"><button class="primary">Check answer</button><button type="button" id="skip">Skip</button></form><p id="inputError" role="status"></p>${config.guided?'<details id="hint"><summary>Technique hint</summary><p id="hintText"></p></details>':''}</div><div id="paused" hidden><p class="eyebrow">Take your time</p><h2>Session paused</h2><p>The question and timers are on hold.</p><button class="primary" id="resume">Resume session</button></div><div id="feedback" role="status"></div></section><p class="muted">${config.timing==='session'&&config.limit?'The session time limit includes displays and countdowns.':'Response time starts when you can answer. Pauses are excluded.'}</p>`;
    const prompt=$('#prompt'),form=$('#answer');let board;
    const boardPrefs={...prefs,rods:7,decimal:0,show:false};
    if(config.guided)$('#hintText').textContent=tips[mode]||'Work through the expression in the order shown. Parentheses indicate the next running total. Use the abacus if enabled.';
    function pause(){if(locked||clock.paused)return;clock.pause();$('#activeExercise').hidden=true;$('#paused').hidden=false;$('#pause').disabled=true;$('#resume').focus();}
    function resume(){clock.resume();$('#activeExercise').hidden=false;$('#paused').hidden=true;$('#pause').disabled=false;if(answerReady&&mode!=='Visualization')$('#response').focus();}
    $('#pause').onclick=pause;$('#resume').onclick=resume;$('#stop').onclick=finish;
    function submit(statusOverride){
      if(stopped||locked||!answerReady)return;
      const answer=mode==='Visualization'?board.get():$('#response').value.trim();
      if(!statusOverride&&!/^-?\d+(\.\d+)?$/.test(answer)){$('#inputError').textContent='Enter a number, for example 12, -3 or 1.5.';$('#response').focus();return;}
      locked=true;clock.clear();
      const status=statusOverride|| (equal(answer,q.answer)?'correct':'incorrect');
      rows.push({q,answer:status==='skipped'?'':answer,status,time:(clock.now()-questionStart)/1000});questionIndex++;
      $('#activeExercise').hidden=true;$('#pause').disabled=true;
      $('#feedback').innerHTML=`<div class="feedback-icon ${status}">${status==='correct'?'✓':status==='skipped'?'↷':'·'}</div><p class="eyebrow">${status==='correct'?'Correct':status==='skipped'?'Skipped':'Keep practising'}</p><div class="question">${esc(q.answer)}</div><p>${esc(q.text)} = ${esc(q.answer)}</p>${q.steps?.length?`<details><summary>Review the calculation</summary><ol>${q.steps.map(t=>`<li>${esc(t)}</li>`).join('')}</ol></details>`:''}<button class="primary" id="next">${questionIndex>=config.count||timerExpired()?'View results':'Next question →'}</button>`;
      $('#next').onclick=next;$('#next').focus();
    }
    function reveal(){
      answerReady=true;form.hidden=false;questionStart=clock.now();$('#phase').textContent=mode==='Visualization'?'Build the number':'Your answer';
      if(mode==='Memory'){$('#exerciseBoard').replaceChildren();prompt.textContent='Recall the number';}
      if(mode==='Flash Anzan')prompt.textContent='What is the total?';
      if(mode==='Visualization'){$('#response').hidden=true;$('#response').disabled=true;}
      else $('#response').focus();
    }
    function present(){
      if(stopped||locked)return;
      if(mode==='Recognition'){prompt.textContent='Read the beads';board=abacus($('#exerciseBoard'),boardPrefs,q.answer,true,true);reveal();}
      else if(mode==='Visualization'){prompt.textContent=q.text;board=abacus($('#exerciseBoard'),boardPrefs,'0',true);reveal();}
      else if(mode==='Memory'){
        $('#phase').textContent='Remember this';if(config.display==='Beads')abacus($('#exerciseBoard'),boardPrefs,q.answer,true,true);else prompt.textContent=q.text;
        clock.after(reveal,config.duration);
      }else if(mode==='Flash Anzan'){
        let i=0;
        function flash(){if(i>=q.sequence.length){reveal();return;}$('#phase').textContent=`Term ${i+1} of ${q.sequence.length}`;prompt.textContent=q.sequence[i++];clock.after(()=>{prompt.textContent='·';clock.after(flash,config.interval);},config.duration);}
        flash();
      }else {
        prompt.textContent=q.text;
        if(config.board&&config.type==='practice')abacus($('#exerciseBoard'),{...prefs,decimal:config.decimals?Math.max(1,prefs.decimal):prefs.decimal});
        reveal();
      }
    }
    form.onsubmit=e=>{e.preventDefault();submit();};$('#skip').onclick=()=>submit('skipped');
    function tick(){
      if(stopped||locked)return;
      const elapsed=(clock.now()-(config.timing==='session'?sessionStart:questionStart))/1000;
      $('#clock').textContent=config.limit&&(answerReady||config.timing==='session')?`${Math.max(0,config.limit-elapsed).toFixed(1)} s`:'';
      if(timerExpired()){
        if(!answerReady){answerReady=true;questionStart=clock.now();}
        submit('skipped');finish();return;
      }
      if(answerReady&&config.limit&&config.timing==='question'&&elapsed>=config.limit){submit('skipped');return;}
      clock.after(tick,100);
    }
    if(config.countdown&&['Memory','Flash Anzan'].includes(mode)){
      let n=config.countdown;
      const countdown=()=>{if(n===0){present();return;}$('#phase').textContent='Get ready';prompt.textContent=String(n--);clock.after(countdown,1000);};countdown();
    }else present();
    tick();
    currentPause=pause;
  }
  let currentPause=()=>{};
  const onVisibility=()=>{if(document.hidden)currentPause();};
  document.addEventListener('visibilitychange',onVisibility);next();
  return {end:finish,dispose(){if(!stopped){stopped=true;clock.destroy();document.removeEventListener('visibilitychange',onVisibility);if(rows.length)onFinish({date:new Date().toISOString(),config,rows,summary:summarize(rows)},true);}document.removeEventListener('visibilitychange',onVisibility);},get question(){return lastQuestion;}};
}
