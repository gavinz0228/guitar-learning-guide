(function(root){
  'use strict';
  const openMidi=[40,45,50,55,59,64];
  const frequency=midi=>440*Math.pow(2,(midi-69)/12);
  const stringNames=['E2','A2','D3','G3','B3','E4'];
  const strings=openMidi.map((m,i)=>({name:stringNames[i],frequency:frequency(m)}));
  function chordFrequencies(frets){return frets.flatMap((f,i)=>f<0?[]:[frequency(openMidi[i]+f)]);}
  function cents(frequency,target){return 1200*Math.log2(frequency/target);}
  // YIN-style normalized difference on downsampled frames, with sub-sample interpolation.
  function detectPitch(samples,sampleRate){
    const stride=Math.max(1,Math.floor(sampleRate/12000));
    const rate=sampleRate/stride, n=Math.floor(samples.length/stride);
    const x=new Float32Array(n);
    let sum=0;for(let i=0;i<n;i++){let v=0;for(let j=0;j<stride;j++)v+=samples[i*stride+j];x[i]=v/stride;sum+=x[i]*x[i];}
    if(Math.sqrt(sum/n)<0.008)return null;
    const max=Math.min(Math.floor(rate/65),Math.floor(n/2)), min=Math.floor(rate/410);
    if(max<=min)return null;
    const diff=new Float64Array(max+1), norm=new Float64Array(max+1);norm[0]=1;
    let cumulative=0;
    for(let lag=1;lag<=max;lag++){
      let d=0;for(let i=0;i<n-max;i++){const dx=x[i]-x[i+lag];d+=dx*dx;}
      diff[lag]=d;cumulative+=d;norm[lag]=cumulative ? d*lag/cumulative:1;
    }
    let index=-1;
    for(let lag=min;lag<max;lag++){
      if(norm[lag]<0.15){while(lag+1<=max&&norm[lag+1]<norm[lag])lag++;index=lag;break;}
    }
    if(index<=min||index>=max||norm[index]>.15)return null;
    const a=norm[index-1],b=norm[index],c=norm[index+1],den=a-2*b+c;
    const delta=den?0.5*(a-c)/den:0;
    return rate/(index+Math.max(-.5,Math.min(.5,delta)));
  }
  let ctx,active=[],generation=0;
  async function playFrequencies(freqs,stagger=.04,duration=1.2){
    stop();const token=generation;
    if(!ctx){const Audio=root.AudioContext||root.webkitAudioContext;if(!Audio)throw new Error('AudioContext unavailable');ctx=new Audio();}
    if(ctx.state==='suspended')await ctx.resume();
    if(token!==generation)return false;
    freqs.forEach((freq,i)=>{
      const t=ctx.currentTime+i*stagger,osc=ctx.createOscillator(),gain=ctx.createGain();
      // A gentle reference tone, not a recording or instrument sample.
      osc.type='triangle';osc.frequency.value=freq;
      gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(.22/Math.sqrt(freqs.length),t+.022);
      gain.gain.exponentialRampToValueAtTime(.0001,t+duration);osc.connect(gain);gain.connect(ctx.destination);
      osc.start(t);osc.stop(t+duration+.03);active.push(osc);
      osc.onended=()=>{active=active.filter(o=>o!==osc);osc.disconnect();gain.disconnect();};
    });
  }
  function stop(){generation++;for(const osc of active){try{osc.stop();}catch{}}active=[];}
  root.GuitarAudio={strings,chordFrequencies,cents,detectPitch,playFrequencies,stop};
})(typeof globalThis!=='undefined'?globalThis:window);
