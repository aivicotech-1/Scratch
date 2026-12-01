/* Sounds belong to their sprite; existing shared projects retain their sounds. */
(() => {
'use strict';
const clone=value=>JSON.parse(JSON.stringify(value));
SP.forEach(s=>s.sounds=clone(SND));
window.OrbitSpriteSounds={
 capture(){if(SP[spi])SP[spi].sounds=SND;return Object.fromEntries(SP.map(s=>[s.n,s.sounds||[]]));},
 restore(scene){SP.forEach(s=>s.sounds=clone(scene.soundsBySprite?.[s.n]||scene.sounds));SND=SP[scene.activeSprite].sounds;}
};
const original=window.loadSprite;
window.loadSprite=function(index){
 if(SP[spi])SP[spi].sounds=SND;
 original(index);SND=SP[index].sounds||(SP[index].sounds=[]);sDel=[];sRe=[];
 if(document.getElementById('tS').getAttribute('aria-selected')==='true')showSounds();
};
})();
