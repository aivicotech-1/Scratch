(() => {
'use strict';
const input=document.getElementById('pe-input'),popup=document.createElement('div');popup.id='orbit-intellisense';popup.hidden=true;popup.setAttribute('role','listbox');popup.setAttribute('aria-label','Python signatures');document.querySelector('.pe-source').append(popup);
let items=[],index=0,start=0,source='',file='',cursor=0;
function close(){popup.hidden=true;}
function accept(){if(!items[index]||input.value!==source||StudioPython.getActive()!==file)return close();input.setRangeText(items[index].name,start,cursor,'end');input.dispatchEvent(new Event('input',{bubbles:true}));close();input.focus();}
function render(){
 popup.replaceChildren();items.forEach((item,i)=>{const b=document.createElement('button');b.setAttribute('role','option');b.setAttribute('aria-selected',String(i===index));b.textContent=item.name+item.signature;b.title=item.doc;b.onpointerdown=e=>{e.preventDefault();index=i;accept();};popup.append(b);});
 const doc=document.createElement('p');doc.textContent=items[index]?.doc||'';popup.append(doc);
}
async function complete(){
 if(StudioPython.isBusy()){StudioPython.notify('Pause typing suggestions until Python has finished running.','system');return;}
 source=input.value;cursor=input.selectionStart;file=StudioPython.getActive();start=cursor-(/\w*$/.exec(source.slice(0,cursor))?.[0].length||0);
 const before=source;document.getElementById('pe-completions').hidden=true;document.getElementById('pe-save').textContent='Finding signatures…';
 try{
  items=await StudioPython.request('complete',{source,cursor});
  if(input.value!==before||StudioPython.getActive()!==file)return;
  index=0;render();popup.hidden=!items.length;document.getElementById('pe-save').textContent=items.length?'Use arrows and Enter to insert a name.':'No static suggestions here.';
 }catch(e){StudioPython.notify(e.message,'error');}
}
input.addEventListener('keydown',e=>{
 if((e.ctrlKey||e.metaKey)&&e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();complete();return;}
 if(popup.hidden)return;
 if(['ArrowDown','ArrowUp','Enter','Tab','Escape'].includes(e.key)){e.preventDefault();e.stopImmediatePropagation();if(e.key==='Escape')close();else if(e.key==='Enter'||e.key==='Tab')accept();else{index=(index+(e.key==='ArrowDown'?1:-1)+items.length)%items.length;render();popup.querySelector('[aria-selected="true"]').scrollIntoView({block:'nearest'});}}
},true);
input.addEventListener('input',close);document.addEventListener('orbit:python-file',close);document.addEventListener('pointerdown',e=>{if(!popup.contains(e.target))close();});
window.OrbitCompletion={complete};
})();
