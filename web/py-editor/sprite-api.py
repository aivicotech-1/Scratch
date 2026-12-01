"""Documented sprite names with backwards-compatible numeric properties."""
from pyodide.ffi import run_sync as _sprite_wait
import random as _sprite_random

class _SpriteNumber(float):
    def __call__(self): return float(self)

def _sprite_sync(action, *args):
    return _sprite_wait(_studio_bridge(action, *args))

class Sprite(Sprite):
    @property
    def name(self):
        target = _orbit_context.get() if '_orbit_context' in globals() else None
        if target and _sprites.get(target,{}).get('cloneOf') == self._base_name: return target
        return self._base_name
    @name.setter
    def name(self,value): self._base_name=value
    @property
    def _state(self):
        if self.name not in _sprites: raise RuntimeError('This clone has been deleted.')
        return _sprites[self.name]
    @_state.setter
    def _state(self,value): _sprites[self.name]=value

    def __init__(self, name):
        if name == "Stage" and name not in _sprites:
            _sprites[name] = {"n":"Stage","x":0,"y":0,"dir":90,"size":100,"cosI":0,"costumes":["Stage"]}
        super().__init__(name)

    @property
    def x(self): return _SpriteNumber(self._state['x'])
    @x.setter
    def x(self, value): self.gotoxy(value, self.y)
    @property
    def y(self): return _SpriteNumber(self._state['y'])
    @y.setter
    def y(self, value): self.gotoxy(self.x, value)
    @property
    def direction(self): return _SpriteNumber(self._state['dir'])
    @direction.setter
    def direction(self, value):
        self._state['dir'] = (float(value)+180) % 360-180
        _emit(self.name, 'turn', float(self.direction))
    def _target(self, target):
        if target == '_random_':
            return _sprite_random.randint(-240,240), _sprite_random.randint(-180,180)
        if target in ('_mouse_', 'mouse-pointer'):
            from js import studioInputState
            mouse = json.loads(str(studioInputState))
            return mouse.get('mouseX',0), mouse.get('mouseY',0)
        if target in _sprites:
            return _sprites[target]['x'], _sprites[target]['y']
        raise ValueError('Unknown movement target: '+str(target))
    def gotoxy(self, x=0, y=0):
        self._state['x'],self._state['y'] = float(x),float(y)
        _emit(self.name,'goto',float(x),float(y))
    def goto(self, moveto='_random_', y=None, **kwargs):
        if 'x' in kwargs: moveto=kwargs['x']
        if y is not None: return self.gotoxy(moveto,y)
        self.gotoxy(*self._target(moveto))
    def move(self, steps=10):
        angle=math.radians(self.direction)
        self.gotoxy(self.x+float(steps)*math.sin(angle),self.y+float(steps)*math.cos(angle))
    def right(self, angle=15): self.direction+=float(angle)
    def left(self, angle=15): self.direction-=float(angle)
    def turn(self, degrees=15): self.right(degrees)
    def setdirection(self, angle=90): self.direction=angle
    def pointto(self, target='_mouse_'):
        tx,ty=self._target(target)
        self.direction=math.degrees(math.atan2(tx-self.x,ty-self.y))
    def changex(self, delta_x=10): self.x+=float(delta_x)
    def changey(self, delta_y=10): self.y+=float(delta_y)
    def setx(self, x=0): self.x=x
    def sety(self, y=0): self.y=y
    def setrotationstyle(self, rotation_style='left-right'):
        if rotation_style not in ('left-right','all around',"don't rotate"): raise ValueError('Unknown rotation style.')
        _emit(self.name,'rotation_style',rotation_style)
    def _edges(self):
        w,h=_sprite_sync('sprite_dimensions',self.name)
        return max(0,240-w/2),max(0,180-h/2)
    def touching_edge(self):
        return _sprite_sync('sprite_touching',self.name,'_edge_')
    def bounceonedge(self):
        ex,ey=self._edges()
        if abs(self.x)>=ex: self.direction=-self.direction
        if abs(self.y)>=ey: self.direction=180-self.direction
        self.gotoxy(max(-ex,min(ex,self.x)),max(-ey,min(ey,self.y)))
    bounce_on_edge=bounceonedge
    def say(self, message='Hello!', time=0, **kwargs):
        duration=max(0,float(kwargs.get('seconds',time) or 0))
        _emit(self.name,'speech',str(message),False)
        if duration:
            _sprite_wait(__import__('asyncio').sleep(duration))
            _emit(self.name,'speech','',False)
    def think(self, message='Hello!', time=0):
        _emit(self.name,'speech',str(message),True)
        if time:
            _sprite_wait(__import__('asyncio').sleep(max(0,float(time))))
            _emit(self.name,'speech','',True)
    def setsize(self, percentage=100):
        self._state['size']=max(0,min(100000,float(percentage)))
        _emit(self.name,'size',self._state['size'])
    set_size=setsize
    def changesize(self, percentage=10): self.setsize(self.size()+float(percentage))
    def size(self): return self._state.get('size',100)
    def switchcostume(self, costume_name):
        names=self._state.get('costumes',[])
        if isinstance(costume_name,str):
            if costume_name not in names: raise ValueError('Unknown costume: '+costume_name)
            index=names.index(costume_name)
        else: index=(int(costume_name)-1)%len(names)
        self._state['cosI']=index
        _emit(self.name,'costume_index',index)
    def nextcostume(self):
        self._state['cosI']=(self._state.get('cosI',0)+1)%len(self._state['costumes'])
        _emit(self.name,'costume_index',self._state['cosI'])
    next_costume=nextcostume
    def costume(self, result_type='number'):
        index=self._state.get('cosI',0)
        return self._state['costumes'][index] if result_type=='name' else index+1
    def switchbackdrop(self, backdrop_name): _sprite_sync('sprite_backdrop',str(backdrop_name))
    def nextbackdrop(self): _sprite_sync('sprite_backdrop',None)
    def backdrop(self, result_type='number'): return _sprite_sync('sprite_backdrop_value',result_type)
    def seteffect(self, effect_name='COLOR', effect_value=25):
        effect_name=effect_name.lower()
        if effect_name not in ('color','brightness','ghost','fisheye','whirl','pixelate','mosaic'):
            raise ValueError('Unknown graphic effect: '+effect_name)
        effects=self._state.setdefault('effects',{})
        value=float(effect_value)
        if not math.isfinite(value): raise ValueError('Effect value must be finite.')
        effects[effect_name]=value
        _emit(self.name,'effects',effects)
    def changeeffect(self, effect_name='COLOR', effect_value=25):
        self.seteffect(effect_name,self._state.get('effects',{}).get(effect_name.lower(),0)+float(effect_value))
    def cleareffects(self):
        self._state['effects']={}
        _emit(self.name,'effects',{})
    def gotolayer(self, position='front', layer_number=1, **kwargs):
        _emit(self.name,'layer',kwargs.get('postition',position),int(layer_number),False)
    def changelayer(self, position='forward', layer_number=1, **kwargs):
        _emit(self.name,'layer',kwargs.get('postition',position),int(layer_number),True)
    def playsound(self, sound_name): _emit(self.name,'sound_start',str(sound_name))
    def playsounduntildone(self, sound_name): return _sprite_sync('sprite_sound',self.name,str(sound_name))
    def stopallsounds(self): _emit(self.name,'sound_stop')
    def setvolume(self, volume=100): _sprite_sync('sprite_volume',max(0,min(100,float(volume))))
    def changevolume(self, volume=10): self.setvolume(self.volume()+float(volume))
    def volume(self): return _sprite_sync('sprite_volume',None)
    def distance(self, object_name='_mouse_'):
        tx,ty=self._target(object_name)
        return math.hypot(tx-self.x,ty-self.y)

    def _input_state(self):
        from js import studioInputState
        return json.loads(str(studioInputState))
    def iskeypressed(self, key='space'):
        aliases={'right arrow':'arrowright','left arrow':'arrowleft','up arrow':'arrowup','down arrow':'arrowdown'}
        keys=self._input_state().get('keys',[])
        return bool(keys) if key=='any' else aliases.get(str(key).lower(),str(key).lower()) in keys
    def mousex(self): return self._input_state().get('mouseX',0)
    def mousey(self): return self._input_state().get('mouseY',0)
    def ismousedown(self): return self._input_state().get('mouseDown',False)
    def input(self, question='What is your name?'):
        from js import studioInput
        self._state['answer']=str(_sprite_wait(studioInput(str(question))))
        return self.answer()
    def answer(self): return self._state.get('answer','')
    def timer(self): return time.monotonic()-self._state.setdefault('timer',time.monotonic())
    def resettimer(self): self._state['timer']=time.monotonic()
    def istouching(self, object_name='_edge_'):
        if object_name=='_edge_': return self.touching_edge()
        return _sprite_sync('sprite_touching',self.name,object_name)

_studio_scope['Sprite']=Sprite
