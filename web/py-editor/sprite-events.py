"""Cooperative sprite callbacks, broadcast messages and runtime-only clones."""
import asyncio as _events_asyncio
import inspect as _events_inspect
import contextvars as _events_contextvars

if '_orbit_handlers' not in globals():
    _orbit_handlers = []
    _orbit_tasks = set()
    _orbit_context = _events_contextvars.ContextVar('orbit_clone', default=None)
    _orbit_pump_task = None

class _CloneDeleted(BaseException): pass

async def _orbit_call(handler, target=None):
    token = _orbit_context.set(target)
    try:
        result = handler['fn']()
        if _events_inspect.isawaitable(result): await result
    except _CloneDeleted:
        pass
    except Exception as error:
        print('Event error: ' + str(error), file=sys.stderr)
    finally:
        _orbit_context.reset(token)

def _orbit_dispatch(kind, value='', target=None):
    jobs=[]
    for handler in list(_orbit_handlers):
        if handler['kind'] != kind: continue
        if kind == 'flag' and value and handler['file'] != value: continue
        expected=handler['value']
        if kind == 'key' and expected not in (value, 'any'): continue
        if kind in ('broadcast','backdrop') and expected != str(value): continue
        owner=handler['owner']
        if kind in ('click','clone'):
            if target not in _sprites: continue
            if owner not in (target,_sprites[target].get('cloneOf')): continue
            targets=[target]
        elif kind in ('broadcast','backdrop','key') and owner:
            targets=[owner]+[n for n,s in _sprites.items() if s.get('cloneOf')==owner]
        else: targets=[None]
        for name in targets:
            task=_events_asyncio.create_task(_orbit_call(handler,name))
            _orbit_tasks.add(task);task.add_done_callback(_orbit_tasks.discard);jobs.append(task)
    return jobs

async def _orbit_pump():
    from js import orbitTakeSpriteEvents
    while True:
        for item in json.loads(str(orbitTakeSpriteEvents())):
            _orbit_dispatch(item['kind'],item.get('value',''),item.get('target'))
        await _events_asyncio.sleep(.02)

class _SpriteEvents:
    def _register(self,kind,value='',owner=None):
        def decorate(fn):
            global _orbit_pump_task
            target=owner
            if target is None:
                candidate=fn.__globals__.get('sprite')
                target=getattr(candidate,'_base_name',None)
            if isinstance(target,Sprite): target=target._base_name
            _orbit_handlers.append({'kind':kind,'value':str(value),'owner':target,'fn':fn,'file':fn.__code__.co_filename})
            if _orbit_pump_task is None or _orbit_pump_task.done():
                _orbit_pump_task=_events_asyncio.create_task(_orbit_pump())
            return fn
        return decorate
    def whenflagclicked(self): return self._register('flag')
    whengreenflagclicked=whenflagclicked
    def whenkeypressed(self,key='space'):
        aliases={'right arrow':'arrowright','left arrow':'arrowleft','up arrow':'arrowup','down arrow':'arrowdown'}
        return self._register('key',aliases.get(str(key).lower(),str(key).lower()))
    def whenthisspriteclicked(self): return self._register('click')
    def whenspriteclicked(self,sprite_name=None): return self._register('click',owner=sprite_name)
    def whenstageclicked(self): return self._register('click',owner='Stage')
    def whenbroadcastreceived(self,message): return self._register('broadcast',message)
    def whenbackdropswitchesto(self,name): return self._register('backdrop',name)
    def whenstartasclone(self): return self._register('clone')
    def broadcast(self,message):
        _orbit_dispatch('broadcast',str(message))
        _sprite_wait(_events_asyncio.sleep(0))
    def broadcastandwait(self,message):
        async def wait():
            jobs=_orbit_dispatch('broadcast',str(message))
            if jobs: await _events_asyncio.gather(*jobs)
        _sprite_wait(wait())

event=_SpriteEvents()
_studio_scope['event']=event
_studio_module('event',{name:getattr(event,name) for name in dir(event) if not name.startswith('_')})

def _sprite_createclone(self, target='_myself_'):
    target=self.name if target in ('_myself_','myself') else str(target)
    state=_sprite_sync('sprite_clone',target)
    _sprites[state['n']]=state
    clone=Sprite(state['n'])
    _orbit_dispatch('clone',target=clone.name)
    _sprite_wait(_events_asyncio.sleep(0))
    return clone

def _sprite_deleteclone(self):
    name=self.name
    if not _sprites.get(name,{}).get('cloneOf'): return False
    deleted=_sprite_sync('sprite_delete_clone',name)
    _sprites.pop(name,None)
    if _orbit_context.get()==name: raise _CloneDeleted()
    return deleted

Sprite.createclone=_sprite_createclone
Sprite.create_clone=_sprite_createclone
Sprite.deleteclone=_sprite_deleteclone
Sprite.delete_this_clone=_sprite_deleteclone
Sprite.broadcast=lambda self,message:event.broadcast(message)
Sprite.broadcastandwait=lambda self,message:event.broadcastandwait(message)

def _orbit_before_file(filename):
    # Re-running one file replaces its callbacks; callbacks in other files remain.
    _orbit_handlers[:]=[h for h in _orbit_handlers if h['file']!=filename]

async def _orbit_finish_run(flag=False):
    if flag:
        jobs=_orbit_dispatch('flag',_studio_filename)
        if jobs: await _events_asyncio.gather(*jobs)
    # Let already queued broadcasts and clone-start scripts settle. Input handlers
    # remain registered after a run and are stopped by the editor's Stop action.
    if _orbit_tasks: await _events_asyncio.gather(*list(_orbit_tasks))

async def _orbit_run_files(entries):
    async def execute_one(entry):
        filename,code=entry
        _orbit_before_file(filename)
        scope=dict(_studio_scope)
        await _studio_execute(code,filename,scope)
        _studio_scope.update(scope)
        jobs=_orbit_dispatch('flag',filename)
        if jobs: await _events_asyncio.gather(*jobs)
    jobs=[_events_asyncio.create_task(execute_one(entry)) for entry in entries]
    try:
        await _events_asyncio.gather(*jobs)
    except BaseException:
        for job in jobs: job.cancel()
        await _events_asyncio.gather(*jobs,return_exceptions=True)
        raise
