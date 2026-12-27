(function(){
  'use strict';
  const $=id=>document.getElementById(id),g=GuitarAudio,strings=g.strings;
  let selected=0,stream=null,context=null,analyser=null,source=null,frame=null,last=0,history=[],generation=0,pending=false;
  const status=$('tunerStatus'), feedback=$('tunerFeedback'), grid=$('stringGrid');
  const buttons=strings.map((s,i)=>{const b=document.createElement('button');b.type='button';b.className='string-choice';
    b.innerHTML='<small>'+(6-i)+' 弦</small><strong>'+s.name+'</strong><small>'+s.frequency.toFixed(1)+' Hz</small>';
    b.addEventListener('click',()=>{$('autoString').checked=false;select(i);});grid.appendChild(b);return b;});
  function select(i){selected=i;history=[];buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));resetDisplay();}
  function resetDisplay(){$('tunerNote').textContent=strings[selected].name;$('tunerHz').textContent='目标 '+strings[selected].frequency.toFixed(2)+' Hz';$('tunerNeedle').style.left='50%';feedback.classList.remove('good');feedback.textContent='轻拨一根琴弦';}
  function showPitch(hz){
    if($('autoString').checked){let best=0;for(let i=1;i<strings.length;i++)if(Math.abs(g.cents(hz,strings[i].frequency))<Math.abs(g.cents(hz,strings[best].frequency)))best=i;if(best!==selected)select(best);}
    const diff=g.cents(hz,strings[selected].frequency),abs=Math.abs(diff);
    $('tunerNote').textContent=strings[selected].name;$('tunerHz').textContent=hz.toFixed(2)+' Hz / '+strings[selected].frequency.toFixed(2)+' Hz';
    $('tunerNeedle').style.left=(50+Math.max(-50,Math.min(50,diff)))+'%';
    feedback.classList.toggle('good',abs<=5);
    feedback.textContent=abs<=5?'音高已对准 ✓':abs>100?'与目标音高差距较大，请确认当前琴弦':(diff<0?'偏低，稍微收紧 ':'偏高，稍微放松 ')+(diff>0?'+':'')+Math.round(diff)+'¢';
  }
  function loop(t){if(!analyser)return; frame=requestAnimationFrame(loop);if(t-last<100)return;last=t;
    const data=new Float32Array(analyser.fftSize);analyser.getFloatTimeDomainData(data);
    const hz=g.detectPitch(data,context.sampleRate);
    if(!hz){history=[];feedback.classList.remove('good');feedback.textContent='等待清晰的单根琴弦音…';return;}
    history.push(hz);if(history.length>5)history.shift();
    const sorted=[...history].sort((a,b)=>a-b);showPitch(sorted[Math.floor(sorted.length/2)]);
  }
  async function start(){
    if(stream||pending)return;
    const token=++generation;g.stop();pending=true;
    $('startTuner').disabled=true;$('stopTuner').disabled=false;$('stopTuner').textContent='取消';
    status.textContent='正在申请麦克风权限，可随时取消。';
    if(!navigator.mediaDevices?.getUserMedia){stop('此浏览器不支持麦克风调音，请使用参考音。');return;}
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('不支持 Web Audio');
      // Unlock audio in the user gesture, before the asynchronous permission prompt.
      const ctx=new Audio();context=ctx;
      const resumed=ctx.state==='suspended'?Promise.resolve(ctx.resume()):Promise.resolve();
      resumed.catch(()=>{}); // The permission request can outlive a canceled context.
      const next=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(token!==generation||document.hidden){next.getTracks().forEach(t=>t.stop());if(token===generation)stop();return;}
      stream=next;await resumed;
      if(token!==generation)return;
      if(document.hidden||stream.getTracks().every(t=>t.readyState==='ended')){stop('麦克风已关闭，请重新开启。');return;}
      analyser=ctx.createAnalyser();analyser.fftSize=4096;
      source=ctx.createMediaStreamSource(stream);source.connect(analyser);
      stream.getTracks().forEach(track=>track.addEventListener('ended',()=>{if(token===generation)stop('麦克风连接已中断，请重新开启。');}));
      pending=false;$('stopTuner').textContent='停止';last=0;
      status.textContent='监听中：请轻拨一根空弦。';frame=requestAnimationFrame(loop);
    }catch(e){if(token===generation)stop('无法开启麦克风，请检查浏览器权限，也可以使用参考音。');}
  }
  function stop(message='麦克风已关闭。'){
    generation++;pending=false;if(frame!==null)cancelAnimationFrame(frame);frame=null;analyser=null;
    if(source){try{source.disconnect();}catch{}source=null;}
    if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
    if(context){try{Promise.resolve(context.close()).catch(()=>{});}catch{}context=null;}
    $('startTuner').disabled=false;$('stopTuner').disabled=true;$('stopTuner').textContent='停止';
    status.textContent=message;select(selected);
  }
  $('startTuner').addEventListener('click',start);$('stopTuner').addEventListener('click',()=>stop());
  $('playReference').addEventListener('click',async()=>{
    if(stream||pending)stop();const token=++generation;const string=strings[selected];
    try{await g.playFrequencies([string.frequency],0,2);if(token===generation)status.textContent='播放 '+string.name+' 参考音。';}
    catch{if(token===generation)status.textContent='无法播放参考音，请检查设备音频设置。';}
  });
  function leave(){if(stream||pending)stop();else generation++;g.stop();}
  window.addEventListener('pagehide',leave);document.addEventListener('visibilitychange',()=>{if(document.hidden)leave();});
  select(0);
})();
