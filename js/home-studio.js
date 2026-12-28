(function(){
  'use strict';
  function renderCourse(){
    const days=GuitarProgress.getCourseDays();
    const next=Array.from({length:14},(_,i)=>i+1).find(day=>!days.includes(day));
    const count=document.getElementById('homeProgressCount');
    count.firstChild.textContent=String(days.length);
    document.getElementById('homeProgress').value=days.length;
    document.getElementById('homeDay').textContent=next?'第 '+next+' / 14 天':'14 天已完成';
    const resume=document.getElementById('homeResume');
    resume.href=next?'beginner.html#day-'+next:'roadmap.html';
    resume.firstChild.textContent=next?(days.length?'继续第 '+next+' 天 ':'开始第 '+next+' 天 '):'查看后续学习路线 ';
  }
  renderCourse();
  window.addEventListener('pageshow',renderCourse);
  window.addEventListener('storage',event=>{if(event.key==='beginner-course-v1'||event.key===null)renderCourse();});
})();
