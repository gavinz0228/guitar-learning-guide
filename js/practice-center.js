(function(){
  'use strict';
  const $=id=>document.getElementById(id),g=GuitarProgress;
  const secondsText=s=>{if(s<60)return s+' 秒';const m=Math.floor(s/60);return m>59?Math.floor(m/60)+' 小时 '+m%60+' 分钟':m+' 分钟';};
  const clockText=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');
  const labels={'chord-trainer':'和弦挑战','visual-lessons':'动画课堂',manual:'自由练习','note-game':'音名练习',metronome:'节奏练习'};
  let songs=[],start=null,elapsed=0,interval=null,hasSongs=false,sessionId=null;
  function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e;}
  function set(el,text){$(el).textContent=text;}
  function render(){
    const s=g.summarize();
    set('todayStat',secondsText(s.todaySeconds));set('totalStat',secondsText(s.totalSeconds));set('streakStat',s.streak+' 天');set('masteredStat',s.mastered.length+' 个');
    const next=Array.from({length:14},(_,i)=>i+1).find(n=>!s.course.includes(n));
    $('courseProgress').value=s.course.length;set('courseText','完成 '+s.course.length+' / 14 天');
    set('continueTitle',next?'继续第 '+next+' 天':'14 天课程已完成！');
    $('continueLink').href=next?'/beginner#day-'+next:'/roadmap';$('continueLink').textContent=next?'继续学习 →':'试试进阶路线 →';
    const max=Math.max(60,...s.week.map(w=>w.seconds));set('weekTotal',secondsText(s.week.reduce((sum,w)=>sum+w.seconds,0)));
    $('weekChart').replaceChildren(...s.week.map(w=>{const c=node('div','bar-cell');c.append(node('span','',w.seconds?Math.round(w.seconds/60*10)/10+'分':'—'));const tr=node('div','bar-track'),fill=node('div','bar-fill');fill.style.height=(w.seconds/max*100)+'%';tr.append(fill);c.append(tr,node('span','',w.day.slice(5).replace('-','/')));c.setAttribute('aria-label',w.day+' '+secondsText(w.seconds));return c;}));
    $('recentList').replaceChildren(...(s.recent.length?s.recent.map(r=>{const item=node('div','recent-item');const name=node('div');name.append(node('strong','',labels[r.type]||'练习'),node('small','', ' · '+g.dayKey(r.date).slice(5)+(r.type==='chord-trainer'?(r.mode==='microphone'?' · 麦克风估计':' · 手动自评'):'')));item.append(name,node('span','',secondsText(r.seconds)+(r.attempts?' · '+r.correct+'/'+r.attempts:'')));return item;}):[node('p','', '还没有练习记录。开始一次计时或和弦训练，就会显示在这里。')]));
    const extra=songs.flatMap(song=>Array.isArray(song.chords)?song.chords.filter(g.validName):[]);
    const orderedNames=[...new Set([...g.known,...s.mastered,...Object.keys(s.chordStats),...extra])];
    const grid=$('masteryGrid'),focused=document.activeElement?.dataset?.chord;
    grid.replaceChildren(...orderedNames.map(name=>{const stat=s.chordStats[name]||{},learned=s.mastered.includes(name),card=node('div','mastery-card'+(learned?' is-learned':''));
      const label=node('label');const box=node('input');box.type='checkbox';box.dataset.chord=name;box.checked=learned;box.setAttribute('aria-label','我已掌握 '+name+' 和弦');
      box.addEventListener('change',()=>{g.setMastered(name,box.checked);});
      label.append(box,node('span','',name));card.append(label);
      card.append(node('small','',stat.estimatedAttempts?'麦克风估计 '+stat.estimatedCorrect+'/'+stat.estimatedAttempts+' 次':'还没有麦克风练习'));
      if(stat.manualAttempts)card.append(node('small','', '手动自评 '+stat.manualCorrect+'/'+stat.manualAttempts+' 次'));
      if(g.chordUrl(name)){const link=node('a','', '指法与构成 →');link.href=g.chordUrl(name);card.append(link);}else card.append(node('small','','进阶和弦 · 暂无本地详情'));return card;}));
    if(focused)Array.from(grid.querySelectorAll('input')).find(b=>b.dataset.chord===focused)?.focus();
    const weaker=Object.entries(s.chordStats).filter(([,x])=>x.estimatedAttempts>=3).sort((a,b)=>a[1].estimatedCorrect/a[1].estimatedAttempts-b[1].estimatedCorrect/b[1].estimatedAttempts).find(([,x])=>x.estimatedCorrect/x.estimatedAttempts<.8);
    set('weakHint',weaker?'建议再练 '+weaker[0]+'：最近麦克风估计匹配率偏低（单凭声音不能判断全部指法问题）。':'完成几轮和弦检测后，这里会出现针对性的练习建议。');
    set('storageStatus',s.persistent?'练习记录保存在当前浏览器，不会传到服务器。':'浏览器存储不可用，本次记录只存在当前页面内存。');
    if(hasSongs)renderSongs(s.mastered);
  }
  function renderSongs(mastered){
    const matched=g.recommendations(songs,mastered).slice(0,6);
    $('recommendations').replaceChildren(...(matched.length?matched.map(r=>{
      const e=node('article','song-rec'),b=node('span',r.ready?'ready':'',r.ready?'✓ 已标记所有所需和弦':'再练 '+r.missing.length+' 个和弦');
      e.append(b,node('h3','',r.title),node('p','',r.artist+' · 难度 '+'★'.repeat(Math.max(1,Math.min(5,r.difficulty||1)))),node('p','', '已掌握 '+r.matched+' / '+r.chords.length+(r.missing.length?' · 待练 '+r.missing.join('、'):'')));
      const a=node('a','','到和弦间查谱 ↗');a.href=g.searchUrl(r.title);a.rel='noopener noreferrer';e.append(a);
      if(r.missing.length){const next=r.missing.find(name=>g.chordUrl(name));if(next){const t=node('a','','练 '+next+' 和弦 →');t.href=g.chordUrl(next);e.append(t);}else{e.append(node('small','','这些进阶和弦暂未收录指法。'));}}return e;
    }):[node('p','help-text','暂时无法匹配曲目。')]));
  }
  function activeSeconds(){return Math.floor((elapsed+(start===null?0:Math.max(0,performance.now()-start)))/1000);}
  function timerRender(){
    set('practiceTimer',clockText(activeSeconds()));$('timerStart').textContent=start===null?(elapsed>0?'▶ 继续练习':'▶ 开始练习'):'⏸ 暂停';
    $('timerFinish').disabled=activeSeconds()<1;$('timerReset').disabled=elapsed===0&&start===null;
    $('practiceKind').disabled=start!==null||elapsed>0;
  }
  function pause(message){if(start!==null){elapsed+=Math.max(0,performance.now()-start);start=null;}if(interval)clearInterval(interval);interval=null;timerRender();if(message)set('timerStatus',message);}
  function save(auto=false){pause();const seconds=activeSeconds();if(seconds<1)return;
    g.recordSession({id:sessionId,type:$('practiceKind').value,seconds,mode:'manual'});elapsed=0;sessionId=null;timerRender();if(!auto)set('timerStatus','已保存这次练习：'+secondsText(seconds));}
  $('timerStart').addEventListener('click',()=>{if(start!==null){pause('练习已暂停。');return;}sessionId=sessionId||crypto.randomUUID?.()||Date.now()+'-timer';start=performance.now();interval=setInterval(timerRender,200);timerRender();set('timerStatus','正在记录练习时间。');});
  $('timerFinish').addEventListener('click',()=>save());
  $('timerReset').addEventListener('click',()=>{pause();elapsed=0;sessionId=null;timerRender();set('timerStatus','本次未保存的计时已清零。');});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&start!==null)pause('已自动暂停，回来后可以继续。');else if(!document.hidden)render();});
  window.addEventListener('pagehide',()=>{if(start!==null||elapsed>0)save(true);});
  window.addEventListener('guitar-progress',render);window.addEventListener('storage',render);
  fetch('/data/song-recommendations.json').then(r=>{if(!r.ok)throw Error('load');return r.json();}).then(data=>{songs=Array.isArray(data)?data:[];hasSongs=true;render();}).catch(()=>{$('recommendations').replaceChildren(node('p','help-text','曲目加载失败，可以直接访问和弦间。'));});
  timerRender();render();
})();
