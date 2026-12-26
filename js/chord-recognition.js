/*
 * Adapted from Gavin Zhang's Chord Detective browser recognition engine
 * (chord-playback.js, https://github.com/gavinz0228/Chord-Detective).
 * Apache License 2.0: see /licenses/chord-detective-APACHE-2.0.txt.
 * Modifications: guitar-frequency bounds, reusable buffers, conservative triad
 * matching and abstention; no network/model or music-recording dependency.
 */
(function(root){
  'use strict';
  const names='C C# D D# E F F# G G# A A# B'.split(' ');
  const wrap=n=>((n%12)+12)%12;
  const choices=names.flatMap((name,root)=>[
    {name,root,pcs:[0,4,7].map(i=>wrap(i+root))},
    {name:name+'m',root,pcs:[0,3,7].map(i=>wrap(i+root))}
  ]);
  const empty=()=>Array(12).fill(0);
  function fft(real,imag){
    const n=real.length;
    for(let i=1,j=0;i<n;i++){
      let bit=n>>1;
      for(;j&bit;bit>>=1) j^=bit;
      j^=bit;
      if(i<j){const r=real[i],v=imag[i];real[i]=real[j];imag[i]=imag[j];real[j]=r;imag[j]=v;}
    }
    for(let len=2;len<=n;len<<=1){
      const theta=-2*Math.PI/len,wR=Math.cos(theta),wI=Math.sin(theta);
      for(let i=0;i<n;i+=len){
        let wr=1,wi=0;
        for(let j=0;j<len/2;j++){
          const a=i+j,b=a+len/2,uR=real[a],uI=imag[a],vR=real[b]*wr-imag[b]*wi,vI=real[b]*wi+imag[b]*wr;
          real[a]=uR+vR;imag[a]=uI+vI;real[b]=uR-vR;imag[b]=uI-vI;
          const nwR=wr*wR-wi*wI;wi=wr*wI+wi*wR;wr=nwR;
        }
      }
    }
  }
  let scratch=null;
  function spectrum(samples,sr){
    const p=empty();
    if(!samples||samples.length<1024||!Number.isFinite(sr)||sr<8000)return {p,bass:null,rms:0};
    // Decimate to about 12 kHz: all wanted fundamental frequencies are below
    // 1 kHz. Box averaging reduces ultrasonic aliases. Keep ~0.5–0.75 s.
    const stride=Math.max(1,Math.floor(sr/12000)), count=Math.floor(samples.length/stride), rate=sr/stride;
    const n=2**Math.ceil(Math.log2(Math.max(4096,count)));
    if(!scratch||scratch.n!==n||scratch.count!==count){
      scratch={n,count,real:new Float32Array(n),imag:new Float32Array(n),
        window:Float32Array.from({length:count},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/(count-1)))};
    }
    const {real,imag,window}=scratch;real.fill(0);imag.fill(0);
    let sum=0,mean=0;
    for(let i=0;i<count;i++){
      let v=0;
      for(let j=0;j<stride;j++)v+=samples[i*stride+j]/stride;
      real[i]=v;mean+=v/count;
    }
    for(let i=0;i<count;i++){
      const v=real[i]-mean;sum+=v*v;real[i]=v*window[i];
    }
    const rms=Math.sqrt(sum/count);
    if(rms<.0015)return {p,bass:null,rms};
    fft(real,imag);
    const lo=Math.max(2,Math.ceil(68*n/rate)),hi=Math.min(n/2-2,Math.ceil(1600*n/rate));
    let peak=0;
    for(let b=1;b<=hi+1;b++){real[b]=Math.hypot(real[b],imag[b]);if(b>=lo)peak=Math.max(peak,real[b]);}
    if(peak<count*.00008)return {p,bass:null,rms};
    const peaks=[];
    for(let b=lo;b<=hi;b++){
      const a=real[b-1],m=real[b],c=real[b+1];
      if(m<=a||m<=c||m<peak*.07)continue;
      const offset=.5*(a-c)/(a-2*m+c);
      const freq=(b+Math.max(-.5,Math.min(.5,offset)))*rate/n;
      const pitch=69+12*Math.log2(freq/440),midi=Math.round(pitch);
      if(midi<37||midi>81||Math.abs(pitch-midi)>.48)continue;
      // Reject weaker exact harmonics of earlier fundamental candidates.
      const overtone=peaks.some(q=>{
        const ratio=freq/q.freq;
        return q.mag>m*1.35&&ratio>1.9&&Math.abs(ratio-Math.round(ratio))<.045;
      });
      if(overtone)continue;
      peaks.push({freq,mag:m,midi});
      p[wrap(midi)]+=m/Math.sqrt(Math.max(1,freq/350));
    }
    // The chroma represents relative pitch-class strength, not probabilities.
    const base=peaks.find(q=>q.freq<350&&q.mag>peak*.15);
    const max=Math.max(...p,1e-8);
    return {p:p.map(x=>Math.sqrt(x/max)),bass:base?wrap(base.midi):null,rms};
  }
  function match(frame){
    const p=frame.p||empty(), total=p.reduce((s,x)=>s+x*x,0);
    const distinct=p.filter(x=>x>=.27).length;
    if(distinct<3||total<=0)return {name:null,score:0,reason:'insufficient'};
    const ranked=choices.map(c=>{
      const hit=c.pcs.reduce((s,i)=>s+p[i]**2,0);
      const precision=hit/total;
      const coverage=c.pcs.reduce((s,i)=>s+p[i],0)/3;
      const min=Math.min(...c.pcs.map(i=>p[i]));
      const score=.65*precision+.30*coverage+.05*(frame.bass===c.root?1:0);
      return {name:c.name,pcs:c.pcs,score,min,precision,coverage};
    }).sort((a,b)=>b.score-a.score);
    const best=ranked[0],second=ranked[1];
    if(best.min<.28||best.precision<.75||best.score<.72||best.score-second.score<.07)
      return {name:null,score:best.score,reason:'uncertain',candidate:best.name};
    return {name:best.name,score:best.score,reason:'matched',pcs:best.pcs};
  }
  function recognize(samples,sr){const frame=spectrum(samples,sr);return {...match(frame),rms:frame.rms};}
  root.GuitarChordRecognition={spectrum,match,recognize,choices};
})(typeof globalThis!=='undefined'?globalThis:window);
