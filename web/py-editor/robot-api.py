"""Robot commands reuse Junior's validated live-mode protocol."""
if 'robots' in _studio_extension_ids:
    class _Robot:
        def command(self, operation, value='', **options):
            return _sprite_sync('robot_execute',self.board,self.prefix+operation,value,options)
        def runrobot(self, direction='FORWARD', speed=100):
            return _sprite_sync('robot_drive',self.board,str(direction).upper(),float(speed))
        def stoprobot(self): return self.command('stop')
        def sensors(self): return _sprite_sync('robot_sensors')
        def forward(self, amount=1): return self.command('forward',amount)
        def backward(self, amount=1): return self.command('back',amount)
        def left(self, amount=1): return self.command('left',amount)
        def right(self, amount=1): return self.command('right',amount)
        def setcolor(self, color='#ffffff'): return self.command('color',color)
    class Quarky(_Robot):
        board='quarky'
        prefix='q_'
        def showtext(self, text, color='#ffc800'): return self.command('text',str(text),color=color)
        def cleardisplay(self): return self.command('clear')
        def showmatrix(self, cells): return self.command('matrix',str(cells))
        def playemotion(self, emotion=1): return self.command('emotion',str(emotion))
        def playanimation(self, animation=1): return self.command('animation',str(animation))
        def playsound(self, sound): return self.command('sound',str(sound))
        def isbuttonpressed(self, button=1): return self.command('button',str(button))
        def istouched(self, pin=15): return self.command('touch',str(pin))
    class Wizbot(_Robot):
        board='wizbot'
        prefix='w_'
        def gridmode(self): return self.command('grid')
        def drawmode(self): return self.command('draw')
        def servo(self, angle=90): return self.command('servo',angle)
        def leftangle(self, angle=90): return self.command('angleleft',angle)
        def rightangle(self, angle=90): return self.command('angleright',angle)
        def ledsoff(self): return self.command('off')
        def calibrate(self): return self.command('calibrate')
        def isbuttonpressed(self, button=1): return self.command('button',str(button))
    _studio_scope.update(Quarky=Quarky,Wizbot=Wizbot)
    _studio_module('quarky',{'Quarky':Quarky})
    _studio_module('wizbot',{'Wizbot':Wizbot})
