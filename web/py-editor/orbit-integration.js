/* Host adaptation for the imported Block-Studio Python workspace. */
(() => {
  const notebook = new URLSearchParams(location.search).get('editor') === 'notebook';
  document.title = notebook ? 'Blocks Orbit · Python Notebook' : 'Blocks Orbit · Python Editor';
  const logo=document.querySelector('header .logo');
  const home=document.createElement('button');home.type='button';home.className='orbit-python-home';home.setAttribute('aria-label','Back to Blocks Orbit home');
  const image=new Image();image.src='./blocks-orbit-logo.svg';image.alt='Blocks Orbit';home.append(image);const homeLabel=document.createElement('span');homeLabel.className='orbit-python-home-label';homeLabel.textContent='⌂ Home';home.append(homeLabel);logo.replaceWith(home);
  const label=document.createElement('span');label.className='orbit-python-label';label.textContent=notebook?'Py Notebook':'Py Editor';home.after(label);
  function release(){window.StudioPython?.restart();window.camOff?.();window.stopSnd?.();window.speechSynthesis?.cancel();}
  home.onclick=()=>{release();if(parent!==window)parent.postMessage('orbit-python-home',location.origin);else location.href='/#welcome';};
  window.addEventListener('pagehide',release);
  window.tab(notebook ? 'tN' : 'tP');
  // These source controls are demonstrations or launch the source app's block/ML workspace.
  for(const selector of ['#tB','#pymode','#mStage','#mUp','#hSign','#hTr','#hLang','header .seg','[data-a="fw"]','[data-a="ml"]','[data-a="link"]']){
    document.querySelectorAll(selector).forEach(el=>el.hidden=true);
  }
  document.getElementById('tP').textContent='Python';
  // Link-sharing should return the actual Blocks Orbit entry, including when embedded.
  document.addEventListener('click',event=>{
    if(!event.target.closest('[data-a="share"]'))return;
    event.preventDefault();event.stopImmediatePropagation();
    window.StudioPython.ask('Share Python project','Export the Python project to share your code and scene. The editor link opens a new workspace: '+location.origin+'/#python',undefined,['Export project']).then(answer=>{if(answer)document.getElementById('pt-save').click();});
  },true);
})();
