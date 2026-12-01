// A block picker stays anchored while either palette is scrolled or resized.
export function panel(anchor,label,hue){
 document.querySelector('.jr-picker')?.remove();
 const box=document.createElement('div');
 box.className='jr-picker'; box.popover='auto';box.setAttribute('role','dialog');box.setAttribute('aria-label',label);
 box.style.setProperty('--tint',hue);document.body.append(box);
 const place=()=>{
   if(!anchor.isConnected){box.hidePopover();return;}
   const rect=anchor.getBoundingClientRect(),w=box.offsetWidth,h=box.offsetHeight;
   box.style.left=Math.max(5,Math.min(innerWidth-w-5,rect.left+(rect.width-w)/2))+'px';
   const below=rect.bottom+12+h<=innerHeight;
   box.dataset.side=below?'below':'above';
   box.style.top=Math.max(4,below?rect.bottom+12:rect.top-h-12)+'px';
 };
 const dismiss=()=>box.hidePopover();
 box.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();dismiss();}},{capture:true});
 box.addEventListener('toggle',()=>{
   if(box.matches(':popover-open'))return;
   window.removeEventListener('resize',place);window.removeEventListener('scroll',place,true);box.remove();
 });
 return {box,dismiss,open(){
   box.showPopover();place();window.addEventListener('resize',place);window.addEventListener('scroll',place,true);
   (box.querySelector('[aria-pressed=true],input,button')||box).focus({preventScroll:true});
 }};
}
const makeButton=(text,title,click)=>{
 const b=document.createElement('button');b.type='button';b.textContent=text;b.title=title;b.setAttribute('aria-label',title);b.onclick=click;return b;
};
export function optionsPicker(anchor,label,hue,items,current,set,style='tiles'){
 const {box,open,dismiss}=panel(anchor,label,hue);box.classList.add(style);
 let optionHost=box;
 if(style==='costume'){
   const preview=document.createElement('div');preview.className='costume-preview';
   const show=item=>{preview.replaceChildren();const value=document.createElement('b');value.textContent=item.symbol??item.title??item.value;
     if(item.image){const img=new Image();img.src=item.image;img.alt='';value.replaceChildren(img);}
     const caption=document.createElement('small');caption.textContent=item.title??item.value;preview.append(value,caption);};
   show(items.find(item=>item.value===current)||items[0]);box.append(preview);
   const update=e=>{const value=e.target.closest('button')?.dataset.value;const item=items.find(o=>String(o.value)===value);if(item)show(item);};
   box.addEventListener('pointerover',update);box.addEventListener('focusin',update);
   const carousel=document.createElement('div');carousel.className='costume-carousel';
   optionHost=document.createElement('div');optionHost.className='costume-options';optionHost.setAttribute('aria-label','Costume poses');
   carousel.append(makeButton('‹','Previous costumes',()=>optionHost.scrollBy({left:-132,behavior:'smooth'})),optionHost,makeButton('›','Next costumes',()=>optionHost.scrollBy({left:132,behavior:'smooth'})));
   box.append(carousel);
 }
 for(const {value,title=String(value),symbol=title,color,image} of items){
 const b=makeButton(symbol,title,()=>{dismiss();set(value);});b.dataset.value=String(value);
   if(color){b.style.setProperty('--swatch',color);b.classList.add('swatch');}
   if(image){const img=new Image();img.src=image;img.alt='';b.prepend(img);}
   b.setAttribute('aria-pressed',String(value).toLowerCase()===String(current).toLowerCase());optionHost.append(b);
 }
 open();
}
export function numberPicker(anchor,label,hue,current,set){
 const {box,open,dismiss}=panel(anchor,label,hue);box.classList.add('digits');
 const field=document.createElement('input');field.setAttribute('aria-label',label);field.inputMode='decimal';field.value=current;
 box.append(field);let fresh=true;
 const apply=()=>{const v=Number(field.value);if(field.value.trim()&&Number.isFinite(v)){dismiss();set(v);}};
 field.oninput=()=>fresh=false;field.onkeydown=e=>{if(e.key==='Enter')apply();};
 for(const key of ['7','8','9','4','5','6','1','2','3','−','0','⌫','.','✓']){
   box.append(makeButton(key,key==='✓'?'Apply value':key,()=>{
     if(key==='✓')return apply();
     if(key==='−')field.value=field.value.startsWith('-')?field.value.slice(1):'-'+field.value;
     else if(key==='⌫')field.value=field.value.slice(0,-1);
     else if(key!=='.'||!field.value.includes('.')||fresh)field.value=(fresh?'':field.value)+key;
     fresh=false;
   }));
 }
 open();field.select();
}
export function positionPicker(anchor,hue,current,set){
 const {box,open,dismiss}=panel(anchor,'Stage position',hue);box.classList.add('position-picker');
 const labelCell=text=>{const cell=document.createElement('small');cell.textContent=text;return cell;};
 for(let y=15;y>=1;y--){
   box.append(labelCell(y));
   for(let x=1;x<=20;x++){
     const value=x+','+y;
     const cell=makeButton(value===current?'●':'',value,()=>{dismiss();set(value);});
     cell.setAttribute('aria-pressed',value===current);box.append(cell);
   }
 }
 box.append(labelCell(''));for(let x=1;x<=20;x++)box.append(labelCell(x));open();
}
export function notePicker(anchor,hue,current,set,preview=()=>{}){
 const {box,open,dismiss}=panel(anchor,'Choose note',hue);box.classList.add('note-picker');let octave=Math.floor(Number(current)/12)-1;
 const keyboard=document.createElement('div'),caption=document.createElement('strong');
 function draw(){caption.textContent='Octave '+octave;keyboard.replaceChildren();
 ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B','C'].forEach((name,i)=>{const value=(octave+1)*12+i;
 const key=makeButton(name,name+(i===12?octave+1:octave),()=>{preview(value);dismiss();set(value);});key.className=name.includes('♯')?'black':'white';key.disabled=value>127;
 key.setAttribute('aria-pressed',value===current);keyboard.append(key);});}
 box.append(makeButton('−','Lower octave',()=>{octave=Math.max(-1,octave-1);draw();}),caption,makeButton('+','Higher octave',()=>{octave=Math.min(9,octave+1);draw();}),keyboard);draw();open();
}
