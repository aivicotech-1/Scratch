/* Reuse the app's existing local art catalog. Selected art is embedded as PNG. */
(() => {
    const emojis = [
        ['Smile','😀','Faces'],['Laugh','😄','Faces'],['Love','😍','Faces'],['Cool','😎','Faces'],['Think','🤔','Faces'],['Sad','😢','Faces'],['Surprised','😮','Faces'],['Party','🥳','Faces'],
        ['Cat','🐱','Animals'],['Dog','🐶','Animals'],['Bear','🐻','Animals'],['Fox','🦊','Animals'],['Rabbit','🐰','Animals'],['Lion','🦁','Animals'],['Panda','🐼','Animals'],['Butterfly','🦋','Animals'],
        ['Sun','☀️','Nature'],['Moon','🌙','Nature'],['Rainbow','🌈','Nature'],['Flower','🌸','Nature'],['Tree','🌳','Nature'],['Earth','🌍','Nature'],
        ['Apple','🍎','Food'],['Pizza','🍕','Food'],['Cake','🎂','Food'],['Ice cream','🍦','Food'],
        ['Rocket','🚀','Objects'],['Robot','🤖','Objects'],['Car','🚗','Objects'],['Football','⚽','Objects'],['Basketball','🏀','Objects'],['Guitar','🎸','Objects'],['Book','📚','Objects'],['Trophy','🏆','Objects'],
        ['Heart','❤️','Symbols'],['Star','⭐','Symbols'],['Check','✅','Symbols'],['Music','🎵','Symbols'],['Thumbs up','👍','Symbols'],['Wave','👋','Symbols']
    ].map(([name,emoji,category])=>({name,emoji,tags:[category]}));
    let active=null;
    async function entries(kind) {
        if(kind==='emoji')return emojis;
        const {library}=await import('../junior/library-catalog.js');
        if(kind==='backdrop')return library.backdrops.map(item=>({...item,url:new URL('../library-assets/'+item.asset,location.href).href}));
        return [{name:'Orbit',tags:['fantasy','robots'],url:new URL('../junior/art/tobi/standing.svg',location.href).href},
            ...library.sprites.filter(item=>item.name!=='Orbit').map(item=>({...item,url:new URL('../library-assets/'+item.costumes[0].asset,location.href).href}))];
    }
    async function png(item) {
        const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
        if(item.emoji){canvas.width=canvas.height=240;ctx.font='180px "Segoe UI Emoji", "Apple Color Emoji", sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(item.emoji,120,128);}
        else {const image=new Image();image.src=item.url;await image.decode();const ratio=Math.min(1,960/image.naturalWidth,720/image.naturalHeight);canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));ctx.drawImage(image,0,0,canvas.width,canvas.height);}
        return canvas.toDataURL('image/png');
    }
    async function open(kind,onChoose) {
        active?.close();
        const dialog=document.createElement('dialog');active=dialog;dialog.className='studio-dialog paint-library';
        const title={sprite:'Choose a Sprite',backdrop:'Choose a Backdrop',emoji:'Add an Emoji'}[kind];
        dialog.innerHTML='<header><h2></h2><button type="button" aria-label="Close library">×</button></header><div class="paint-library-filters"><input type="search" aria-label="Search library" placeholder="Search library"><select aria-label="Library category"><option>All</option></select></div><p role="status">Loading library…</p><div class="paint-library-grid"></div>';
        dialog.querySelector('h2').textContent=title;dialog.setAttribute('aria-label',title);
        const close=()=>dialog.close();dialog.querySelector('header button').onclick=close;
        dialog.onclose=()=>{dialog.remove();if(active===dialog)active=null;};document.body.append(dialog);dialog.showModal();
        const search=dialog.querySelector('input'),category=dialog.querySelector('select'),status=dialog.querySelector('[role=status]'),grid=dialog.querySelector('.paint-library-grid');
        try {
            const items=await entries(kind);if(!dialog.open)return;
            for(const tag of [...new Set(items.flatMap(item=>item.tags||[]))].sort()){const option=document.createElement('option');option.textContent=tag;category.append(option);}
            let busy=false;
            const render=()=>{
                const q=search.value.trim().toLowerCase(),shown=items.filter(item=>(category.value==='All'||item.tags?.includes(category.value))&&[item.name,...item.tags||[]].join(' ').toLowerCase().includes(q));
                status.textContent=shown.length?shown.length+' results':'No matching artwork.';grid.replaceChildren();
                for(const item of shown){const button=document.createElement('button');button.type='button';button.className='paint-library-item';button.setAttribute('aria-label',item.name);
                    if(item.emoji){const icon=document.createElement('span');icon.className='paint-library-emoji';icon.textContent=item.emoji;button.append(icon);}
                    else {const image=new Image();image.src=item.url;image.alt='';image.loading='lazy';button.append(image);}
                    const label=document.createElement('span');label.textContent=item.name;button.append(label);
                    button.onclick=async()=>{if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');status.textContent='Adding '+item.name+'…';try{const data=await png(item);let svg;if(item.url&&/\.svg(?:$|\?)/i.test(item.url)){const response=await fetch(item.url);if(response.ok)svg=await response.text();}if(!dialog.open)return;await onChoose(data,kind,svg);close();}catch(error){if(dialog.open)status.textContent='Could not add artwork: '+error.message;}finally{busy=false;dialog.removeAttribute('aria-busy');}};grid.append(button);
                }
            };search.oninput=render;category.onchange=render;render();search.focus();
        }catch(error){status.textContent='Could not load library: '+error.message;}
    }
    window.OrbitPaintLibrary={open};
})();
