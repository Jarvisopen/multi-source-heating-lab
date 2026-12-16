'use strict';
const heatLocal=Object.freeze({
  url(file){return new URL('assets/'+encodeURIComponent(file),document.baseURI).href},
  async light(file) {
    const response=await fetch(this.url(file));
    if(!response.ok)throw new Error('无法加载光照文件');
    return new Uint8Array(await response.arrayBuffer());
  }
});
const posterURL=heatLocal.url('intro-poster.webp');
document.documentElement.style.setProperty('--offline-start','url("'+posterURL+'")');
document.querySelector('#intro-film').poster=posterURL;
document.querySelector('#opening-label').textContent='正在准备三维实训…';

