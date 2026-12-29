(function () {
  'use strict';

  var primary = [
    { id: 'beginner', label: '入门课', href: 'beginner.html' },
    { id: 'trainer', label: '和弦挑战', href: 'trainer.html' },
    { id: 'chords', label: '和弦', href: 'chords.html' },
    { id: 'tuner', label: '调音器', href: 'tuner.html' },
    { id: 'practice-center', label: '我的练习', href: 'practice-center.html' }
  ];

  var more = [
    { id: 'visual-lessons', label: '动画课堂', href: 'visual-lessons.html' },
    { id: 'practice-tools', label: '节拍与音名', href: 'practice-tools.html' },
    { id: 'songs', label: '练习歌曲', href: 'songs.html' },
    { id: 'roadmap', label: '学习路线', href: 'roadmap.html' },
    { id: 'scales', label: '音阶', href: 'scales.html' },
    { id: 'theory', label: '乐理', href: 'theory.html' },
    { id: 'solo', label: 'Solo', href: 'solo.html' },
    { id: 'chord-mastery', label: '进阶和弦', href: 'chord-mastery.html' }
  ];

  function link(item, current) {
    var a = document.createElement('a');
    a.href = "/" + item.href.replace(/^\//,"");
    a.textContent = item.label;
    a.className = 'nav-link' + (current === item.id ? ' active' : '');
    if (current === item.id) a.setAttribute('aria-current', 'page');
    return a;
  }

  function chordCafeLink(className) {
    var a = document.createElement('a');
    a.href = 'https://chord.cafe/';
    a.className = className;
    a.textContent = '和弦间 ↗';
    a.setAttribute('aria-label', '和弦间：查找吉他曲谱（外部网站）');
    return a;
  }

  function createNav() {
    var file = window.location.pathname.split('/').pop() || 'index.html';
    var current = file.replace('.html', '');
    var section = window.location.pathname.split('/').filter(Boolean)[0];
    if (section === 'chord') current='chords';
    if (section === 'scale') current='scales';
    if (section === 'lesson') current='beginner';
    var nav = document.createElement('nav');
    nav.className = 'main-nav';
    nav.setAttribute('aria-label', '主导航');

    var container = document.createElement('div');
    container.className = 'nav-container';

    var brand = document.createElement('a');
    brand.href = '/';
    brand.className = 'nav-brand';
    brand.innerHTML = '<span class="brand-mark">拾</span><span>拾音吉他课<small>BEGINNER GUITAR</small></span>';

    var links = document.createElement('div');
    links.className = 'nav-links';
    links.id = 'siteNavLinks';
    primary.forEach(function (item) { links.appendChild(link(item, current)); });

    var dropdown = document.createElement('details');
    dropdown.className = 'nav-more';
    var summary = document.createElement('summary');
    summary.className = 'nav-link';
    summary.textContent = '更多';
    dropdown.appendChild(summary);
    var menu = document.createElement('div');
    menu.className = 'nav-menu';
    more.forEach(function (item) { menu.appendChild(link(item, current)); });
    dropdown.appendChild(menu);
    links.appendChild(dropdown);
    links.appendChild(chordCafeLink('nav-link nav-cafe-desktop'));

    var start = document.createElement('a');
    start.href = '/beginner';
    start.className = 'nav-cta';
    start.textContent = '开始学习 →';

    var mobileToggle = document.createElement('button');
    mobileToggle.className = 'nav-mobile-toggle';
    mobileToggle.type = 'button';
    mobileToggle.setAttribute('aria-controls','siteNavLinks');
    mobileToggle.setAttribute('aria-expanded','false');
    mobileToggle.innerHTML = '<span aria-hidden="true">☰</span> 菜单';
    function setMobile(open) {
      links.classList.toggle('mobile-open',open);
      mobileToggle.setAttribute('aria-expanded',String(open));
      mobileToggle.innerHTML = open ? '<span aria-hidden="true">×</span> 关闭' : '<span aria-hidden="true">☰</span> 菜单';
      if (!open) dropdown.open = false;
    }
    mobileToggle.addEventListener('click',function(){setMobile(mobileToggle.getAttribute('aria-expanded')!=='true');});
    document.addEventListener('keydown',function(e){if(e.key==='Escape'){if(links.classList.contains('mobile-open')){setMobile(false);mobileToggle.focus();}else dropdown.open=false;}});
    document.addEventListener('click',function(e){if(!nav.contains(e.target)){if(links.classList.contains('mobile-open'))setMobile(false);dropdown.open=false;}});
    container.appendChild(brand);
    container.appendChild(chordCafeLink('nav-cafe-mobile'));
    container.appendChild(mobileToggle);
    container.appendChild(links);
    container.appendChild(start);
    nav.appendChild(container);
    document.body.insertBefore(nav, document.body.firstChild);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', createNav);
  } else {
    createNav();
  }
})();
