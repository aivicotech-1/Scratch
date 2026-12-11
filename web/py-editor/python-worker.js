/* Python runs off the UI thread. Terminating this worker also stops infinite loops. */
import './notebook-model.js';
import './studio-catalog.js';
import './project-assets.js';
let runtime, executionHelpers, extensionHelpers, hasScope = false, activeRequest = null, activeCellId = null, notebookHelpers;
let notebookAddons;
globalThis.orbitNotebookInstall = json => ensurePackages(runtime,JSON.parse(json));
let sequence = 0;
let packageNames = new Set();
const waiting = new Map(), installed = new Set();
let managedFiles = new Set();
const send = (type, text) => postMessage({type, text, requestId: activeRequest, cellId:activeCellId});
globalThis.studioNotebookOutput = json => postMessage({type:"notebook-output",output:JSON.parse(json),requestId:activeRequest,cellId:activeCellId});
globalThis.studioInputState = '{}';
let spriteEvents=[];globalThis.orbitTakeSpriteEvents=()=>JSON.stringify(spriteEvents.splice(0));
globalThis.studioDebugPause = snapshot => new Promise(resolve => { const token=++sequence; waiting.set(token,{resolve}); postMessage({type:'debug-paused',token,...JSON.parse(snapshot)}); });
globalThis.studioInput = prompt => new Promise((resolve, reject) => {
  const token = ++sequence; waiting.set(token, {resolve, reject});
  postMessage({type:'input-request', token, prompt, requestId:activeRequest});
});
globalThis.studioBridge = (action, args) => new Promise((resolve, reject) => {
  const token = ++sequence; waiting.set(token, {resolve, reject});
  postMessage({type:'bridge-request', token, action, args:JSON.parse(args), requestId:activeRequest});
});
async function ensurePackages(py, requirements=[]) {
  for (const raw of requirements) {
    const spec = StudioCatalog.normalizeRequirement(raw);
    if (installed.has(spec)) continue;
    send('status', 'Installing ' + spec + '…');
    const name = StudioCatalog.packageName(spec);
    if (name === spec && packageNames.has(name)) {
      await py.loadPackage(name, {messageCallback:message=>send('status',message)});
    } else {
      await py.loadPackage('micropip');
      py.globals.set('_studio_requirement', spec);
      await py.runPythonAsync('import micropip\nawait micropip.install(_studio_requirement)');
    }
    installed.add(spec);
  }
}
async function packageInventory(py) {
  return JSON.parse(await py.runPythonAsync("import importlib.metadata as _md, json as _json\n_json.dumps(sorted([{'name': d.metadata['Name'], 'version': d.version} for d in _md.distributions() if d.metadata['Name']], key=lambda d: d['name'].lower()))"));
}
async function boot() {
  if (!runtime || !executionHelpers || !extensionHelpers) {
    send('status', 'Loading Python runtime…');
    const lockResponse=await fetch(new URL('vendor/pyodide/pyodide-lock.json', import.meta.url));
    if(!lockResponse.ok)throw Error('Could not load the Python package index.');
    packageNames=new Set(Object.keys((await lockResponse.json()).packages));
    const { loadPyodide } = await import('./vendor/pyodide/pyodide.mjs');
    runtime = await loadPyodide({
      indexURL: new URL('vendor/pyodide/', import.meta.url).href,
      packageBaseUrl: 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/',
      stdout: text => send('stdout', text),
      stderr: text => send('stderr', text)
    });
    [executionHelpers, extensionHelpers] = await Promise.all(['python-execution.py','python-extensions.py'].map(async name=>{const response=await fetch(new URL(name,import.meta.url));if(!response.ok)throw Error('Could not load '+name);return response.text();}));
    await runtime.runPythonAsync(executionHelpers);
  }
  return runtime;
}
function collectFiles(py,data){
      const result = {}, fs = py.FS;let total=0;
      function walk(dir) {
        if(!fs.analyzePath(dir).exists)return;
        for(const name of fs.readdir(dir)) {
          if(name==='.'||name==='..'||name==='__pycache__')continue;
          const full=dir+'/'+name, relative=full.slice('/studio/'.length), stat=fs.lstat(full);
          if(fs.isDir(stat.mode)){if(OrbitProjectAssets.path(relative))walk(full);continue;}
          if(!fs.isFile(stat.mode)||!OrbitProjectAssets.path(relative)||Object.hasOwn(data.extensionFiles||{},relative))continue;
          if(stat.size>OrbitProjectAssets.maxFile)throw Error('Runtime file exceeds 8 MB: '+relative);
          if((total+=stat.size)>32*1024*1024)throw Error('Runtime files exceed the 32 MB collection limit.');
          if(Object.keys(result).length>=200)throw Error('Too many runtime files to collect.');
          result[relative]={data:OrbitProjectAssets.encode(fs.readFile(full)),type:'application/octet-stream'};
        }
      }
      walk('/studio');return result;
}
function collectOutput(py,data){try{postMessage({type:'output-files',files:collectFiles(py,data),baseline:data.files,assetBaseline:data.assets||{}});}catch(error){send('stderr','Output files were not saved: '+error.message);}}
async function handle(data) {
  activeRequest = data.requestId || null;activeCellId=data.cellId||null;
  try {
    const py = await boot();
    if(data.debug){
      if(typeof WebAssembly.Suspending !== 'function')throw Error('Breakpoint debugging needs a browser with WebAssembly JSPI support. Use a current Chrome or Edge.');
      const response=await fetch(new URL('python-debugger.py',import.meta.url));if(!response.ok)throw Error('Debugger could not load.');
      await py.runPythonAsync(await response.text());
      py.globals.set('_orbit_debug_config',JSON.stringify({...data.debug,files:Object.keys(data.files).filter(n=>n.endsWith('.py'))}));
    }
    if(data.type==='widget'){
      if(!hasScope)throw Error('Run the widget cell again after restarting Python.');
      py.globals.set('_nb_widget_id',data.widgetId);py.globals.set('_nb_widget_values',JSON.stringify(data.values));
      const value=JSON.parse(await py.runPythonAsync("_nb_json.dumps(await _nb_widget_update(_nb_widget_id,_nb_json.loads(_nb_widget_values)))"));postMessage({type:'result',requestId:activeRequest,value});return;
    }
    if(data.type==='complete'&&data.notebook){
      await ensurePackages(py,['jedi']);
      const response=await fetch(new URL('notebook-completion.py',import.meta.url));if(!response.ok)throw Error('Notebook completion could not load.');await py.runPythonAsync(await response.text());
      py.globals.set('_nc_source',data.source);py.globals.set('_nc_context',data.context||'');py.globals.set('_nc_cursor',[...data.source.slice(0,data.cursor)].length);
      const value=JSON.parse(await py.runPythonAsync("__import__('json').dumps(_orbit_notebook_complete(_nc_source,_nc_cursor,_nc_context))"));postMessage({type:'result',requestId:activeRequest,value});return;
    }
    if(data.type==='complete'){
      const response=await fetch(new URL('python-completion.py',import.meta.url));if(!response.ok)throw Error('Completion helper could not load.');
      // Completion can be requested before Sprite is initialized; use an empty stub then.
      await py.runPythonAsync("if 'Sprite' not in globals():\n    class Sprite: pass");
      await py.runPythonAsync(await response.text());py.globals.set('_orbit_source',data.source);py.globals.set('_orbit_cursor',[...data.source.slice(0,data.cursor)].length);
      const value=JSON.parse(await py.runPythonAsync("__import__('json').dumps(_orbit_complete(_orbit_source,_orbit_cursor))"));postMessage({type:'result',requestId:activeRequest,value});return;
    }
    if (data.type === 'check') {
      py.globals.set('_orbit_check_files', JSON.stringify(data.files));
      const value = JSON.parse(await py.runPythonAsync("import ast, json\n_orbit_errors = []\nfor _filename, _source in json.loads(_orbit_check_files).items():\n    if not _filename.endswith('.py'): continue\n    try:\n        compile(_source, _filename, 'exec', flags=ast.PyCF_ALLOW_TOP_LEVEL_AWAIT)\n    except SyntaxError as _err:\n        _orbit_errors.append({'file': _filename, 'line': _err.lineno or 1, 'column': _err.offset or 1, 'message': _err.msg})\njson.dumps(_orbit_errors)"));
      postMessage({type:'result',requestId:activeRequest,value});return;
    }
    if (data.type === 'runtime-files') {
      postMessage({type:'result',requestId:activeRequest,value:collectFiles(py,data)});return;
    }
    if (data.type === 'format') {
      py.FS.mkdirTree('/orbit-tools');
      for (const name of ['autopep8', 'pycodestyle']) {
        const response = await fetch(new URL('vendor/formatter/' + name + '.py', import.meta.url));
        if (!response.ok) throw Error('Could not load the bundled Python formatter.');
        py.FS.writeFile('/orbit-tools/' + name + '.py', await response.text());
      }
      py.globals.set('_orbit_format_source', data.source);
      const value = await py.runPythonAsync("import sys, ast\nif '/orbit-tools' not in sys.path: sys.path.append('/orbit-tools')\nimport autopep8\nast.parse(_orbit_format_source)\n_orbit_formatted = autopep8.fix_code(_orbit_format_source, options={'aggressive': 0, 'max_line_length': 88})\nassert ast.dump(ast.parse(_orbit_format_source)) == ast.dump(ast.parse(_orbit_formatted)), 'Formatting would change the program'\n_orbit_formatted");
      postMessage({type:'result', requestId:activeRequest, value});
      return;
    }
    if(data.inputState)globalThis.studioInputState=JSON.stringify(data.inputState);
    if (data.type === 'install' || data.type === 'inspect') {
      if(data.type === 'install') await ensurePackages(py, data.requirements);
      postMessage({type:'result', requestId:activeRequest, value:await packageInventory(py)});
      return;
    }
    await ensurePackages(py, data.requirements);
    if (data.autoPackages && (!data.repl || data.type==='cell')) {
      // Pyodide's parser loads only known compatible distributions; it does not guess PyPI names.
      py.globals.set('_orbit_sources',JSON.stringify(data.type==='cell'?[data.code]:Object.entries(data.files).filter(([name])=>name.endsWith('.py')).map(([,code])=>code)));
      const imports=await py.runPythonAsync("import ast as _oa, json as _oj\n_orbit_imports = set()\nfor _osource in _oj.loads(_orbit_sources):\n    try:\n        _otree = _oa.parse(_osource)\n    except SyntaxError:\n        continue\n    for _onode in _oa.walk(_otree):\n        if isinstance(_onode, _oa.Import):\n            _orbit_imports.update(_oname.name.split('.')[0] for _oname in _onode.names)\n        elif isinstance(_onode, _oa.ImportFrom) and _onode.module and not _onode.level:\n            _orbit_imports.add(_onode.module.split('.')[0])\n'\\n'.join('import ' + _oname for _oname in sorted(_orbit_imports))");
      await py.loadPackagesFromImports(imports, {messageCallback:message=>send('status',message)});
    }
    if (data.type === 'init') { send('ready', 'Python ready'); return; }
    py.FS.mkdirTree('/studio');
    if (!data.repl) for (const name of managedFiles) {
      if (py.FS.analyzePath('/studio/' + name).exists) py.FS.unlink('/studio/' + name);
    }
    const assetFiles=OrbitProjectAssets.normalize(data.assets,data.files);
    if(Object.keys(data.extensionFiles||{}).some(name=>Object.hasOwn(data.files,name)||Object.hasOwn(assetFiles,name)))throw Error('An extension module conflicts with a project file. Rename the project file.');
    for (const [name, source] of Object.entries({...data.extensionFiles,...data.files,...assetFiles})) {
      if(!OrbitProjectAssets.path(name))throw Error('Invalid project path.');
      const full='/studio/'+name;py.FS.mkdirTree(full.slice(0,full.lastIndexOf('/')));
      py.FS.writeFile(full, typeof source==='string'?source:OrbitProjectAssets.decode(source.data));
    }
    managedFiles = new Set(Object.keys({...data.extensionFiles,...data.files,...assetFiles}));
    py.globals.set('_studio_sprites', JSON.stringify(data.sprites));
    if (!data.repl || !hasScope) {
      await py.runPythonAsync(`
import sys, os, json, math, time, builtins
sys.dont_write_bytecode = True
from js import postMessage
from pyodide.ffi import to_js
os.chdir('/studio')
if '/studio' not in sys.path: sys.path.insert(0, '/studio')
for _name in list(sys.modules):
    if (getattr(sys.modules[_name], '__file__', '') or '').startswith('/studio/'):
        del sys.modules[_name]
if '_sprites' not in globals(): _sprites = {}
_incoming = {s['n']: s for s in json.loads(_studio_sprites)}
for _n in list(_sprites):
    if _n not in _incoming and not _sprites[_n].get('cloneOf') and _n != 'Stage': del _sprites[_n]
_sprites.update(_incoming)
def _emit(name, action, *args):
    postMessage(to_js({'type':'sprite', 'name':name, 'action':action, 'args':list(args)}, dict_converter=__import__('js').Object.fromEntries))
class Sprite:
    def __init__(self, name):
        if name not in _sprites: raise ValueError('Unknown sprite: ' + name)
        self.name = name
        self._state = _sprites[name]
    @property
    def x(self): return self._state['x']
    @x.setter
    def x(self, value): self.goto(value, self.y)
    @property
    def y(self): return self._state['y']
    @y.setter
    def y(self, value): self.goto(self.x, value)
    @property
    def direction(self): return self._state['dir']
    @direction.setter
    def direction(self, value):
        self._state['dir'] = float(value) % 360
        _emit(self.name, 'turn', self.direction)
    def goto(self, x, y):
        self._state['x'], self._state['y'] = float(x), float(y)
        _emit(self.name, 'goto', self.x, self.y)
    def move(self, steps):
        a = math.radians(self.direction - 90)
        self.goto(self.x + float(steps)*math.cos(a), self.y - float(steps)*math.sin(a))
    def turn(self, degrees):
        self.direction = (self.direction + float(degrees)) % 360
    def changex(self, amount): self.goto(self.x + amount, self.y)
    def changey(self, amount): self.goto(self.x, self.y + amount)
    def say(self, text, seconds=None):
        _emit(self.name, 'say', str(text))
        if seconds is not None: time.sleep(max(0, float(seconds)))
    think = say
    def show(self): _emit(self.name, 'show')
    def hide(self): _emit(self.name, 'hide')
    def set_size(self, size): _emit(self.name, 'size', float(size))
    def next_costume(self): _emit(self.name, 'costume')
    def touching_edge(self): return abs(self.x) >= 230 or abs(self.y) >= 170
    def bounce_on_edge(self):
        if self.touching_edge(): self.turn(180)
def _input(prompt=''):
    print(prompt)
    raise RuntimeError('Interactive input() is unavailable. Use the REPL to assign a value instead.')
builtins.input = _input
_studio_scope = {'__name__':'__main__', 'Sprite':Sprite}
`);
      py.globals.set('_studio_extensions_json',JSON.stringify(data.extensions||['sprite']));
      await py.runPythonAsync('_studio_extension_ids = json.loads(_studio_extensions_json)');
      const spriteResponse=await fetch(new URL('sprite-api.py',import.meta.url));if(!spriteResponse.ok)throw Error('Sprite API could not load.');
      await py.runPythonAsync(await spriteResponse.text());
      await py.runPythonAsync(extensionHelpers);
      const mlResponse=await fetch(new URL('ml-api.py',import.meta.url));if(!mlResponse.ok)throw Error('ML API could not load.');await py.runPythonAsync(await mlResponse.text());
      const eventsResponse=await fetch(new URL('sprite-events.py',import.meta.url));if(!eventsResponse.ok)throw Error('Sprite events could not load.');await py.runPythonAsync(await eventsResponse.text());
      if(data.extensions?.some(id=>['face','body','objects'].includes(id))){const response=await fetch(new URL('vision-api.py',import.meta.url));if(!response.ok)throw Error('Vision API could not load.');await py.runPythonAsync(await response.text());}
      if(data.extensions?.includes('robots')){const response=await fetch(new URL('robot-api.py',import.meta.url));if(!response.ok)throw Error('Robot API could not load.');await py.runPythonAsync(await response.text());}
      hasScope = true;
    }
    if(data.type==='cell'){
      await ensurePackages(py,['ipython']);
      if(!notebookHelpers){const response=await fetch(new URL('notebook-runtime.py',import.meta.url));if(!response.ok)throw Error('Notebook runtime could not load.');notebookHelpers=await response.text();}
      await py.runPythonAsync(notebookHelpers);
      if(!notebookAddons)notebookAddons=await Promise.all(['notebook-magic.py','notebook-widgets.py'].map(async name=>{const r=await fetch(new URL(name,import.meta.url));if(!r.ok)throw Error('Could not load '+name);return r.text();}));
      for(const helper of notebookAddons)await py.runPythonAsync(helper);
    }
    send('status', data.type==='cell'?'Running notebook cell…':data.repl ? 'REPL' : 'Running…');
    if(data.debug)await py.runPythonAsync('_studio_debug_start(__import__("json").loads(_orbit_debug_config))');
    const parallel=!data.repl&&data.entries.length>1;
    if(parallel){py.globals.set('_orbit_entries_json',JSON.stringify(data.entries.map(name=>[name,data.files[name]])));await py.runPythonAsync('await _orbit_run_files(json.loads(_orbit_entries_json))');}
    for (const name of parallel?[]:data.entries) {
      const code = data.repl ? data.code : data.files[name];
      py.globals.set('_studio_code', code);
      py.globals.set('_studio_filename', name);
      if(!data.repl)await py.runPythonAsync('_orbit_before_file(_studio_filename)\n_studio_file_scope = dict(_studio_scope)');
      // Interactive evaluation returns expression results and preserves variables.
      const result = data.type==='cell' ? await py.runPythonAsync('await _orbit_notebook_execute(_studio_code,_studio_filename,_studio_scope)') : await py.runPythonAsync("_studio_value = await _studio_execute(_studio_code, _studio_filename, " + (data.repl ? "_studio_scope" : "_studio_file_scope") + ", capture_last=" + (data.repl ? 'True' : 'False') + ")\nNone if _studio_value is None else repr(_studio_value)");
      if(!data.repl)await py.runPythonAsync('_studio_scope.update(_studio_file_scope)');
      if (result !== undefined && result !== null) send('stdout', String(result));
      if (result && result.destroy) result.destroy();
    }
    if(data.type!=='cell')await py.runPythonAsync('_orbit_events_running = True\nawait _orbit_finish_run('+(!data.repl&&!parallel?'True':'False')+')');
    send('events-active',String(await py.runPythonAsync('len(_orbit_handlers)')));
    collectOutput(py,data);
    send('done', 'Finished');
  } catch (error) { postMessage({type:'error',text:String(error.message||error),requestId:activeRequest,hasScope}); } finally { if(data.debug&&runtime)try{await runtime.runPythonAsync('_studio_debug_stop()');}catch(_){} activeRequest = null;activeCellId=null; }
}
let queue = Promise.resolve();
self.onmessage = ({data}) => {
  if(data.type==='debug-response'){const p=waiting.get(data.token);if(p){waiting.delete(data.token);p.resolve(JSON.stringify({command:data.command,enabled:data.enabled}));}return;}
  if(data.type==='input-response'||data.type==='bridge-response'){const pending=waiting.get(data.token);if(pending){waiting.delete(data.token);data.error?pending.reject(Error(data.error)):pending.resolve(data.type==='bridge-response'?JSON.stringify(data.value):data.value);}return;}
  if(data.type==='sprite-event'){if(spriteEvents.length<1000)spriteEvents.push(data.value);return;}
  if(data.type==='input-state'){globalThis.studioInputState=JSON.stringify(data.value);return;}
  queue=queue.then(()=>handle(data)).catch(error=>send('error',String(error)));
};
