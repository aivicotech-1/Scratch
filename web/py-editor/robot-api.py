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
    class Arduino:
        board='arduino'
        def _command(self, operation, **args):
            return _sprite_sync('board_execute', self.board, operation, args)
        def digital_write(self, pin, value): return self._command('digitalWrite', PIN=pin, VALUE=value)
        def digital_read(self, pin): return self._command('digitalRead', PIN=pin)
        def analog_read(self, channel): return self._command('analogRead', PIN=channel)
        def pwm_write(self, pin, value): return self._command('pwmWrite', PIN=pin, VALUE=value)
        def servo_write(self, pin, angle): return self._command('servoWrite', PIN=pin, VALUE=angle)
        def i2c_write(self, address, data): return self._command('i2cWrite', ADDRESS=address, DATA=list(data))
        def i2c_read(self, address, register=-1, count=1): return self._command('i2cRead', ADDRESS=address, REGISTER=register, COUNT=count)
        def spi_transfer(self, cs_pin, data, speed=1000000, mode=0): return self._command('spiTransfer', PIN=cs_pin, DATA=list(data), SPEED=speed, MODE=mode)
        def stop(self): return self._command('stop')
    class ESP32(Arduino):
        board='esp32'
    class Microbit:
        def _command(self, operation, value='', **args):
            return _sprite_sync('board_execute','microbit',operation,dict(VALUE=value, **args))
        def show_text(self, text): return self._command('text',str(text))
        def show_pattern(self, pattern): return self._command('matrix',str(pattern))
        def button_pressed(self, button='A'): return self._command('button',str(button).upper())
        def acceleration(self, axis='x'): return self._command('acceleration',str(axis).lower())
        def temperature(self): return self._command('temperature')
        def clear(self): return self._command('stop')
        def heading(self): return self._command('heading')
        def magnetic_field(self, axis='x'): return self._command('magneticField',str(axis).lower())
        def calibrate_compass(self): return self._command('calibrate')
        def calibration_status(self): return self._command('calibrationStatus')
        def digital_write(self, pin, value): return self._command('pinWrite',value,PIN=pin)
        def digital_read(self, pin): return self._command('pinRead',PIN=pin)
        def analog_read(self, pin): return self._command('pinAnalogRead',PIN=pin)
        def pwm_write(self, pin, value, period=20000): return self._command('pinPWM',value,PIN=pin,PERIOD=period)
        def uart_listen(self): return self._command('uartListen')
        def uart_send(self, text): return self._command('uartSend',str(text))
        def uart_read(self): return self._command('uartRead')
        def listen_events(self, event_type=0, value=0): return self._command('listenEvents',value,TYPE=event_type)
        def send_event(self, event_type, value): return self._command('sendEvent',value,TYPE=event_type)
        def read_events(self): return self._command('readEvents')
        def event_requirements(self): return self._command('eventRequirements')
        def scroll_delay(self, milliseconds): return self._command('scrollDelay',milliseconds)
        def sensor_period(self, sensor, milliseconds): return self._command('sensorPeriod',milliseconds,SENSOR=sensor)
        def device_info(self, field='model'): return self._command('deviceInfo',field)
    class WizbotMaxx(Wizbot):
        pass
    def board_status(): return _sprite_sync('board_status')
    _studio_scope.update(Arduino=Arduino,ESP32=ESP32,Microbit=Microbit,WizbotMaxx=WizbotMaxx,board_status=board_status)
    _studio_module('orbit_boards',{'Arduino':Arduino,'ESP32':ESP32,'Microbit':Microbit,'Quarky':Quarky,'Wizbot':Wizbot,'WizbotMaxx':WizbotMaxx,'board_status':board_status})
