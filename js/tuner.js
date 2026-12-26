(function(){
  'use strict';
  const $=id=>document.getElementById(id),g=GuitarAudio,strings=g.strings;
  let selected=0,stream=null,context=null,analyser=null,frame=null,last=0,history=[],generation=0;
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
    if(stream)return;const token=++generation;$('startTuner').disabled=true;
    if(!navigator.mediaDevices?.getUserMedia){status.textContent='此浏览器不支持麦克风调音，请使用参考音。';$('startTuner').disabled=false;return;}
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;if(!Audio)throw Error('不支持 Web Audio');
      const next=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
      if(token!==generation){next.getTracks().forEach(t=>t.stop());return;}
      stream=next;context=new Audio();await context.resume();if(token!==generation)return;
      analyser=context.createAnalyser();analyser.fftSize=4096;
      context.createMediaStreamSource(stream).connect(analyser);
      $('stopTuner').disabled=false;status.textContent='监听中：请轻拨一根空弦。';frame=requestAnimationFrame(loop);
    }catch(e){stop();status.textContent='无法开启麦克风，请检查浏览器权限，也可以使用参考音。';}
  }
  function stop(){generation++;if(frame!==null)cancelAnimationFrame(frame);frame=null;analyser=null;if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;if(context)context.close().catch(()=>{});context=null;$('startTuner').disabled=false;$('stopTuner').disabled=true;status.textContent='麦克风已关闭。';resetDisplay();}
  $('startTuner').addEventListener('click',start);$('stopTuner').addEventListener('click',stop);
  $('playReference').addEventListener('click',async()=>{if(stream)stop();try{await g.playFrequencies([strings[selected].frequency],0,2);status.textContent='播放 '+strings[selected].name+' 参考音。';}catch{status.textContent='无法播放参考音，请检查设备音频设置。';}});
  window.addEventListener('pagehide',()=>{stop();g.stop();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&stream)stop();});
  select(0);
})();
