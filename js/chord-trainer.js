(function(){
  'use strict';
  const $=id=>document.getElementById(id);
  const first=$('trainerFirst'),second=$('trainerSecond'),mic=$('trainerMic'),manual=$('trainerManual');
  const listen=$('trainerListen'),stopBtn=$('trainerStop'),confirmBtn=$('trainerConfirm'),skipBtn=$('trainerSkip');
  const presetButtons=[...document.querySelectorAll('[data-pair]')],durationButtons=[...document.querySelectorAll('[data-duration]')];
  const supported=[...first.options].map(o=>o.value);
  let chords={},duration=60,mode=null,session=null,token=0,stream=null,audio=null,analyser=null,source=null,frame=null,timer=null,ready=false,preparing=false;
  let stableName=null,stableCount=0,lastCounted=null,quietFrames=0,ignoreUntil=0;
  const params=new URLSearchParams(location.search);
  const initialFirst=params.get('first')||params.get('chord'),initialSecond=params.get('second');
  if(supported.includes(initialFirst))first.value=initialFirst;
  if(supported.includes(initialSecond))second.value=initialSecond;
  if(first.value===second.value)second.value=supported.find(c=>c!==first.value);
  function fmtTime(seconds){return seconds+'s';}
  function renderFeedback(kind,title,body,badge){
    const updates=[['trainerFeedbackTitle',title],['trainerFeedbackBody',body],['trainerBadge',badge]];
    for(const [id,text] of updates){const el=$(id);if(el.textContent!==text)el.textContent=text;}
    $('trainerFeedback').classList.toggle('good',kind==='good');
    $('trainerFeedback').classList.toggle('try',kind==='try');
  }
  function selected(){return session?session.pair:[first.value,second.value];}
  function current(){let p=selected();return p[session?.index??0];}
  function next(){let p=selected();return p[1-(session?.index??0)];}
  function renderTargets(){
    const a=current(),b=next();
    $('trainerTarget').textContent=a;$('trainerNext').textContent=b;
    if(chords[a])window.renderChord('trainerDiagram',chords[a]);if(chords[b])window.renderChord('trainerNextDiagram',chords[b]);
  }
  function updatePresets(){
    presetButtons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pair===first.value+','+second.value)));
  }
  function refreshControls(){
    const busy=Boolean(session)||preparing;
    first.disabled=second.disabled=busy;
    presetButtons.forEach(b=>b.disabled=busy);durationButtons.forEach(b=>b.disabled=busy);
    mic.disabled=manual.disabled=!ready||busy;
    stopBtn.disabled=!busy;
    // Do not let synthesized reference tones feed back into recognition.
    listen.disabled=!ready||Boolean(session)||preparing;
    confirmBtn.hidden=mode!=='manual'||!session;
    skipBtn.hidden=!session;
    $('trainerRateLabel').textContent=mode==='manual'?'自评完成率':'识别通过率';
  }
  function transitionText(s){const times=s?.transitions||[];return '成功转换 '+times.length+' 次 · 平均 '+(times.length?(times.reduce((n,t)=>n+t,0)/times.length).toFixed(1)+'s':'—');}
  function updateStats(){
    const left=session?Math.max(0,Math.ceil((session.deadline-Date.now())/1000)):duration;
    $('trainerTime').textContent=fmtTime(left);
    $('trainerCount').textContent=String(session?.correct??0);
    $('trainerRate').textContent=session?.attempts?Math.round(100*session.correct/session.attempts)+'%':'—';
    $('trainerTimebar').style.width=100*(left/duration)+'%';
    $('trainerTransitionStats').textContent=transitionText(session);
    return left;
  }
  function setupChanged(changed){
    if(session||preparing)return;
    if(first.value===second.value){
      const other=changed===first?second:first;other.value=supported.find(c=>c!==changed.value);
    }
    updatePresets();renderTargets();
  }
  first.addEventListener('change',()=>setupChanged(first));second.addEventListener('change',()=>setupChanged(second));
  presetButtons.forEach(b=>b.addEventListener('click',()=>{
    if(session||preparing)return;
    [first.value,second.value]=b.dataset.pair.split(',');setupChanged();
  }));
  durationButtons.forEach(b=>b.addEventListener('click',()=>{
    if(session||preparing)return;
    duration=Number(b.dataset.duration);
    durationButtons.forEach(x=>x.setAttribute('aria-pressed',String(x===b)));
    updateStats();
  }));
  function closeAudio(){
    if(frame){clearInterval(frame);frame=null;}
    if(source){try{source.disconnect();}catch{}source=null;}
    if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
    if(audio){const ctx=audio;audio=null;try{Promise.resolve(ctx.close()).catch(()=>{});}catch{}}
    analyser=null;
  }
  function beginSession(which){
    mode=which;preparing=false;
    window.GuitarAudio?.stop();
    const pair=[first.value,second.value];
    session={started:Date.now(),deadline:Date.now()+duration*1000,index:0,pair,attempts:0,correct:0,transitions:[],lastPassAt:null,lastPassName:null,
      stats:Object.fromEntries(pair.map(name=>[name,{name,attempts:0,correct:0}]))};
    stableName=null;stableCount=0;lastCounted=null;quietFrames=0;ignoreUntil=0;
    $('trainerResult').hidden=true;
    updateStats();renderTargets();refreshControls();
    renderFeedback('neutral',which==='manual'?'开始手动练习':'听音中',which==='manual'?'按图弹响当前和弦，自己确认后进入下一个。':'清晰扫一次当前和弦，保持片刻。识别稳定后自动进入下一个。',which==='manual'?'自我确认':'本机识别');
    timer=setInterval(()=>{if(session&&updateStats()<=0)finish('time');},150);
    if(window.matchMedia('(max-width:720px)').matches)$('trainerFeedback').closest('.trainer-stage')?.scrollIntoView({block:'start'});
  }
  async function startMicrophone(){
    if(!ready||session||preparing)return;
    if(!navigator.mediaDevices?.getUserMedia||!(window.AudioContext||window.webkitAudioContext)){
      renderFeedback('try','麦克风不可用','此设备无法启动浏览器麦克风。请选择手动练习，仍可记录转换次数和用时。','可手动练习');return;
    }
    const run=++token;
    preparing=true;refreshControls();
    renderFeedback('neutral','正在申请麦克风','请允许浏览器使用麦克风。你随时可以取消。','等待权限');
    try{
      const Ctx=window.AudioContext||window.webkitAudioContext;
      const ctx=new Ctx();audio=ctx;
      if(ctx.state==='suspended')await ctx.resume();
      if(run!==token)return;
      const captured=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(run!==token){captured.getTracks().forEach(t=>t.stop());return;}
      stream=captured;
      source=ctx.createMediaStreamSource(stream);
      analyser=ctx.createAnalyser();analyser.fftSize=32768;analyser.smoothingTimeConstant=0;
      // Analyser only, never connect live input to speakers.
      source.connect(analyser);
      const buffer=new Float32Array(analyser.fftSize);
      beginSession('microphone');
      frame=setInterval(()=>{
        if(!session||!analyser||!audio)return;
        try{analyser.getFloatTimeDomainData(buffer);processAudio(window.GuitarChordRecognition.recognize(buffer,audio.sampleRate));}
        catch{finish('input-error');}
      },170);
      stream.getTracks().forEach(track=>track.addEventListener('ended',()=>{if(session&&mode==='microphone')finish('input-error');}));
    }catch(err){
      if(run!==token)return;
      closeAudio();preparing=false;mode=null;refreshControls();
      renderFeedback('try','无法开启麦克风','请检查网页的麦克风权限。也可以选择手动练习，不需要授权。','可手动练习');
    }
  }
  function processAudio(result){
    const now=Date.now();
    if(!session||now<ignoreUntil)return;
    if(result.rms<.0015){
      quietFrames++;stableName=null;stableCount=0;
      if(quietFrames>=3){lastCounted=null;renderFeedback('neutral','等待下一次弹奏','按好当前和弦，再清晰扫弦。','听音中');}
      return;
    }
    quietFrames=0;
    if(!result.name){
      stableName=null;stableCount=0;
      renderFeedback('neutral','还不能确定','试试让三个和弦音都清晰一些。未确定的结果不计为错误。','识别不确定');
      return;
    }
    if(lastCounted===result.name&&result.name!==current()){
      renderFeedback('neutral','请弹下一个和弦','当前仍听到 '+result.name+'。准备好后弹 '+current()+'。','等待转换');return;
    }
    if(result.name===stableName)stableCount++;else{stableName=result.name;stableCount=1;}
    if(stableCount<3){
      renderFeedback('neutral','识别 '+result.name+' 中','保持片刻，等待识别稳定。','暂定');
      return;
    }
    if(lastCounted===result.name)return;
    const target=current();
    lastCounted=result.name;
    if(result.name===target){
      recordAttempt(true,false);
    }else{
      recordAttempt(false,false);
      renderFeedback('try','听起来像 '+result.name,'当前目标是 '+target+'。看指法图调整后再弹，识别有疑问时可跳过。','暂未匹配');
    }
  }
  function recordAttempt(passed,advanceOnFail){
    if(!session)return;
    const target=current(),stats=session.stats[target];stats.attempts++;session.attempts++;
    if(passed){
      stats.correct++;session.correct++;
      const at=Date.now();
      if(session.lastPassAt!==null&&session.lastPassName!==target)session.transitions.push((at-session.lastPassAt)/1000);
      session.lastPassAt=at;session.lastPassName=target;
    }else if(advanceOnFail){session.lastPassAt=null;session.lastPassName=null;}
    if(passed||advanceOnFail){
      session.index=1-session.index;renderTargets();
      // A trailing FFT window may still contain the previous chord. Ignore it.
      ignoreUntil=Date.now()+800;stableName=null;stableCount=0;quietFrames=0;
      renderFeedback(passed?'good':'try',passed?(mode==='manual'?'已确认 '+target:'通过 '+target):'已跳过 '+target,'下一个目标：'+current()+'。','继续练习');
    }
    updateStats();
  }
  function finish(reason){
    if(!session&&!preparing)return;
    token++;
    if(timer){clearInterval(timer);timer=null;}
    const completed=session;
    const usedMode=mode;
    session=null;preparing=false;
    closeAudio();refreshControls();
    if(!completed){mode=null;refreshControls();renderFeedback('neutral','已取消','可以重新选择训练模式。','未开始');return;}
    const seconds=Math.max(1,Math.min(duration,Math.round((Date.now()-completed.started)/1000)));
    // Preserve final metrics until a new session begins.
    $('trainerTime').textContent=reason==='time'?'0s':fmtTime(Math.max(0,duration-seconds));
    $('trainerCount').textContent=String(completed.correct);
    $('trainerRate').textContent=completed.attempts?Math.round(100*completed.correct/completed.attempts)+'%':'—';
    $('trainerTimebar').style.width=100*Math.max(0,duration-seconds)/duration+'%';
    $('trainerTransitionStats').textContent=transitionText(completed);
    const payload={type:'chord-trainer',seconds,attempts:completed.attempts,correct:completed.correct,
      chords:Object.values(completed.stats),mode:usedMode};
    let saved=false;
    try{if(window.GuitarProgress?.recordSession){const value=window.GuitarProgress.recordSession(payload);saved=value!==false&&window.GuitarProgress.summarize?.().persistent!==false;}}
    catch{}
    $('trainerResult').hidden=false;
    $('trainerResultTitle').textContent=reason==='input-error'?'麦克风已中断，练习结束':'本次练习结束';
    $('trainerResultText').textContent='练习 '+seconds+' 秒，完成 '+completed.correct+' 次目标和弦，尝试 '+completed.attempts+' 次。'+transitionText(completed)+'。'+
      (usedMode==='manual'?'结果来自你的自评。':'结果是自动识别的练习参考。')+
      (saved?' 已记录到我的练习。':' 本次结果显示于此页，练习记录暂不可用。');
    renderFeedback('neutral','练习完成',reason==='input-error'?'麦克风中断；可以再试一次或选择手动练习。':'休息一下，保持手腕放松。准备好就开始下一组。','已结束');
  }
  mic.addEventListener('click',startMicrophone);
  manual.addEventListener('click',()=>{if(ready&&!session&&!preparing)beginSession('manual');});
  stopBtn.addEventListener('click',()=>finish('manual-stop'));
  $('trainerAgain').addEventListener('click',()=>{document.querySelector('.trainer-card').scrollIntoView({block:'start'});mic.focus({preventScroll:true});});
  confirmBtn.addEventListener('click',()=>{if(session&&mode==='manual')recordAttempt(true,false);});
  skipBtn.addEventListener('click',()=>{if(session){lastCounted=stableName;recordAttempt(false,true);}});
  listen.addEventListener('click',async()=>{
    if(!ready||session||preparing)return;
    try{await window.GuitarAudio.playFrequencies(window.GuitarAudio.chordFrequencies(chords[current()].frets),.055,1);}
    catch{renderFeedback('try','参考音暂不可用','这不影响手动练习或麦克风训练。','未播放');}
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&(session||preparing))finish('hidden');});
  window.addEventListener('pagehide',()=>{if(session||preparing)finish('exit');window.GuitarAudio?.stop();});
  fetch('data/chords.json').then(r=>{if(!r.ok)throw Error('load');return r.json();}).then(d=>{
    chords=Object.fromEntries(d.chords.filter(c=>supported.includes(c.name)).map(c=>[c.name,c]));
    if(!supported.every(c=>chords[c]))throw Error('incomplete');
    ready=true;renderTargets();refreshControls();
  }).catch(()=>{
    renderFeedback('try','无法读取和弦指法','请刷新网页再试。','数据未载入');
  });
  updatePresets();updateStats();refreshControls();
})();
