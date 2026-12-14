// Calibration is applied to live commands in the browser. It never writes device settings.
export const defaults = {
 reverseDrive:false, reverseTurns:false,
 servoPin:9, servoMin:0, servoCenter:90, servoMax:180, servoReverse:false
};

export function validateCalibration(prefs) {
 const {servoPin,servoMin,servoCenter,servoMax}=prefs;
 if(!Number.isInteger(servoPin)||servoPin<0||servoPin>127)
  throw Error('Choose a servo pin from 0 to 127.');
 if(![servoMin,servoCenter,servoMax].every(Number.isInteger)||
    servoMin<0||servoMin>=servoCenter||servoCenter>=servoMax||servoMax>180)
  throw Error('Use whole degrees from 0 to 180 with minimum below center and center below maximum.');
}

export function calibration(data) {
 const result={...defaults};
 if(!data)return result;
 for(const key of Object.keys(defaults)){
  if(typeof data[key]===typeof defaults[key])result[key]=data[key];
 }
 validateCalibration(result);
 return result;
}

export function servoAngle(angle,settings) {
 const n=Number(angle);
 if(angle==null||String(angle).trim()===''||!Number.isFinite(n)||n<0||n>180)
  throw Error('Use a servo angle from 0 to 180 degrees.');
 const {servoMin,servoCenter,servoMax,servoReverse}=settings;
 const offset=((servoReverse?180-n:n)-90)/90;
 return Math.round(servoCenter+offset*(offset<0?servoCenter-servoMin:servoMax-servoCenter));
}

// The two protocols number left and right differently. Swap within the
// original pair so each protocol retains its own wire format.
export function driveDirection(code,settings) {
 if(code===1||code===2)return settings.reverseDrive?3-code:code;
 if(code===3||code===4)return settings.reverseTurns?7-code:code;
 throw Error('Choose a valid drive direction.');
}
