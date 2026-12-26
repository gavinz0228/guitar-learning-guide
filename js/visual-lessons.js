/* Interactive educational diagrams. Chord names and shapes are conventional open-position drills. */
(function (root) {
  'use strict';
  const CHORDS = {
    Em: { name:'Em', notes:['E','G','B'], frets:[0,2,2,0,0,0], fingers:[0,2,3,0,0,0] },
    Am: { name:'Am', notes:['A','C','E'], frets:[-1,0,2,2,1,0], fingers:[0,0,2,3,1,0] },
    C: { name:'C', notes:['C','E','G'], frets:[-1,3,2,0,1,0], fingers:[0,3,2,0,1,0] },
    G: { name:'G', notes:['G','B','D'], frets:[3,2,0,0,0,3], fingers:[2,1,0,0,0,3] }
  };
  const FINGERS = {1:'食指',2:'中指',3:'无名指',4:'小指'};
  const MIDI = [40,45,50,55,59,64];
  const NOTES = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
  const PATTERNS = {
    quarter:{ subdivisions:1, strokes:['D','D','D','D'], title:'四分音符', tip:'每拍下扫一次，手返回原位时不要扫到琴弦。数字 1–4 对应四拍。' },
    eighth:{ subdivisions:2, strokes:['D','U','D','U','D','U','D','U'], title:'八分音符', tip:'“1 和 2 和 3 和 4 和”，每拍平均分成两份。数字时下扫，和（&）时上扫。' },
    rest:{ subdivisions:2, strokes:['D','U','D','-','D','U','-','U'], title:'八分音符＋空扫', tip:'每个细分仍保持右手摆动。看到空扫时，右手沿对应方向运动，但让拨片离开弦。' }
  };
  const fingerPositions = c => c.frets.flatMap((f, i) => f>0 ? [{finger:c.fingers[i], string:i, fret:f}] : []).sort((a,b)=>a.finger-b.finger);
  const samePosition = (a,b) => !!a&&!!b&&a.string===b.string&&a.fret===b.fret&&a.finger===b.finger;
  function planTransition(from,to) {
    const a=Object.fromEntries(fingerPositions(from).map(p=>[p.finger,p])), b=Object.fromEntries(fingerPositions(to).map(p=>[p.finger,p]));
    return [...new Set([...Object.keys(a),...Object.keys(b)])].map(Number).sort().map(finger=>{
      const start=a[finger], end=b[finger];
      return {finger,start,end,action: samePosition(start,end)?'keep':!start?'add':!end?'lift':'move'};
    });
  }
  function rhythmFrame(patternId,bpm,elapsed=0) {
    const pattern=PATTERNS[patternId]||PATTERNS.quarter;
    const stepMs=60000/bpm/pattern.subdivisions;
    const whole=Math.max(0,elapsed)/stepMs;
    const index=Math.floor(whole)%pattern.strokes.length;
    const phase=whole-Math.floor(whole);
    const beat=Math.floor(index/pattern.subdivisions)+1, sub=index%pattern.subdivisions;
    const direction=pattern.subdivisions===1||sub===0?'D':'U';
    return {index,beat,sub,stroke:pattern.strokes[index],direction,phase,stepMs};
  }
  function pitchForString(chord,index){
    const fret=chord.frets[index];
    if(fret<0)return null;
    const midi=MIDI[index]+fret;
    return {midi,note:NOTES[midi%12]+(Math.floor(midi/12)-1),frequency:440*2**((midi-69)/12)};
  }
  root.GuitarVisualLessons={CHORDS,FINGERS,PATTERNS,fingerPositions,planTransition,rhythmFrame,pitchForString};
  if(!root.document)return;
  const doc=root.document,$=id=>doc.getElementById(id);
  if(!$('vl-finger-board'))return;
  const SVG='http://www.w3.org/2000/svg';
  const make=(tag,attrs={},parent=null,text=null)=>{
    const el=doc.createElementNS(SVG,tag);
    for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));
    if(text!==null)el.textContent=text;
    if(parent)parent.appendChild(el);
    return el;
  };
  const POS={left:70,dx:49,top:62,dy:40};
  const xy=p=>({x:POS.left+p.string*POS.dx,y:POS.top+p.fret*POS.dy-13});
  const t=(parent,x,y,txt,opts={})=>make('text',{x,y,'font-size':13,fill:'#4c4133','text-anchor':'middle','dominant-baseline':'central','font-family':'system-ui,sans-serif',...opts},parent,txt);
  const line=(p,x1,y1,x2,y2,opts={})=>make('line',{x1,y1,x2,y2,stroke:'#7f715f','stroke-width':1,...opts},p);
  function drawBase(svg,chord) {
    svg.replaceChildren();
    make('rect',{x:43,y:62,width:300,height:162,rx:5,fill:'#efe4d3',stroke:'#dbccb7'},svg);
    for(let i=0;i<6;i++){
      const x=POS.left+i*POS.dx;
      line(svg,x,62,x,222,{'stroke-width':3.1-i*.38,stroke:'#675b4a'});
      t(svg,x,14,(6-i)+' 弦',{'font-size':11,fill:'#6f6251'});
      if(chord){
        const f=chord.frets[i];
        if(f===0)make('circle',{cx:x,cy:36,r:8,fill:'none',stroke:'#326554','stroke-width':2.4},svg);
        if(f===-1){line(svg,x-5,31,x+5,41,{stroke:'#a54227','stroke-width':2.4});line(svg,x+5,31,x-5,41,{stroke:'#a54227','stroke-width':2.4});}
      }
    }
    for(let f=0;f<=4;f++){
      const y=POS.top+f*POS.dy;
      line(svg,43,y,343,y,{stroke:f===0?'#514737':'#b09271','stroke-width':f===0?6:2});
      if(f<4)t(svg,25,y+20,String(f+1),{'font-size':12,fill:'#73624d'});
    }
    t(svg,190,240,'琴枕在上，琴身方向在下',{'font-size':10,fill:'#7d6f5c'});
  }
  function dot(svg,pos,mode='active'){
    const {x,y}=xy(pos);
    const styles={
      active:{fill:'#b74628',stroke:'#9f391e',text:'#fff',opacity:1},
      keep:{fill:'#326554',stroke:'#1f5944',text:'#fff',opacity:1},
      waiting:{fill:'#faf6ee',stroke:'#bd8f77',text:'#88664f',opacity:.9},
      previous:{fill:'#e9d1bc',stroke:'#ad795b',text:'#50392c',opacity:1},
      moving:{fill:'#bf754c',stroke:'#864b32',text:'#fff',opacity:1}
    };
    const s=styles[mode];
    make('circle',{cx:x,cy:y,r:15,fill:s.fill,stroke:s.stroke,'stroke-width':2,opacity:s.opacity,...(mode==='waiting'?{'stroke-dasharray':'3 3'}:{})},svg);
    t(svg,x,y+.3,String(pos.finger),{'font-size':13,'font-weight':800,fill:s.text,opacity:s.opacity});
  }
  function board(svg,chord,{step=99,keep=[]}={}){
    drawBase(svg,chord);
    const positions=fingerPositions(chord);
    positions.forEach((pos,i)=>dot(svg,pos,keep.includes(pos.finger)?'keep':i+1>step?'waiting':i+1===step?'active':'previous'));
    svg.setAttribute('aria-label',chord.name+' 和弦，'+positions.map(x=>FINGERS[x.finger]+'按'+(6-x.string)+'弦'+x.fret+'品').join('，')+'，'+chord.frets.map((f,i)=>f===-1?(6-i)+'弦不弹':f===0?(6-i)+'弦空弦':'').filter(Boolean).join('，'));
  }
  function groupPress(selector,active,attr){doc.querySelectorAll(selector).forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset[attr]===active)));}
  function now(){return root.performance?.now?.()??Date.now();}
  let activeSeconds=0,lastInteraction=null,finalized=false;
  function touchLearning(){
    // Count only intervals between actual lesson interactions, capped so an unattended tab cannot accrue time.
    const at=now();
    if(lastInteraction!==null&&!doc.hidden&&!running&&!switchTimer){const interval=(at-lastInteraction)/1000;if(interval<=8)activeSeconds+=interval;}
    lastInteraction=at;
  }
  doc.addEventListener('visibilitychange',()=>{if(doc.hidden){lastInteraction=null;stopStrum();stopSwitch();}});
  let chordName='Em',step=0;
  try{const requested=new URLSearchParams(root.location.search).get('chord');if(Object.hasOwn(CHORDS,requested))chordName=requested;}catch{}
  async function playPitch(freqs,desc,stagger=.04,duration=1.15){
    touchLearning();
    if(!root.GuitarAudio?.playFrequencies){$('vl-audio-status').textContent='当前设备不支持参考音播放。';return;}
    try{await root.GuitarAudio.playFrequencies(freqs,stagger,duration);$('vl-audio-status').textContent='正在试听：'+desc+'（合成参考音）';}
    catch{$('vl-audio-status').textContent='无法播放参考音，请检查设备音量。';}
  }
  function renderFinger(){
    const c=CHORDS[chordName], pos=fingerPositions(c), total=pos.length+1;
    board($('vl-finger-board'),c,{step});
    groupPress('[data-chord]',chordName,'chord');
    $('vl-finger-stage').textContent=(step===0?'准备':step===total?'完成检查':'逐指放置')+' · '+step+'/'+total;
    const heading=$('vl-finger-heading'), copy=$('vl-finger-instruction');
    if(step===0){heading.textContent='准备 '+c.name+' 和弦';copy.textContent='看图识别空弦（○）与不弹的弦（×）。虚线圆圈是接下来要放手指的位置。';}
    else if(step<=pos.length){const p=pos[step-1];heading.textContent=FINGERS[p.finger]+'按 '+(6-p.string)+' 弦 '+p.fret+' 品';copy.textContent='用指尖按住该弦，靠近这一品朝琴桥一侧的品丝，但不要压在品丝上。'+(step>1?'尽量保留上一步已经放好的手指。':'先保持手腕自然放松。');}
    else{heading.textContent='检查每根弦';copy.textContent='保持全部手指位置，慢慢拨响每根应该发声的弦。若出现闷音，先检查相邻琴弦是否被手指误碰。';}
    const dots=$('vl-finger-dots');dots.replaceChildren();
    for(let i=0;i<=total;i++){const el=doc.createElement('span');if(i<=step)el.className='done';dots.append(el);}
    $('vl-prev-finger').disabled=step===0;$('vl-next-finger').disabled=step===total;
    $('vl-next-finger').textContent=step===total?'已到最后一步':step===pos.length?'检查琴弦 →':'下一步 →';
    const list=$('vl-string-list');list.replaceChildren();
    c.frets.forEach((f,i)=>{
      const button=doc.createElement('button');button.type='button';button.className='vl-string';const p=pitchForString(c,i);
      button.innerHTML='<b>'+(6-i)+'弦</b><small>'+(p?p.note:'× 不弹')+'</small>';
      button.disabled=!p;
      button.setAttribute('aria-label',(6-i)+'弦 '+(p?p.note+' 参考音':'不弹'));
      if(p)button.addEventListener('click',()=>playPitch([p.frequency],(6-i)+'弦 '+p.note,0));
      list.append(button);
    });
  }
  doc.querySelectorAll('[data-chord]').forEach(btn=>btn.addEventListener('click',()=>{touchLearning();chordName=btn.dataset.chord;step=0;renderFinger();}));
  $('vl-prev-finger').addEventListener('click',()=>{touchLearning();step=Math.max(0,step-1);renderFinger();});
  $('vl-next-finger').addEventListener('click',()=>{touchLearning();step=Math.min(fingerPositions(CHORDS[chordName]).length+1,step+1);renderFinger();});
  $('vl-hear-chord').addEventListener('click',()=>playPitch(CHORDS[chordName].frets.map((f,i)=>pitchForString(CHORDS[chordName],i)?.frequency).filter(Boolean),chordName+' 和弦'));
  renderFinger();
  let switchStep=0,switchTimer=null;
  function transitionArrows(svg,plan){
    const defs=make('defs',{},svg),marker=make('marker',{id:'vl-arrow',viewBox:'0 0 10 10',refX:8,refY:5,markerWidth:6,markerHeight:6,orient:'auto-start-reverse'},defs);
    make('path',{d:'M 0 0 L 10 5 L 0 10 z',fill:'#b74628'},marker);
    plan.forEach(p=>{
      if(p.action==='keep'){dot(svg,p.start,'keep');return;}
      if(p.action==='move'){
        const a=xy(p.start),b=xy(p.end),len=Math.hypot(b.x-a.x,b.y-a.y),dx=(b.x-a.x)/(len||1),dy=(b.y-a.y)/(len||1);
        line(svg,a.x+dx*14,a.y+dy*14,b.x-dx*19,b.y-dy*19,{'stroke-width':2.5,stroke:'#b74628','stroke-dasharray':'5 4','marker-end':'url(#vl-arrow)'});
        dot(svg,p.start,'previous');dot(svg,p.end,'moving');
        if(!reduced){
          const markerGroup=make('g',{'aria-hidden':'true'},svg);dot(markerGroup,p.start,'active');
          make('animateTransform',{attributeName:'transform',type:'translate',from:'0 0',to:(b.x-a.x)+' '+(b.y-a.y),dur:'.9s',fill:'freeze',begin:'indefinite'},markerGroup);
          const animation=markerGroup.querySelector('animateTransform');
          // Start when this diagram is mounted, not on the page's first animation clock.
          try{animation.beginElement();}catch{markerGroup.setAttribute('transform','translate('+(b.x-a.x)+' '+(b.y-a.y)+')');}
        }
      }else if(p.action==='add'){dot(svg,p.end,'moving');const a=xy(p.end);t(svg,a.x+15,a.y-18,'+',{'font-weight':800,fill:'#b74628'});}
      else{dot(svg,p.start,'waiting');const a=xy(p.start);t(svg,a.x+14,a.y-18,'↑',{'font-weight':800,fill:'#b74628'});}
    });
  }
  function selectedPair(){const [a,b]=$('vl-transition').value.split('-');return [CHORDS[a],CHORDS[b]];}
  function renderSwitch(){
    const [a,b]=selectedPair(), plan=planTransition(a,b),keep=plan.filter(x=>x.action==='keep').map(x=>x.finger),kept=keep.map(f=>FINGERS[f]).join('、');
    $('vl-transition-from-label').textContent='原和弦 · '+a.name;
    $('vl-transition-to-label').textContent='目标和弦 · '+b.name;
    board($('vl-transition-from'),a,{keep});board($('vl-transition-to'),b,{keep});
    const mover=$('vl-move-board');
    $('vl-switch-line').querySelectorAll('b').forEach((el,i)=>el.classList.toggle('current',i===switchStep));
    const title=$('vl-switch-stage'), msg=$('vl-switch-message');
    if(switchStep===0){board(mover,a,{keep});title.textContent='① 起始 · '+a.name;msg.textContent='慢慢按好原和弦，确认需要的弦可以清晰发声。';}
    if(switchStep===1){
      drawBase(mover,null);transitionArrows(mover,plan);
      title.textContent='② 放松 · 移动其他手指';
      const pieces=plan.filter(p=>p.action!=='keep').map(p=>p.action==='lift'?FINGERS[p.finger]+'抬起':FINGERS[p.finger]+(p.action==='add'?'放到':'移到')+(6-p.end.string)+'弦'+p.end.fret+'品');
      msg.textContent=pieces.join('；')+'。无需沿虚线路径滑弦，抬起一点后再轻轻放下。';
      mover.setAttribute('aria-label','动作路线：'+msg.textContent);
    }
    if(switchStep===2){board(mover,b,{keep});title.textContent='③ 到达 · '+b.name;msg.textContent='按好目标和弦，轻拨每根发声的弦。速度不重要，先练稳定，再尝试随四拍切换。';}
    $('vl-anchor-note').textContent=kept?'保留 '+kept+' 的位置，只移动其他手指；放松，不要用力钳住琴颈。':'这一组指法没有完全相同的手指落点。轻抬手指小幅移动，不要为了保留而扭手腕。';
    $('vl-prev-switch').disabled=switchStep===0;$('vl-next-switch').disabled=switchStep===2;
    $('vl-play-switch').textContent=switchTimer?'⏸ 停止演示':'▶ 自动演示';
  }
  function stopSwitch(){if(switchTimer!==null)root.clearInterval(switchTimer);switchTimer=null;const el=$('vl-play-switch');if(el)el.textContent='▶ 自动演示';}
  $('vl-transition').addEventListener('change',()=>{touchLearning();stopSwitch();switchStep=0;renderSwitch();});
  $('vl-prev-switch').addEventListener('click',()=>{touchLearning();stopSwitch();switchStep=Math.max(0,switchStep-1);renderSwitch();});
  $('vl-next-switch').addEventListener('click',()=>{touchLearning();stopSwitch();switchStep=Math.min(2,switchStep+1);renderSwitch();});
  $('vl-play-switch').addEventListener('click',()=>{touchLearning();if(switchTimer){stopSwitch();return;}switchStep=0;switchTimer=root.setInterval(()=>{if(switchStep>=2){stopSwitch();return;}activeSeconds+=2;switchStep++;renderSwitch();},2000);renderSwitch();});
  renderSwitch();
  let patternId='quarter', bpm=60, elapsed=0, running=false, started=0,lastTick=0,raf=null,previousIndex=-1;
  const reduced=root.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches===true;
  function renderBeats(){
    const el=$('vl-beats'),p=PATTERNS[patternId];el.classList.toggle('four',p.subdivisions===1);el.replaceChildren();
    p.strokes.forEach((stroke,i)=>{
      const n=doc.createElement('div'),beat=Math.floor(i/p.subdivisions)+1,sub=i%p.subdivisions;
      n.className='vl-beat'+(stroke==='-'?' rest':'');n.innerHTML='<span>'+(sub?'和 &':beat)+'</span><strong>'+(stroke==='D'?'↓':stroke==='U'?'↑':'○')+'</strong><small>'+(stroke==='D'?'下扫':stroke==='U'?'上扫':'空扫')+'</small>';
      n.setAttribute('aria-label','第'+beat+'拍'+(sub?'后半拍':'')+' '+(stroke==='D'?'下扫':stroke==='U'?'上扫':'空扫'));
      el.append(n);
    });
    $('vl-pattern-tip').textContent=p.tip;groupPress('[data-pattern]',patternId,'pattern');
    $('vl-bpm-value').textContent=bpm+' BPM';
    $('vl-strum-status').textContent='四拍 · '+p.title+' · '+bpm+' BPM';
    previousIndex=-1;
  }
  function displayFrame(time,animate=true){
    const f=rhythmFrame(patternId,bpm,time),p=PATTERNS[patternId];
    const recovering=p.subdivisions===1&&animate&&!reduced&&f.phase>=.48;
    const frameKey=f.index+(recovering?'.return':'');
    if(frameKey!==previousIndex){
      $('vl-beats').querySelectorAll('.vl-beat').forEach((tile,i)=>{tile.classList.toggle('active',i===f.index);if(i===f.index)tile.setAttribute('aria-current','step');else tile.removeAttribute('aria-current');});
      previousIndex=frameKey;
      const label=recovering?'↑ 回位（不扫弦）':f.stroke==='D'?'↓ 下扫':f.stroke==='U'?'↑ 上扫':(f.direction==='D'?'↓':'↑')+' 空扫（不碰弦）';
      const read=$('vl-rhythm-read');read.replaceChildren();const count=doc.createElement('span');count.textContent=String(f.beat)+(f.sub?' 和':'');read.append(count,doc.createTextNode(' '+label));
    }
    const pick=$('vl-pick'), yStart=f.direction==='D'?36:205,yEnd=f.direction==='D'?205:36;
    let phase=f.phase;
    if(p.subdivisions===1)phase=phase<.48?phase/.48:1-(phase-.48)/.52;
    const y=animate&&!reduced?yStart+(yEnd-yStart)*phase:(f.direction==='D'?156:82);
    pick.setAttribute('transform','translate('+(f.stroke==='-'||recovering?333:285)+' '+y+') rotate('+(f.direction==='D'&&!recovering?8:-8)+')');
    pick.setAttribute('opacity',f.stroke==='-'||recovering?.55:1);
  }
  function runFrame(t){
    if(!running)return;
    activeSeconds+=Math.min((t-lastTick)/1000,.1);lastTick=t;
    displayFrame(elapsed+t-started);
    raf=root.requestAnimationFrame(runFrame);
  }
  function stopStrum(){
    if(running){elapsed+=now()-started;running=false;}
    if(raf!==null){root.cancelAnimationFrame(raf);raf=null;}
    const el=$('vl-start-strum');if(el)el.textContent='▶ 继续示范';
  }
  $('vl-start-strum').addEventListener('click',()=>{
    touchLearning();
    if(running){stopStrum();return;}
    running=true;started=now();lastTick=started;
    $('vl-start-strum').textContent='⏸ 暂停';raf=root.requestAnimationFrame(runFrame);
  });
  $('vl-step-strum').addEventListener('click',()=>{touchLearning();stopStrum();const f=rhythmFrame(patternId,bpm,elapsed);elapsed=(Math.floor(elapsed/f.stepMs)+1)*f.stepMs+.01;displayFrame(elapsed,false);});
  $('vl-reset-strum').addEventListener('click',()=>{touchLearning();stopStrum();elapsed=0;displayFrame(0,false);$('vl-start-strum').textContent='▶ 开始示范';});
  $('vl-bpm').addEventListener('input',()=>{
    touchLearning();const restart=running;stopStrum();const old=rhythmFrame(patternId,bpm,elapsed),slot=Math.floor(elapsed/old.stepMs)+old.phase;
    // Preserve position in rhythmic subdivisions while changing tempo.
    bpm=Number($('vl-bpm').value);elapsed=slot*rhythmFrame(patternId,bpm,0).stepMs;renderBeats();displayFrame(elapsed,false);
    if(restart){running=true;started=now();lastTick=started;$('vl-start-strum').textContent='⏸ 暂停';raf=root.requestAnimationFrame(runFrame);}
  });
  doc.querySelectorAll('[data-pattern]').forEach(btn=>btn.addEventListener('click',()=>{touchLearning();stopStrum();elapsed=0;patternId=btn.dataset.pattern;renderBeats();displayFrame(0,false);$('vl-start-strum').textContent='▶ 开始示范';}));
  renderBeats();displayFrame(0,false);
  const COMPARISONS={
    fret:{goodTitle:'✓ 靠近品丝，但不压上去',badTitle:'✕ 离品丝太远／压上品丝',goodCopy:'手指放在两道品丝之间，靠近朝琴桥的一边。通常轻一点也能按出清晰的音。',badCopy:'按得太远可能需要更多压力、容易出现杂音；直接压住金属品丝也会影响发声。'},
    angle:{goodTitle:'✓ 使用指尖，留出空间',badTitle:'✕ 手指太平，误碰邻弦',goodCopy:'轻轻弯曲手指，让指尖接触需要按的那一根弦，相邻弦尽量保持自由。',badCopy:'指腹擦到相邻的空弦，可能把原本应该清晰发声的弦闷住。'},
    range:{goodTitle:'✓ 只扫需要发声的弦',badTitle:'✕ 把不弹的粗弦也扫进去',goodCopy:'以开放 C 大三和弦为例：6 弦不弹，从 5 弦 A 弦开始向下扫到 1 弦。',badCopy:'开放 C 的这套指法中，6 弦没有安排发声。先学会避开粗 E 弦，再探索其他转位。'}
  };
  function drawCompare(svg,type,good){
    svg.replaceChildren();const color=good?'#326554':'#a54227';
    if(type==='fret'){
      make('rect',{x:14,y:31,width:272,height:96,rx:10,fill:'#e7d9bf',stroke:'#cbb692'},svg);
      [43,146,254].forEach(x=>line(svg,x,31,x,127,{stroke:'#8c7355','stroke-width':5}));
      [51,79,107].forEach(y=>line(svg,14,y,286,y,{stroke:'#665441','stroke-width':2}));
      const x=good?234:162;
      make('ellipse',{cx:x,cy:79,rx:17,ry:20,fill:color,stroke:'#fff4e4','stroke-width':2},svg);
      t(svg,x,79,'指尖',{'font-size':10,fill:'#fff','font-weight':700});
      t(svg,150,14,'琴头 ←       第 2 品       → 琴桥',{'font-size':10});
      t(svg,150,144,good?'靠右侧的品丝（不要压上）':'品格中偏远，容易增加按压力',{'font-size':10,fill:color,'font-weight':700});
    }else if(type==='angle'){
      make('rect',{x:14,y:20,width:272,height:120,rx:10,fill:'#e7d9bf',stroke:'#cbb692'},svg);
      [82,214].forEach(x=>line(svg,x,20,x,140,{stroke:'#927553','stroke-width':4}));
      [42,77,112].forEach((y,i)=>{line(svg,18,y,282,y,{stroke:'#5b4d38','stroke-width':2});t(svg,38,y-8,['3弦','2弦','1弦'][i],{'font-size':10});});
      make('ellipse',{cx:178,cy:good?77:94,rx:good?18:27,ry:good?17:26,fill:color,stroke:'#fff4e5','stroke-width':2},svg);
      t(svg,178,good?77:94,'指尖',{'font-size':10,fill:'#fff','font-weight':700});
      if(!good){make('circle',{cx:178,cy:112,r:9,fill:'none',stroke:'#fff','stroke-width':2,'stroke-dasharray':'2 2'},svg);t(svg,242,124,'碰到邻弦',{'font-size':9,fill:color,'font-weight':700});}
    }else{
      make('rect',{x:14,y:13,width:272,height:132,rx:10,fill:'#e7d9bf',stroke:'#cbb692'},svg);
      for(let i=0;i<6;i++){const y=27+21*i;t(svg,36,y,(6-i)+'弦',{'font-size':10});line(svg,66,y,214,y,{stroke:i===0?'#8e795f':'#665441','stroke-width':2.9-i*.35});}
      t(svg,225,27,'×',{'font-size':15,fill:'#a54227','font-weight':800});
      const y1=good?48:27,y2=132;
      line(svg,257,y1,257,y2-9,{stroke:color,'stroke-width':3});
      make('path',{d:'M249 '+(y2-15)+' L257 '+y2+' L265 '+(y2-15),fill:'none',stroke:color,'stroke-width':3},svg);
      if(!good)make('circle',{cx:257,cy:27,r:8,fill:'none',stroke:color,'stroke-width':2},svg);
    }
  }
  function renderCompare(type){
    groupPress('[data-compare]',type,'compare');
    const c=COMPARISONS[type];$('vl-good-title').textContent=c.goodTitle;$('vl-bad-title').textContent=c.badTitle;
    $('vl-good-copy').textContent=c.goodCopy;$('vl-bad-copy').textContent=c.badCopy;
    drawCompare($('vl-good'),type,true);drawCompare($('vl-bad'),type,false);
    $('vl-good').setAttribute('aria-label',c.goodTitle+'。'+c.goodCopy);$('vl-bad').setAttribute('aria-label',c.badTitle+'。'+c.badCopy);
  }
  doc.querySelectorAll('[data-compare]').forEach(btn=>btn.addEventListener('click',()=>{touchLearning();renderCompare(btn.dataset.compare);}));
  renderCompare('fret');
  $('vl-done').addEventListener('click',()=>{
    if(finalized)return;touchLearning();stopStrum();stopSwitch();root.GuitarAudio?.stop?.();
    const seconds=Math.max(1,Math.round(activeSeconds));
    try{
      if(!root.GuitarProgress?.recordSession)throw Error('progress unavailable');
      root.GuitarProgress.recordSession({type:'visual-lessons',seconds,attempts:0,correct:0,chords:[]});
      const stored=root.GuitarProgress.summarize?.().persistent!==false;
      $('vl-finish-status').textContent=stored?'已记录本次示范练习。继续练习时可进入和弦训练。':'本次已标记，但浏览器不允许长期保存进度。';
    }catch{$('vl-finish-status').textContent='本次练习已标记；当前浏览器无法保存进度。';}
    finalized=true;$('vl-done').disabled=true;$('vl-done').textContent='✓ 已完成';
  });
  root.addEventListener('pagehide',()=>{stopStrum();stopSwitch();root.GuitarAudio?.stop?.();});
})(typeof globalThis!=='undefined'?globalThis:window);
