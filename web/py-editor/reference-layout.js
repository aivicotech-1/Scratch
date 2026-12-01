/* Screenshot-aligned Python workspace; existing actions and runtime are retained. */
(() => {
  const $=id=>document.getElementById(id);
  const paths={
    cut:'M9 9l12 12M9 15L21 3M6 3a3 3 0 1 0 0 6 3 3 0 0 0 0-6M6 15a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    copy:'M8 7h11v14H8zM5 17H3V3h12v2',paste:'M8 5H5v16h14V5h-3M8 3h8v4H8zM8 11h8M8 15h8',
    undo:'M8 5L3 10l5 5M3 10h11a6 6 0 0 1 0 12',redo:'M16 5l5 5-5 5M21 10H10a6 6 0 0 0 0 12',
    comment:'M3 3h18v14H9l-5 4v-4H3zM10 6l-2 8M16 6l-2 8M7 9h11M6 12h11',
    search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14M15 15l6 6',
    flag:'M5 22V3c5-5 9 5 16 0v12c-7 5-11-5-16 0',stop:'M7 2h10l5 5v10l-5 5H7l-5-5V7z',
    play:'M6 3l15 9-15 9z',all:'M2 3v18M7 3l15 9-15 9z',
    camera:'M3 6h4l2-3h6l2 3h4v15H3zM12 9a4 4 0 1 0 0 8 4 4 0 0 0 0-8',
    small:'M3 4h18v16H3zM15 4v16',large:'M3 4h18v16H3zM9 4v16',full:'M3 9V3h6M15 3h6v6M21 15v6h-6M9 21H3v-6M3 3l6 6M21 3l-6 6M21 21l-6-6M3 21l6-6',
    upload:'M12 16V2M7 7l5-5 5 5M4 15v6h16v-6',save:'M3 3h16l2 2v16H3zM7 3v6h10V3M7 21v-8h10v8',
    trash:'M4 6h16M9 3h6M6 6l1 15h10l1-15M10 10v7M14 10v7',
    box:'M3 7l9-5 9 5v11l-9 5-9-5zM3 7l9 5 9-5M12 12v11M7 4l10 5',
    python:'M8 3h8a3 3 0 0 1 3 3v6H9a3 3 0 0 0-3 3v3H3V8h10M16 21H8a3 3 0 0 1-3-3v-6h10a3 3 0 0 0 3-3V6h3v10H11M9 6h.1M15 18h.1',
    blocks:'M3 4h7l1 3h4l1-3h5v7l-3 1v4l3 1v4h-7l-1-3H9l-1 3H3z',
    brush:'M4 20c5 1 8-1 7-5l9-10-3-3-10 9c-4-1-6 3-3 5M7 11l4 4',
    sound:'M3 9h5l6-5v16l-6-5H3zM18 8c3 2 3 6 0 8M20 4c6 4 6 12 0 16',
    sprite:'M7 8L4 3l6 2h4l6-2-3 5M5 9c-5 15 19 15 14 0M8 12h.1M16 12h.1M10 16h4M20 2v6M17 5h6',
    backdrop:'M3 4h18v16H3zM4 18l6-7 4 4 3-3 4 5M16 7h.1M19 1v6M16 4h6',
    eye:'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6',
    hide:'M3 3l18 18M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12',
    terminal:'M3 7l5 5-5 5M10 7l5 5-5 5M16 19h5',
    log:'M6 2h9l4 4v16H6zM9 10h7M9 14h7M9 18h7',
    more:'M12 4h.1M12 12h.1M12 20h.1',expand:'M3 9V3h6M15 3h6v6M3 15v6h6M15 21h6v-6',
    globe:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20M2 12h20M12 2c-6 5-6 15 0 20M12 2c6 5 6 15 0 20',
    trophy:'M7 3h10v8a5 5 0 0 1-10 0zM7 5H3v3c0 3 2 5 5 5M17 5h4v3c0 3-2 5-5 5M12 16v5M8 22h8'
  };
  function icon(kind){if(kind==='autocomplete')return '<svg viewBox="0 0 24 24" aria-hidden="true"><text x="2" y="19" fill="currentColor" font-size="20" font-family="Arial" font-weight="bold">A</text><path d="M19 14V4m-3 3 3-3 3 3" fill="none" stroke="currentColor" stroke-width="2"/></svg>';/* Python mark: Devicon */if(kind==='python')return "<svg aria-hidden=\"true\" stroke=\"none\" xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"currentColor\" d=\"M49.33 62h29.159C86.606 62 93 55.132 93 46.981V19.183c0-7.912-6.632-13.856-14.555-15.176-5.014-.835-10.195-1.215-15.187-1.191-4.99.023-9.612.448-13.805 1.191C37.098 6.188 35 10.758 35 19.183V30h29v4H23.776c-8.484 0-15.914 5.108-18.237 14.811-2.681 11.12-2.8 17.919 0 29.53C7.614 86.983 12.569 93 21.054 93H31V79.952C31 70.315 39.428 62 49.33 62zm-1.838-39.11c-3.026 0-5.478-2.479-5.478-5.545 0-3.079 2.451-5.581 5.478-5.581 3.015 0 5.479 2.502 5.479 5.581-.001 3.066-2.465 5.545-5.479 5.545zm74.789 25.921C120.183 40.363 116.178 34 107.682 34H97v12.981C97 57.031 88.206 65 78.489 65H49.33C41.342 65 35 72.326 35 80.326v27.8c0 7.91 6.745 12.564 14.462 14.834 9.242 2.717 17.994 3.208 29.051 0C85.862 120.831 93 116.549 93 108.126V97H64v-4h43.682c8.484 0 11.647-5.776 14.599-14.66 3.047-9.145 2.916-17.799 0-29.529zm-41.955 55.606c3.027 0 5.479 2.479 5.479 5.547 0 3.076-2.451 5.579-5.479 5.579-3.015 0-5.478-2.502-5.478-5.579 0-3.068 2.463-5.547 5.478-5.547z\"/></svg>";return '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+(paths[kind]||paths.box)+'"/></svg>';}
  function paint(el,kind,label,text=''){if(!el)return;el.innerHTML=icon(kind)+(text?'<span>'+text+'</span>':'');el.setAttribute('aria-label',label);el.title=label;}
  function button(label,kind,action,parent,text=''){const b=document.createElement('button');b.type='button';paint(b,kind,label,text);b.onclick=action;parent.append(b);return b;}
  document.body.classList.add('orbit-reference-layout');
  const tabs=document.querySelector('.tabs'),header=document.querySelector('body>header');
  const blockTab=button('Open Blocks','blocks',()=>{StudioPython.restart();if(parent!==window)parent.location.hash='blocks';else location.href='/#blocks';},tabs,'Blocks');blockTab.id='orbit-blocks-tab';tabs.prepend(blockTab);
  paint($('tP'),'python','Python','Python');paint($('tC'),'brush','Costumes','Costumes');paint($('tS'),'sound','Sounds','Sounds');
  const strip=document.createElement('div');strip.className='orbit-editor-strip';tabs.insertBefore(strip,document.querySelector('.run'));
  for(const [label,kind]of [['Cut','cut'],['Copy','copy'],['Paste','paste']])button(label,kind,()=>{const action=[...document.querySelectorAll('.mi .dd button')].find(b=>b.textContent===label);action?.click();},strip);
  for(const [action,kind]of [['undo','undo'],['redo','redo']]){const b=document.querySelector('.run [data-a="'+action+'"]');paint(b,kind,action==='undo'?'Undo':'Redo');strip.append(b);}
  for(const [id,kind,label]of [['pe-comment','comment','Toggle comment'],['pe-autocomplete','autocomplete','Auto-Completion'],['pe-find','search','Find (Ctrl+F)']]){paint($(id),kind,label);strip.append($(id));}
  paint($('go'),'flag','Green flag');paint($('stop'),'stop','Stop all');
  const stageTools=document.querySelector('.stb');stageTools.classList.add('orbit-stage-tools');tabs.append(stageTools);
  paint($('sShot'),'camera','Take a snapshot of the Stage');paint($('sFull'),'full','Full screen (Esc to exit)');
  for(const [size,kind,label]of [['240','small','Small stage'],['340','small','Normal stage'],['480','large','Large stage']]){
    const b=stageTools.querySelector('[data-s="'+size+'"]');paint(b,kind,label);b.onclick=()=>{document.body.dataset.stageSize=size;stageTools.querySelectorAll('[data-s]').forEach(el=>el.setAttribute('aria-pressed',String(el===b)));};
  }
  stageTools.prepend($('sShot'));
  const firmware=document.querySelector('[data-a="fw"]');firmware.hidden=false;firmware.disabled=true;paint(firmware,'upload','Firmware upload is not available in browser Python','Upload Firmware');stageTools.prepend(firmware);
  document.body.dataset.stageSize='480';stageTools.querySelector('[data-s="480"]').setAttribute('aria-pressed','true');
  const mode=document.querySelector('header .seg');mode.hidden=false;$('mStage').hidden=false;$('mUp').hidden=false;$('mUp').disabled=true;$('mUp').title='Upload mode is not available in the browser Python runtime';$('mStage').onclick=()=>window.tab('tP');
  paint(header.querySelector('[data-a="save"]'),'save','Save Python project');
  for(const [id,kind,label]of [['hTr','trophy','Achievements are not available'],['hLang','globe','Interface language: English']]){$(id).hidden=false;$(id).disabled=true;paint($(id),kind,label);}
  $('hSign').hidden=false;$('hSign').disabled=true;$('hSign').title='Accounts are not available yet';$('hSign').textContent='Sign In';
  const avatar=new Image();avatar.src=OrbitPythonStarter[0].img;avatar.alt='';$('hSign').prepend(avatar);
  // Group less-used actions into a menu, leaving the reference's slim sidebar.
  const extra=document.createElement('details');extra.id='orbit-python-tools';const toggle=document.createElement('summary');toggle.id='orbit-tools-toggle';toggle.setAttribute('aria-label','More Python tools');toggle.title='More Python tools';toggle.innerHTML=icon('more');extra.append(toggle);
  const extraPanel=document.createElement('div');extraPanel.className='orbit-tools-panel';extra.append(extraPanel);document.querySelector('.pf-heading').append(extra);
  for(const id of ['pf-packages','pf-notebook','pf-example','pf-help','pe-export','pe-format','pt-save','pt-preferences'])extraPanel.append($(id));
  for(const id of ['pe-export','pe-format','pt-save','pt-preferences']){$(id).textContent=$(id).getAttribute('aria-label')||$(id).title;}
  extraPanel.addEventListener('click',e=>{if(e.target.closest('button'))extra.open=false;});
  document.addEventListener('pointerdown',e=>{if(!extra.contains(e.target))extra.open=false;});
  $('pf-add').classList.add('orbit-round','orbit-new-file');paint($('pf-add'),'python','New Python file');document.querySelector('.pf-bottom').prepend($('pf-add'));
  $('pf-extensions').classList.add('orbit-round','orbit-add-library');paint($('pf-extensions'),'box','Add Extension');
  paint($('pf-import'),'upload','Import Python file');paint($('pe-more'),'more','File actions');document.querySelector('.pf-heading').append($('pe-more'));
  const fonts=document.createElement('div');fonts.className='orbit-font-tools';document.querySelector('.pe-code').append(fonts);
  for(const id of ['pe-larger','pe-smaller','pe-font-reset'])fonts.append($(id));$('pe-font-reset').textContent='≡';
  paint($('pt-terminal'),'terminal','Terminal','Terminal');paint($('pt-log'),'log','Log','Log');
  paint($('pt-run'),'play','Run','Run');paint($('pt-all'),'all','Run All','Run All');paint($('pt-stop'),'stop','Stop','Stop');
  paint($('pt-repl'),'terminal','REPL Mode','REPL Mode');paint($('pt-expand'),'expand','Expand terminal');paint($('pt-collapse'),'small','Collapse terminal');
  const outputTools=document.createElement('div');outputTools.className='orbit-output-tools';document.querySelector('.pt').append(outputTools);
  button('Find in output','search',async()=>{const query=await StudioPython.ask('Find in output','Text to find in the current output:','',['Find']);if(!query)return;const target=$('pt-events').hidden?$('pt-output'):$('pt-events');const walker=document.createTreeWalker(target,NodeFilter.SHOW_TEXT);let node;while(node=walker.nextNode()){const at=node.data.toLowerCase().indexOf(query.toLowerCase());if(at>=0){const range=document.createRange();range.setStart(node,at);range.setEnd(node,at+query.length);getSelection().removeAllRanges();getSelection().addRange(range);node.parentElement.scrollIntoView({block:'nearest'});return;}}StudioPython.notify('Text not found in output.','system');},outputTools);
  paint($('pt-clear'),'trash','Clear output');paint($('pt-copy'),'copy','Copy output');outputTools.append($('pt-clear'),$('pt-copy'));
  // Backdrop controls form the narrow Stage column next to the sprite panel.
  const info=document.querySelector('.side .info'),backdrop=document.createElement('section');backdrop.className='orbit-stage-panel';backdrop.setAttribute('aria-label','Stage and backdrops');
  const stageTitle=document.createElement('div');stageTitle.textContent='Stage';backdrop.append(stageTitle);
  const backdropHeading=[...info.querySelectorAll('h4')].find(el=>el.textContent==='Backdrops');
  const backdropAdd=$('fwB').closest('.fabrow');backdrop.append($('bkr'),backdropHeading,backdropAdd);info.append(backdrop);
  paint(document.querySelector('#fwS>.fab'),'sprite','Add a sprite');paint(document.querySelector('#fwB>.fab'),'backdrop','Add a backdrop');
  paint($('shw'),'eye','Show sprite');paint($('hid'),'hide','Hide sprite');
})();
