(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;root.StudioXRContentStyle=api;})(globalThis,()=>{
 'use strict';
 const fonts=[
  {id:'default',name:'Default',css:'Arial, sans-serif'},
  {id:'sans',name:'Sans Serif',css:'"Orbit XR Sans", sans-serif',file:'NotoSans-Medium.ttf'},
  {id:'serif',name:'Serif',css:'"Orbit XR Serif", serif',file:'SourceSerifPro-Regular.otf'},
  {id:'handwriting',name:'Handwriting',css:'"Orbit XR Handwriting", cursive',file:'handlee-regular.ttf'},
  {id:'marker',name:'Marker',css:'"Orbit XR Marker", sans-serif',file:'Knewave.ttf'},
  {id:'curly',name:'Curly',css:'"Orbit XR Curly", cursive',file:'Griffy-Regular.ttf'},
  {id:'pixel',name:'Pixel',css:'"Orbit XR Pixel", monospace',file:'Grand9K-Pixel.ttf'}
 ];
 const palette=(id,name,background,color,accentColor,buttonColor=accentColor,buttonTextColor='#ffffff')=>({id,name,background,color,accentColor,buttonColor,buttonTextColor});
 const themes=[palette('orbit','Blocks Orbit','#ffffff','#15323c','#087e87','#15323c'),palette('light','Light','#ffffff','#202938','#475569'),palette('dark','Dark','#18232f','#f1f5f9','#67e8f9','#155e75'),palette('blue','Blue','#eff6ff','#17345c','#1d4ed8'),palette('green','Green','#f0fdf4','#14532d','#15803d'),palette('orange','Orange','#fff7ed','#7c2d12','#c2410c'),palette('purple','Purple','#faf5ff','#581c87','#7e22ce')];
 const keys=['fontFamily','bold','italic','underline','backgroundOpacity','theme','accentColor','buttonColor','buttonTextColor'];
 const defaults=type=>({fontFamily:'default',bold:type==='heading',italic:false,underline:false,backgroundOpacity:100,theme:'orbit',accentColor:'#087e87',buttonColor:'#15323c',buttonTextColor:'#ffffff'});
 function resolve(w){const s=defaults(w.type);for(const key of keys)if(w[key]!==undefined)s[key]=w[key];if(w.theme===undefined)s.theme='custom';if(w.control?.accent)s.accentColor=w.control.accent;return s;}
 function validate(w){const s=resolve(w);if(!fonts.some(f=>f.id===s.fontFamily))throw Error('Choose a supported content font.');if(!['custom',...themes.map(t=>t.id)].includes(s.theme))throw Error('Choose a supported content theme.');for(const key of ['bold','italic','underline'])if(typeof s[key]!=='boolean')throw Error('Invalid content text style.');if(typeof s.backgroundOpacity!=='number'||!Number.isFinite(s.backgroundOpacity)||s.backgroundOpacity<0||s.backgroundOpacity>100)throw Error('Background opacity must be between 0 and 100%.');for(const key of ['accentColor','buttonColor','buttonTextColor'])if(typeof s[key]!=='string'||!/^#[0-9a-f]{6}$/i.test(s[key]))throw Error('Invalid content theme color.');}
 function themePatch(id,type){const t=themes.find(t=>t.id===id);if(!t)throw Error('Choose a preset theme.');return {theme:id,background:type==='button'?t.buttonColor:t.background,color:type==='button'?t.buttonTextColor:t.color,accentColor:t.accentColor,buttonColor:t.buttonColor,buttonTextColor:t.buttonTextColor};}
 function rgba(hex,opacity){const n=parseInt(hex.slice(1),16);return `rgba(${n>>16}, ${(n>>8)&255}, ${n&255}, ${opacity/100})`;}
 function apply(el,w){const s=resolve(w);el.dataset.theme=s.theme;el.style.fontFamily=fonts.find(f=>f.id===s.fontFamily).css;el.style.fontWeight=s.bold?'700':'400';el.style.fontStyle=s.italic?'italic':'normal';el.style.textDecoration=s.underline?'underline':'none';el.style.backgroundColor=w.panel?rgba(w.background,s.backgroundOpacity):'transparent';el.style.setProperty('--xr-content-accent',s.accentColor);el.style.setProperty('--xr-content-action-bg',rgba(s.buttonColor,s.backgroundOpacity));el.style.setProperty('--xr-content-action-text',s.buttonTextColor);el.style.setProperty('--xr-content-outline',rgba(s.accentColor,.35*s.backgroundOpacity));el.style.setProperty('--xr-content-track',rgba(s.accentColor,18));el.style.setProperty('--xr-content-action-decoration',s.underline?'underline':'none');el.classList.toggle('xr-content-transparent',!w.panel||s.backgroundOpacity===0);}
 return {fonts,themes,keys,defaults,resolve,validate,themePatch,rgba,apply};
});
