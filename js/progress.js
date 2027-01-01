(function (root) {
  'use strict';
  const KEY = 'picktone-practice-v1', COURSE_KEY = 'beginner-course-v1';
  const known=['C','D','E','F','G','A','B','Am','Dm','Em','Bm','Fm','Gm','C7','D7','E7','G7','A7','B7','Fmaj7','Cmaj7','Am7','Dm7','Em7','F#','F#m','Bm7','Dmaj7','Gsus4','C9'];
  let memory = {sessions:[], mastered:[]};
  let persistent = true, memoryFallback = false;
  const validName = n => typeof n==='string' && /^[A-G](?:#|b)?(?:m(?:aj)?\d*|maj\d*|sus\d+|add\d+|\d+)?$/.test(n) && n.length<=12;
  const number = (value,limit) => Math.min(limit,Math.max(0,Math.round(Number(value)||0)));
  function dayKey(date){const d=new Date(date);if(!Number.isFinite(d.getTime()))return '';return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');}
  function normalizeSession(input){
    if(!input||typeof input!=='object')return null;
    const seconds=number(input.seconds,86400),attempts=number(input.attempts,10000),correct=Math.min(attempts,number(input.correct,10000));
    const chords=Array.isArray(input.chords)?input.chords.slice(0,48).filter(c=>c&&validName(c.name)).map(c=>{const a=number(c.attempts,10000);return{name:c.name,attempts:a,correct:Math.min(a,number(c.correct,10000))};}):[];
    if(!seconds&&!attempts&&!chords.some(c=>c.attempts))return null;
    const type=['chord-trainer','visual-lessons','manual','note-game','metronome'].includes(input.type)?input.type:'manual';
    const mode=input.mode==='microphone'?'microphone':input.mode==='manual'?'manual':'other';
    const raw=typeof input.date==='string'?new Date(input.date):new Date();
    const date=Number.isFinite(raw.getTime())?raw.toISOString():new Date().toISOString();
    const id=typeof input.id==='string'&&input.id.length<=100?input.id:(root.crypto?.randomUUID?.()||Date.now()+'-'+Math.random().toString(36).slice(2));
    return {id,date,type,mode,seconds,attempts,correct,chords};
  }
  function sanitize(value){
    const raw=value&&typeof value==='object'?value:{};
    const sessions=Array.isArray(raw.sessions)?raw.sessions.map(normalizeSession).filter(Boolean).slice(-1000):[];
    const mastered=Array.isArray(raw.mastered)?[...new Set(raw.mastered.filter(validName))].slice(0,96):[];
    return {sessions,mastered};
  }
  function read(){
    if(memoryFallback)return memory;
    try{
      const value=root.localStorage.getItem(KEY);
      if(value!==null)memory=sanitize(JSON.parse(value));
      persistent=true;
    }catch{persistent=false;}
    return memory;
  }
  function write(value){
    memory=sanitize(value);
    try{root.localStorage.setItem(KEY,JSON.stringify(memory));persistent=true;memoryFallback=false;}catch{persistent=false;memoryFallback=true;}
    try{root.dispatchEvent(new root.CustomEvent('guitar-progress',{detail:{persistent}}));}catch{}
    return persistent;
  }
  function recordSession(input){
    const session=normalizeSession(input);if(!session)return false;
    const data=read();
    if(data.sessions.some(s=>s.id===session.id))return true;
    write({...data,sessions:[...data.sessions,session]});return true;
  }
  function setMastered(name,value){
    if(!validName(name))return false;
    const data=read(),set=new Set(data.mastered);
    value?set.add(name):set.delete(name);
    write({...data,mastered:[...set]});return true;
  }
  function getCourseDays(){
    try{let value=JSON.parse(root.localStorage.getItem(COURSE_KEY)||'[]');return Array.isArray(value)?[...new Set(value.filter(n=>Number.isInteger(n)&&n>=1&&n<=14))].sort((a,b)=>a-b):[];}catch{return[];}
  }
  function summarize(data=read(), now=new Date()){
    const sessions=data.sessions, today=dayKey(now), days=new Set(sessions.map(s=>dayKey(s.date)).filter(Boolean));
    const totalSeconds=sessions.reduce((n,s)=>n+s.seconds,0);
    let streak=0,d=new Date(now); if(!days.has(dayKey(d)))d.setDate(d.getDate()-1);
    while(days.has(dayKey(d))){streak++;d.setDate(d.getDate()-1);}
    const chordStats={};
    sessions.forEach(s=>s.chords.forEach(c=>{
      const stats=chordStats[c.name]||{attempts:0,correct:0,estimatedAttempts:0,estimatedCorrect:0,manualAttempts:0,manualCorrect:0};
      stats.attempts+=c.attempts;stats.correct+=c.correct;
      if(s.mode==='microphone'){stats.estimatedAttempts+=c.attempts;stats.estimatedCorrect+=c.correct;}
      else{stats.manualAttempts+=c.attempts;stats.manualCorrect+=c.correct;}
      chordStats[c.name]=stats;
    }));
    const week=[];
    for(let i=6;i>=0;i--){const t=new Date(now);t.setDate(t.getDate()-i);const key=dayKey(t);
      week.push({day:key,seconds:sessions.filter(s=>dayKey(s.date)===key).reduce((n,s)=>n+s.seconds,0)});}
    const course=getCourseDays();
    return {totalSeconds,todaySeconds:sessions.filter(s=>dayKey(s.date)===today).reduce((n,s)=>n+s.seconds,0),streak,days:days.size,course,mastered:data.mastered,week,chordStats,recent:[...sessions].reverse().slice(0,6),persistent};
  }
  function recommendations(songs,mastered) {
    const learned=new Set(mastered.filter(validName));
    return songs.filter(song=>song&&Array.isArray(song.chords)&&song.chords.length&&song.chords.every(validName)).map(song=>{
      const chords=[...new Set(song.chords)],missing=chords.filter(c=>!learned.has(c));
      return {...song,chords,missing,ready:missing.length===0,matched:chords.length-missing.length};
    }).sort((a,b)=>Number(b.ready)-Number(a.ready)||a.missing.length-b.missing.length||a.difficulty-b.difficulty||b.matched-a.matched||a.title.localeCompare(b.title));
  }
  function chordUrl(name){return known.includes(name)?'/chord/'+name.toLowerCase().replace(/#/g,'-sharp')+'/':null;}
  function searchUrl(title){return 'https://chord.cafe/search?q='+encodeURIComponent(title);}
  root.GuitarProgress={read,recordSession,setMastered,getCourseDays,summarize,recommendations,searchUrl,chordUrl,dayKey,known,validName,normalizeSession};
})(typeof globalThis!=='undefined'?globalThis:window);
