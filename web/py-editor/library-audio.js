/* Compact only exact, known library recordings; exported projects embed bytes. */
(() => {
 'use strict';
 const approved=new Set(["a8ed790d19a90db32213824db47f2637.wav","22aa3268004035a7c00ec69e1b11e003.wav","9bf82f679c69ad0de081be2447bfae35.wav","6d3c17fb81b8ab24e89cdf794ff944b2.wav","5619e3659f9c61996fe859d933c50c68.wav","ce2d813fb7939b39f508934152e898d2.wav","badd641e4f8f95fd5f5b10b367b62300.wav","1dcbf17cea3c18cfcb37f2eec4fbcfea.wav","2bd057c5148a5c888c457d6f74d948b9.wav","1a8fcd3fab279de34ab465cdf25a69ff.wav","0ebd312cdc679d8922e34c461ede3e2d.wav","7adf07d68af74674dfe31c6cb1663221.wav","acb11a845ffd450b82f6a95a19689388.wav","060c600a3ba71c5628fd82c1ae702652.wav","e96140a2b37bf95afc9d261b6658bcdc.wav","524d2e587ea9a686f494c69f484adb9f.wav","cef729370f3d93894ce7a700e24d6c0f.wav","078dd26d24bb134becdf74751cfa7221.wav","2668dccfc646eb67d22e16f407517cc4.wav","1f5e388e939b82895d5ea35d371ebbc0.wav","85d243b613a6e2df4757ca4118dcf2f2.wav","cc038f7a8c874bac393c6d44fa6e3b01.wav","47f6c905de8f50f9482794100ce5aebe.wav","e20a2d4c8078b74168bfe3403737d483.wav","0cbf63ed9abb72bc326cabba2751c543.wav","03d36a51b8298dfa3af2d450fe85bebc.wav","d04435c14dabe5be2a46f07cd0894085.wav","4943ca1de92e28f22f0e3023e1ec867d.wav"]),cache=new Map();
 const reference=url=>typeof url==='string'&&url.startsWith('/library-assets/')&&approved.has(url.slice('/library-assets/'.length));
 function groups(scene){return !scene?[]:[scene.sounds,scene.stageSounds,...Object.values(scene.soundsBySprite||{})].filter(Array.isArray);}
 function compactScene(scene){
  for(const list of groups(scene))for(const sound of list){
   if(typeof sound.url!=='string'||!sound.url.startsWith('data:audio/wav;base64,')||typeof md5!=='function')continue;
   if(!cache.has(sound.url)){const bytes=Uint8Array.from(atob(sound.url.split(',')[1]),c=>c.charCodeAt(0)),file=md5(bytes)+'.wav';cache.set(sound.url,approved.has(file)?'/library-assets/'+file:null);if(cache.size>32)cache.delete(cache.keys().next().value);}
   const url=cache.get(sound.url);if(url)sound.url=url;
  }return scene;
 }
 function compactProject(project){const copy=JSON.parse(JSON.stringify(project));if(copy.scene)compactScene(copy.scene);return copy;}
 async function embedProject(project){
  const copy=JSON.parse(JSON.stringify(project)),downloads=new Map();
  // The active sprite's mirror has identical audio. Export it once to keep projects portable within import limits.
  const scene=copy.scene,active=scene?.sprites?.[scene.activeSprite]?.n;
  if(active&&scene.soundsBySprite&&JSON.stringify(scene.soundsBySprite[active])===JSON.stringify(scene.sounds))delete scene.soundsBySprite[active];
  for(const list of groups(copy.scene))for(const sound of list)if(reference(sound.url)){
   const url=sound.url;
   if(!downloads.has(url))downloads.set(url,(async()=>{const response=await fetch(url);if(!response.ok)throw Error('Could not include sound in export: '+sound.n);const bytes=new Uint8Array(await response.arrayBuffer());let text='';for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384));return 'data:audio/wav;base64,'+btoa(text);})());
   sound.url=await downloads.get(url);
  }return copy;
 }
 window.OrbitLibraryAudio={reference,compactScene,compactProject,embedProject,exportJSON:async project=>JSON.stringify(await embedProject(project),null,2)};
})();
