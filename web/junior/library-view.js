// Shared search and category view for the libraries already shipped with Blocks Orbit.
export function libraryView(items,onChoose,{image,label='Search library',preview}={}){
 const tagKey=tag=>String(tag).trim().toLowerCase().replace(/^8[\s-]?bit$/,'8-bit');
 const root=document.createElement('section');root.className='library-view';
 const search=document.createElement('input');search.type='search';search.placeholder=label;search.setAttribute('aria-label',label);
 const tags=document.createElement('select');tags.setAttribute('aria-label','Library category');
 const categories=new Map([['all','All']]);
 for(const tag of items.flatMap(i=>i.tags||[])){const key=tagKey(tag);if(key&&!categories.has(key))categories.set(key,key==='8-bit'?'8-bit':tag);}
 for(const [value,label] of categories){const option=document.createElement('option');option.value=value;option.textContent=label;tags.append(option);}
 const list=document.createElement('div');list.className='library-grid';
 const status=document.createElement('p');status.setAttribute('aria-live','polite');
 const render=()=>{
  const query=search.value.trim().toLowerCase(),filtered=items.filter(i=>(tags.value==='all'||i.tags?.some(tag=>tagKey(tag)===tags.value))&&[i.name,...(i.tags||[])].join(' ').toLowerCase().includes(query));
  status.textContent=filtered.length+' results';list.replaceChildren();
  for(const item of filtered){
   const card=document.createElement('div');card.className='library-card';
   const choose=document.createElement('button');choose.type='button';choose.setAttribute('aria-label',item.name);choose.onclick=()=>onChoose(item);
   const url=image?.(item);if(url){const img=new Image();img.src=url;img.loading='lazy';img.alt='';choose.append(img);}
   const name=document.createElement('span');name.textContent=item.name;choose.append(name);card.append(choose);
   if(preview){const play=document.createElement('button');play.type='button';play.textContent='▶';play.setAttribute('aria-label','Preview '+item.name);play.onclick=()=>preview(item);card.append(play);}
   list.append(card);
  }
 };
 search.oninput=tags.onchange=render;root.append(search,tags,status,list);render();return root;
}
