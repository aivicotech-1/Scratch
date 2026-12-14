// Blocks Orbit USB Live Control. The subset of Firmata used by firmata.js.
// This file has no ESP-IDF dependencies so the parser can run in simulation.
#include <stdint.h>
#include <stdbool.h>

#if CONFIG_IDF_TARGET_ESP32C3
#define PINS 22
static bool usable(int p) { return p <= 10; }
static int analogChannel(int p) { return p <= 4 ? p : 127; }
#elif CONFIG_IDF_TARGET_ESP32S3
#define PINS 49
static bool usable(int p) {
    return p <= 18 || p == 21 || (p >= 38 && p <= 42) || p == 45 || p == 47 || p == 48;
}
static int analogChannel(int p) { return p >= 1 && p <= 10 ? p - 1 : 127; }
#elif CONFIG_IDF_TARGET_ESP32
#define PINS 40
static bool usable(int p) {
    return p == 0 || p == 2 || p == 4 || p == 5 || (p >= 12 && p <= 15)
        || p == 18 || p == 19 || (p >= 21 && p <= 23) || (p >= 25 && p <= 27)
        || (p >= 32 && p <= 36) || p == 39;
}
static int analogChannel(int p) {
    if (p == 36) return 0;
    if (p == 39) return 3;
    return p >= 32 && p <= 35 ? p - 28 : 127;
}
#else
#error Unsupported board
#endif

enum { INPUT_PIN, OUTPUT_PIN, ANALOG_PIN, PWM_PIN, SERVO_PIN, UNUSED_PIN };
static void emit(uint8_t b);
static bool canOutput(int pin);
static bool configure(int pin, int mode);
static void output(int pin, int mode, int value);
static int sample(int pin, int mode);
static uint8_t modes[PINS], command, args[5], count;
static bool analogReports[16], digitalReports[16];

static void resetLive(void) {
    for (int p=0; p<PINS; p++) {
        if (usable(p) && modes[p]!=UNUSED_PIN) configure(p, UNUSED_PIN);
        modes[p]=UNUSED_PIN;
    }
    for (int i=0; i<16; i++) analogReports[i]=digitalReports[i]=false;
    command=count=0;
}
static void report(int cmd,int value) {
    emit(cmd); emit(value & 127); emit((value >> 7) & 127);
}
static void pollInputs(void) {
    for (int port=0; port<(PINS+7)/8; port++) {
        int bits=0;
        for (int p=8*port; p<8*port+8 && p<PINS; p++) {
            if (modes[p]==ANALOG_PIN) {
                int ch=analogChannel(p);
                if (ch<16 && analogReports[ch]) report(0xe0|ch,sample(p,ANALOG_PIN));
            } else if (digitalReports[port] && modes[p]==INPUT_PIN && sample(p,INPUT_PIN))
                bits |= 1 << (p&7);
        }
        if (digitalReports[port]) report(0x90|port,bits);
    }
}
static void sysex(void) {
    if (count==1 && (args[0]==0x6b || args[0]==0x69)) {
        emit(0xf0); emit(args[0]+1);
        for (int p=0; p<PINS; p++) {
            int ch=analogChannel(p);
            if (args[0]==0x69) { emit(ch); continue; }
            if (usable(p)) {
                emit(INPUT_PIN); emit(1);
                if (canOutput(p)) {
                    emit(OUTPUT_PIN); emit(1); emit(PWM_PIN); emit(8); emit(SERVO_PIN); emit(14);
                }
                if (ch<16) { emit(ANALOG_PIN); emit(12); }
            }
            emit(127);
        }
        emit(0xf7);
    } else if ((count==3 || count==4) && args[0]==0x6f && args[1]<PINS) {
        int pin=args[1], value=args[2]+(count==4 ? args[3]<<7 : 0);
        if ((modes[pin]==PWM_PIN && value<=255) || (modes[pin]==SERVO_PIN && value<=180))
            output(pin,modes[pin],value);
    }
}
static void receiveByte(uint8_t b) {
    if (b>=128) {
        if (b==0xf7 && command==0xf0) sysex();
        count=command=0;
        if (b==0xff) resetLive();
        else if (b==0xf9) { emit(0xf9); emit(2); emit(5); }
        else if (b==0xf0 || b==0xf4 || (b&0xf0)==0x90 || (b&0xe0)==0xc0) command=b;
        return;
    }
    if (!command) return;
    if (count>=sizeof(args)) { command=0; return; }
    args[count++]=b;
    int port=command&15;
    if ((command&0xf0)==0xc0) analogReports[port]=b==1;
    else if ((command&0xf0)==0xd0) digitalReports[port]=b==1;
    else if (command==0xf0 || count<2) return;
    else if (command==0xf4) {
        int p=args[0];
        if (p<PINS && usable(p) && b<UNUSED_PIN && modes[p]!=b &&
            (b==INPUT_PIN || (b==ANALOG_PIN ? analogChannel(p)<16 : canOutput(p)))) {
            modes[p]=configure(p,b) ? b : UNUSED_PIN;
        }
    } else {
        int bits=args[0] | (b<<7);
        for (int p=port*8; p<port*8+8 && p<PINS; p++)
            if (modes[p]==OUTPUT_PIN) output(p,OUTPUT_PIN,(bits>>(p&7))&1);
    }
    command=count=0;
}
