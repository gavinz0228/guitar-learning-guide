(function () {
  'use strict';
  document.querySelectorAll('[data-detail-freqs]').forEach(button=>{
    button.addEventListener('click', async()=>{
      const status=button.parentNode.querySelector('.detail-audio-status');
      try{
        const frequencies=JSON.parse(button.dataset.detailFreqs);
        if(!Array.isArray(frequencies)||!frequencies.every(n=>Number.isFinite(n)&&n>0))throw new Error('Invalid frequencies');
        await GuitarAudio.playFrequencies(frequencies,Number(button.dataset.stagger),Number(button.dataset.duration));
        status.textContent='正在播放合成参考音。';
        clearTimeout(button.detailTimer);
        button.detailTimer=setTimeout(()=>{status.textContent='可再次试听。';},(frequencies.length*Number(button.dataset.stagger)+Number(button.dataset.duration))*1000);
      }catch(_){status.textContent='无法播放音频，请检查设备音量或浏览器音频权限。';}
    });
  });
})();
