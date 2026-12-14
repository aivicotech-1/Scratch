#include <avr/io.h>
#include "live-protocol.h"
static void emit(uint8_t b) { GPIOR2=b; }
static bool canOutput(int pin) { return PINS!=40 || pin<34; }
static bool configure(int pin,int mode) { return true; }
static void output(int pin,int mode,int value) {
    _SFR_MEM8(0x40)=pin;
    _SFR_MEM8(0x41)=mode;
    _SFR_MEM8(0x42)=value;
}
static int sample(int pin,int mode) { return mode==INPUT_PIN ? 1 : 3456; }
int main(void) {
    resetLive();
    while (1) {
        if (!GPIOR0) continue;
        receiveByte(GPIOR1);
        pollInputs();
        GPIOR0=0;
    }
}
