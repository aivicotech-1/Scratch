const number=value=>({type:'number',defaultValue:value}),text=value=>({type:'string',defaultValue:value});
export const microAdvanced=[
 ['heading','compass heading °','reporter',{},'Compass heading'],
 ['magneticField','magnetic field [VALUE]','reporter',{VALUE:{...text('x'),menu:'axes'}},'Magnetic field x/y/z'],
 ['calibrate','calibrate compass','command',{},'Start compass calibration'],
 ['calibrationStatus','compass calibration status','reporter',{},'Read calibration status'],
 ['pinWrite','set micro:bit pin [PIN] to [VALUE]','command',{PIN:number(0),VALUE:number(1)},'Set digital pin P0–P16'],
 ['pinRead','micro:bit digital pin [PIN]','reporter',{PIN:number(0)},'Read digital pin'],
 ['pinAnalogRead','micro:bit analog pin [PIN] (0–255)','reporter',{PIN:number(0)},'Read analog pin (0–255)'],
 ['pinPWM','micro:bit PWM pin [PIN] value [VALUE] period [PERIOD] µs','command',{PIN:number(0),VALUE:number(512),PERIOD:number(20000)},'Set PWM pin'],
 ['uartListen','start Bluetooth UART listening','command',{},'Start UART listening'],
 ['uartSend','send UART text [VALUE]','command',{VALUE:text('Hello\n')},'Send UART text'],
 ['uartRead','read received UART text','reporter',{},'Read received UART text'],
 ['listenEvents','listen for micro:bit events type [TYPE] value [VALUE]','command',{TYPE:number(0),VALUE:number(0)},'Listen for events (0 = any)'],
 ['sendEvent','send micro:bit event type [TYPE] value [VALUE]','command',{TYPE:number(1000),VALUE:number(1)},'Send event'],
 ['readEvents','read received micro:bit events','reporter',{},'Read received events'],
 ['eventRequirements','micro:bit requested event types','reporter',{},'Read requested event types'],
 ['scrollDelay','set LED scroll delay [VALUE] ms','command',{VALUE:number(120)},'Set LED scroll delay'],
 ['sensorPeriod','set [SENSOR] period [VALUE] ms','command',{SENSOR:{...text('acceleration'),menu:'sensors'},VALUE:number(160)},'Set sensor reporting period'],
 ['deviceInfo','micro:bit [VALUE] information','reporter',{VALUE:{...text('model'),menu:'information'}},'Read model / firmware / manufacturer']
];
