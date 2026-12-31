(function () {
  'use strict';
  const key='beginner-course-v1';
  const boxes=[...document.querySelectorAll('[data-day]')];
  const pending=new Map();
  let saved=[], unavailable=false;
  function normalize(value){
    return Array.isArray(value)?[...new Set(value.filter(day=>Number.isInteger(day)&&day>=1&&day<=14))].sort((a,b)=>a-b):[];
  }
  function read(){
    try{
      const raw=localStorage.getItem(key);
      let value;
      try{value=JSON.parse(raw||'[]');}catch{value=[];}
      saved=normalize(value);
      unavailable=false;
    }catch{unavailable=true;}
  }
  function current(){
    const days=new Set(saved);
    for(const [day,checked] of pending)checked?days.add(day):days.delete(day);
    return normalize([...days]);
  }
  function render(){
    const done=current();
    boxes.forEach(box=>{
      box.checked=done.includes(Number(box.dataset.day));
      const card=box.closest('.lesson');
      card.classList.toggle('completed',box.checked);
      card.classList.remove('current');
      card.removeAttribute('aria-current');
    });
    document.getElementById('day-count').textContent='已完成 '+done.length+' / 14 天';
    document.getElementById('day-progress').value=done.length;
    const next=boxes.find(box=>!box.checked);
    if(next){
      next.closest('.lesson').classList.add('current');
      next.closest('.lesson').setAttribute('aria-current','step');
    }
    const link=document.getElementById('resume-lesson');
    link.href=next?'#day-'+next.dataset.day:'roadmap.html';
    link.textContent=next?'继续第 '+next.dataset.day+' 天 →':'完成入门课，查看学习路线 →';
    document.getElementById('course-storage-status').textContent=unavailable||pending.size?
      '当前无法保存或读取进度。未保存的打卡仅保留在本页，关闭或刷新前请留意。':
      '学习进度保存在当前浏览器，无需注册。';
  }
  function refresh(){read();render();}
  boxes.forEach(box=>box.addEventListener('change',()=>{
    // Merge only the changed checkbox into the latest persisted days.
    // Never replace the whole stored list with potentially stale DOM state.
    const checked=box.checked;
    read();
    pending.set(Number(box.dataset.day),checked);
    if(!unavailable){
      try{
        const days=current();
        localStorage.setItem(key,JSON.stringify(days));
        saved=days;
        pending.clear();
      }catch{unavailable=true;}
    }
    render();
  }));
  window.addEventListener('pageshow',refresh);
  window.addEventListener('storage',event=>{if(event.key===key||event.key===null)refresh();});
  refresh();
})();
