/* Real CC0 library recordings, project audio playback and uploads. */
(() => {
  'use strict';
  const $=id=>document.getElementById(id),cache=new Map(),playing=new Set();let epoch=0;
  const oldPlay=window.playS,oldStop=window.stopSnd;
  const legacy=[['Meow',[600,900,500],.5,'sawtooth'],['Pop',[800,200],.12,'sine'],['Chirp',[1200,1800],.2,'square'],['Drum',[150,50],.3,'triangle'],['Laser',[1500,200],.25,'sawtooth']];
  window.OrbitSoundMigration=sounds=>sounds.length===5&&sounds.every((s,i)=>!s.url&&s.n===legacy[i][0]&&JSON.stringify(s.f)===JSON.stringify(legacy[i][1])&&s.d===legacy[i][2]&&s.w===legacy[i][3])?[]:sounds;
  SND=OrbitSoundMigration(SND);
  const catalog=()=>import('../junior/library-catalog.js').then(m=>m.library.sounds);
  function notice(message){const el=$('sm');if(el)el.textContent=message;else window.StudioPython?.notify(message,'error');}
  async function context(){AC ||= new (window.AudioContext||window.webkitAudioContext)();await AC.resume();return AC;}
  async function buffer(sound){
    const ctx=await context();
    if(!cache.has(sound.url))cache.set(sound.url,(async()=>{const response=await fetch(sound.url);if(!response.ok)throw Error('Sound file could not be loaded.');const {decodeSound}=await import('../junior/audio.js');return decodeSound(ctx,await response.arrayBuffer());})().catch(e=>{cache.delete(sound.url);throw e;}));
    const pending=cache.get(sound.url);cache.delete(sound.url);cache.set(sound.url,pending);
    while(cache.size>32)cache.delete(cache.keys().next().value);
    return pending;
  }
  function dataURL(bytes){let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return 'data:audio/wav;base64,'+btoa(s);}
  async function librarySound(item){const response=await fetch('../library-assets/'+item.asset);if(!response.ok)throw Error('Sound sample unavailable: '+item.name);if(!/^[a-f0-9]{32}\.wav$/.test(item.asset))throw Error('Invalid library sound');return {n:item.name,url:'/library-assets/'+item.asset};}
  window.playS=async (name,sounds=SND,strict=false)=>{
    const token=epoch;
    try {
      // Create/resume the context during the initiating click before loading audio.
      const ctx=await context();let sound=sounds.find(s=>s.n===name);
      if(!sound){const entry=(await catalog()).find(s=>s.name===name);if(entry)sound=await librarySound(entry);}
      if(!sound)throw Error('Sound not found: '+name);
      if(!sound.url)return oldPlay(name); // Preserve deliberately authored synthesized sounds.
      const audio=await buffer(sound);if(token!==epoch)return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();source.buffer=audio;source.playbackRate.value=pitch;gain.gain.value=vol;source.connect(gain);gain.connect(ctx.destination);
      notice('Playing '+name+' · '+audio.duration.toFixed(2)+' seconds');
      return await new Promise(resolve=>{const entry={source,gain,resolve};playing.add(entry);source.onended=()=>{playing.delete(entry);source.disconnect();gain.disconnect();resolve();};source.start();});
    }catch(e){notice('Could not play '+name+': '+e.message);if(strict)throw e;}
  };
  window.stopSnd=()=>{epoch++;oldStop();for(const p of playing){try{p.source.stop();}catch(_){}p.resolve();}playing.clear();notice('Playback stopped.');};
  function button(parent,label,action){const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=action;parent.append(b);return b;}
  window.showSounds=()=>{
    const area=$('cs');area.replaceChildren();const panel=document.createElement('section');panel.className='orbit-sounds';area.append(panel);
    const heading=document.createElement('h2');heading.textContent='Sounds';panel.append(heading);
    const tools=document.createElement('div');tools.className='orbit-sound-toolbar';panel.append(tools);
    button(tools,'Choose a Sound',chooseSound).id='orbit-choose-sound';
    button(tools,'Upload Sound',()=>upload.click()).id='orbit-upload-sound';
    const record=button(tools,mr?'Stop recording':'Record',()=>rec());record.id='srec';
    button(tools,'Stop all',()=>stopSnd());
    const list=document.createElement('div');list.className='orbit-sound-list';panel.append(list);
    SND.forEach((sound,i)=>{
      const row=document.createElement('div');row.className='orbit-sound-row';const name=document.createElement('strong');name.textContent=sound.n;row.append(name);
      button(row,'Play',()=>{stopSnd();playS(sound.n);}).setAttribute('aria-label','Play '+sound.n);
      button(row,'Delete',()=>{stopSnd();sDel.push([i,SND.splice(i,1)[0]]);sRe=[];showSounds();queueAutosave();}).setAttribute('aria-label','Delete '+sound.n);list.append(row);
    });
    if(!SND.length){const empty=document.createElement('p');empty.textContent='Choose a Sound, upload a file or record your own sound to get started.';list.append(empty);}
    const settings=document.createElement('div');settings.className='orbit-sound-settings';panel.append(settings);
    for(const [label,id,value,min,max]of [['Volume','svol',vol*100,0,100],['Pitch','spit',pitch*100,50,200]]){
      const wrap=document.createElement('label');wrap.textContent=label+' ';const input=document.createElement('input');input.id=id;input.type='range';input.min=min;input.max=max;input.value=Math.round(value);wrap.append(input);const output=document.createElement('output');output.textContent=input.value+'%';wrap.append(output);
      input.addEventListener('input',()=>{output.textContent=input.value+'%';if(id==='svol'){vol=Number(input.value)/100;for(const p of playing)p.gain.gain.value=vol;}else{pitch=Number(input.value)/100;for(const p of playing)p.source.playbackRate.value=pitch;}});settings.append(wrap);
    }
    const status=document.createElement('p');status.id='sm';status.setAttribute('role','status');status.textContent='Choose real birds, animals, water and everyday recordings from the sound library.';panel.append(status);
  };
  const upload=document.createElement('input');upload.type='file';upload.accept='audio/*,.wav,.mp3,.ogg,.webm';upload.hidden=true;document.body.append(upload);
  upload.onchange=async()=>{const file=upload.files[0];try{if(!file)return;if(file.size>8000000)throw Error('Use a sound file smaller than 8 MB.');const url=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=reject;r.readAsDataURL(file);});const sound={n:file.name.replace(/\.[^.]+$/,''),url};await buffer(sound);addSound(sound);}catch(e){notice(e.message);}finally{upload.value='';}};
  function addSound(sound){if(SND.length>=200)throw Error('The project sound limit is 200.');const base=sound.n;let i=2;while(SND.some(s=>s.n===sound.n))sound.n=base+' '+i++;SND.push(sound);showSounds();queueAutosave();}
  async function chooseSound(){
    const existing=document.querySelector('.orbit-sound-library');
    if(existing){existing.querySelector('input').focus();return;}
    const owner=SND,el=document.createElement('dialog');
    el.className='studio-dialog orbit-sound-library';el.setAttribute('aria-labelledby','sound-library-title');
    el.innerHTML='<header class="orbit-sound-library-head"><button data-back>← Back</button><h2 id="sound-library-title">Choose a Sound</h2><button data-close aria-label="Close sound library">×</button></header><div class="orbit-sound-filters"><label>Search<input type="search" placeholder="Search sounds" aria-label="Search sounds"></label><label>Category<select aria-label="Sound category"><option value="">All</option><option value="animals">Animals</option><option value="effects">Effects</option><option value="loops">Loops</option><option value="notes">Notes</option><option value="percussion">Percussion</option><option value="voice">Voice</option><option value="electronic">Electronic</option><option value="ambience">Ambience</option><option value="8-bit">8-bit</option></select></label><button data-stop>Stop preview</button></div><p role="status">Loading sounds…</p><div class="orbit-sound-library-grid"></div><button data-retry hidden>Try again</button>';
    const search=el.querySelector('input'),category=el.querySelector('select'),result=el.querySelector('.orbit-sound-library-grid'),
      status=el.querySelector('[role=status]'),retry=el.querySelector('[data-retry]');
    let sounds=[],generation=0,previewButton=null,adding=false;
    function stopPreview(){
      generation++;stopSnd();
      if(previewButton){previewButton.textContent='Preview';previewButton.setAttribute('aria-pressed','false');previewButton=null;}
    }
    el.querySelector('[data-close]').onclick=el.querySelector('[data-back]').onclick=()=>el.close();
    el.querySelector('[data-stop]').onclick=()=>{stopPreview();status.textContent='Preview stopped.';};
    el.addEventListener('close',()=>{stopPreview();el.remove();},{once:true});
    el.addEventListener('click',event=>{
      if(event.target!==el)return;
      const r=el.getBoundingClientRect();
      if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)el.close();
    });
    const normalizedTags=item=>item.tags.map(t=>t.toLowerCase().replace(/^8bit$/,'8-bit'));
    function draw(){
      stopPreview();result.replaceChildren();
      const q=search.value.trim().toLowerCase();
      const matches=sounds.filter(s=>(!category.value||normalizedTags(s).includes(category.value))&&
        (!q||[s.name,...s.tags].join(' ').toLowerCase().includes(q)));
      status.textContent=!sounds.length?'Bundled sounds are unavailable for now. Close this library to upload or record your own sound.':matches.length?matches.length+' sounds':'No sounds found. Try another search or category.';
      for(const item of matches){
        const card=document.createElement('div');card.dataset.soundName=item.name;
        card.innerHTML='<svg class="orbit-sound-icon" viewBox="0 0 48 48" aria-hidden="true"><path d="M20 32V12l20-5v20M20 18l20-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><ellipse cx="14" cy="34" rx="7" ry="5" fill="currentColor"/><ellipse cx="34" cy="29" rx="7" ry="5" fill="currentColor"/></svg>';
        const label=document.createElement('strong');label.textContent=item.name;card.append(label);
        const info=document.createElement('small');info.textContent=(item.duration||0).toFixed(1)+' s · '+(item.category||'Sound');card.append(info);
        const actions=document.createElement('div');actions.className='orbit-sound-card-actions';card.append(actions);
        const preview=button(actions,'Preview',async()=>{
          if(previewButton===preview){stopPreview();status.textContent='Preview stopped.';return;}
          stopPreview();const token=generation;previewButton=preview;
          preview.textContent='Stop';preview.setAttribute('aria-pressed','true');
          status.textContent='Previewing '+item.name+'…';
          try{
            await playS(item.name,[{n:item.name,url:'../library-assets/'+item.asset}],true);
            if(token===generation&&el.open)status.textContent='Finished '+item.name+'.';
          }catch(error){if(token===generation&&el.open)status.textContent='Could not play '+item.name+': '+error.message;}
          finally{if(token===generation){preview.textContent='Preview';preview.setAttribute('aria-pressed','false');previewButton=null;}}
        });
        preview.setAttribute('aria-label','Preview '+item.name);preview.setAttribute('aria-pressed','false');
        button(actions,'Add',async()=>{
          if(adding)return;
          adding=true;stopPreview();search.disabled=category.disabled=true;
          result.setAttribute('aria-busy','true');
          for(const b of result.querySelectorAll('button'))b.disabled=true;
          status.textContent='Adding '+item.name+'…';
          try{
            // Resume audio within the click, validate the recording before saving it.
            await context();const sound=await librarySound(item);await buffer(sound);
            if(!el.open)return;
            if(SND!==owner)throw Error('The selected sprite changed. Reopen the sound library.');
            addSound(sound);el.close();
          }catch(error){if(el.open){draw();status.textContent='Could not add sound: '+error.message;}}
          finally{adding=false;search.disabled=category.disabled=false;result.removeAttribute('aria-busy');}
        }).setAttribute('aria-label','Add '+item.name);
        result.append(card);
      }
    }
    async function load(){
      retry.hidden=true;status.textContent='Loading sounds…';
      try{sounds=await catalog();
        const previous=category.value,available=[...new Set(sounds.flatMap(normalizedTags))].sort();category.replaceChildren(new Option('All',''));
        for(const tag of available)category.add(new Option(tag==='8-bit'?'8-bit':tag[0].toUpperCase()+tag.slice(1),tag));
        category.value=available.includes(previous)?previous:'';if(el.open)draw();}
      catch(error){if(el.open){status.textContent='Could not load sound library: '+error.message;retry.hidden=false;}}
    }
    search.oninput=category.onchange=draw;retry.onclick=load;
    document.body.append(el);el.showModal();search.focus();load();
  }
  window.OrbitSounds={choose:chooseSound,buffer,get playing(){return playing.size;}};
})();
