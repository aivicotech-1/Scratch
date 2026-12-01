const catalog=[
 {id:'face',name:'Face Detection',label:'Face detection',image:'face-extension.svg',description:'Count faces, follow landmarks, and estimate facial expressions.',available:true},
 {id:'body',name:'Human Body Detection',label:'Human Body Detection',image:'body-extension.svg',description:'Track fingers and palms, recognize signs, and react to hand gestures.',available:true}
];

export function showExtensions(onSelect,installed={}){
 const origin=document.activeElement;
 const dialog=document.createElement('dialog');dialog.className='extension-browser';dialog.setAttribute('aria-labelledby','extension-title');
 dialog.innerHTML=`<header class="extension-header"><button type="button" class="extension-back" aria-label="Back to Junior Blocks">← <span>Back</span></button><h1 id="extension-title">Choose an Extension</h1><img src="art/orbit-logo.svg" alt="Blocks Orbit"></header>
 <div class="extension-toolbar"><label class="extension-search"><span aria-hidden="true">⌕</span><input type="search" placeholder="Search" aria-label="Search extensions"></label><button type="button" class="extension-docs">Read Documentation</button></div>
 <section class="extension-catalog" aria-label="Available extensions"></section><p class="extension-empty" role="status" hidden>No extensions match your search.</p>
 <section class="extension-help" hidden><button type="button" class="extension-help-back">← Back to extensions</button><h2>Junior extensions</h2><p>Extensions add extra block categories to your project. Choose Face Detection or Human Body Detection to add its blocks to the editor.</p><h3>Face Detection</h3><ol><li>Add the extension, then choose its category in the block bar.</li><li>Use <strong>CameraSwitch → Camera on</strong> and allow camera access when your browser asks.</li><li>Use <strong>Analyse image</strong> to analyze a camera frame.</li><li>Use <strong>Count faces</strong>, <strong>Guess emotion</strong>, or <strong>Move with face</strong> to use a fresh camera frame. Choose the left eye, right eye, mouth, nose, or face from the movement menu.</li><li>Place blocks inside <strong>When expression detected</strong> to run them when the selected expression is estimated. Repeat analysis or movement inside a Forever block for continuous tracking.</li><li>Use <strong>CameraSwitch → Camera off</strong> or the stop button to release the camera.</li></ol><p>Choose Camera flipped to reverse the preview, and Show/Hide face boxes in Analyse image. All models and inference run locally; frames are not uploaded. Expression labels are estimates of visible expressions, not measurements of feelings. It does not identify people by name. Camera access works on localhost or an HTTPS website.</p><h3>Human Body Detection</h3><p>Junior has five hand blocks: Camera switch, Analyse hand, Move with hand, Guess finger sign, and When sign detected. Allow camera access, then use Analyse hand to show or hide the hand landmarks. Move with hand can follow any fingertip or the palm. Guess finger sign says 1–5, Up, Down, Left, Right, Ok, U, or L. Place blocks inside When sign detected to run them when its selected sign is recognized. Use Forever for continuous tracking. Stop scripts or Camera off releases the shared camera. Models load on first use; frames stay on your device. This Junior palette focuses on hands.</p></section>`;
 const list=dialog.querySelector('.extension-catalog'),search=dialog.querySelector('input'),help=dialog.querySelector('.extension-help'),empty=dialog.querySelector('.extension-empty');
 function render(){
  const query=search.value.trim().toLowerCase(),items=catalog.filter(item=>[item.name,item.description].join(' ').toLowerCase().includes(query));list.replaceChildren();empty.hidden=items.length>0;
  for(const item of items){
   const card=document.createElement('button');card.type='button';card.className='extension-card';card.setAttribute('aria-label',item.label);card.disabled=!item.available;
   const img=new Image();img.src='./art/'+item.image;img.alt='';
   const title=document.createElement('h2');title.textContent=item.name;
   const description=document.createElement('p');description.textContent=item.description;
   const badge=document.createElement('span');badge.className='extension-badge';badge.textContent=!item.available?'Coming soon':installed[item.id]?'Added':'Add extension';
   card.append(img,title,description,badge);card.onclick=()=>{dialog.close();onSelect(item.id);};list.append(card);
  }
 }
 dialog.querySelector('.extension-back').onclick=()=>dialog.close();
 dialog.querySelector('.extension-docs').onclick=()=>{help.hidden=false;list.hidden=true;empty.hidden=true;search.disabled=true;dialog.querySelector('.extension-help-back').focus();};
 dialog.querySelector('.extension-help-back').onclick=()=>{help.hidden=true;list.hidden=false;search.disabled=false;render();search.focus();};
 search.oninput=render;
 dialog.addEventListener('close',()=>{dialog.remove();(origin?.isConnected?origin:document.querySelector('#cats .extension'))?.focus();},{once:true});
 document.body.append(dialog);render();dialog.showModal();search.focus();
}
