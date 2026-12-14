// Blocks Orbit USB Live Control for ESP32 development modules.
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "driver/adc.h"
#include "driver/ledc.h"
#include "driver/uart.h"
#include "esp_log.h"
#if CONFIG_IDF_TARGET_ESP32C3 || CONFIG_IDF_TARGET_ESP32S3
#include "driver/usb_serial_jtag.h"
#define NATIVE_USB 1
#endif
#include "live-protocol.h"

static uint8_t channels[PINS], tx[512];
static bool allocated[LEDC_CHANNEL_MAX];
static int used;
static void emit(uint8_t b) {
    if (used<sizeof(tx)) tx[used++]=b;
}
static bool canOutput(int pin) { return GPIO_IS_VALID_OUTPUT_GPIO(pin); }
static bool configure(int pin,int mode) {
    if (channels[pin]) {
        int ch=channels[pin]-1;
        ledc_stop(LEDC_LOW_SPEED_MODE,ch,0);
        allocated[ch]=false;
        channels[pin]=0;
    }
    gpio_reset_pin(pin);
    if (canOutput(pin)) gpio_set_pull_mode(pin,GPIO_FLOATING);
    if (mode==UNUSED_PIN) return true;
    if (mode==INPUT_PIN) return gpio_set_direction(pin,GPIO_MODE_INPUT)==ESP_OK;
    if (mode==OUTPUT_PIN) {
        gpio_set_level(pin,0);
        return gpio_set_direction(pin,GPIO_MODE_OUTPUT)==ESP_OK;
    }
    if (mode==ANALOG_PIN)
        return adc1_config_channel_atten(analogChannel(pin),ADC_ATTEN_DB_12)==ESP_OK;
    for (int ch=0; ch<LEDC_CHANNEL_MAX; ch++) {
        if (allocated[ch]) continue;
        ledc_channel_config_t cfg={
            .gpio_num=pin, .speed_mode=LEDC_LOW_SPEED_MODE, .channel=ch,
            .timer_sel=mode==SERVO_PIN ? LEDC_TIMER_1 : LEDC_TIMER_0, .duty=0
        };
        if (ledc_channel_config(&cfg)!=ESP_OK) return false;
        allocated[ch]=true;
        channels[pin]=ch+1;
        return true;
    }
    return false;
}
static void output(int pin,int mode,int value) {
    if (mode==OUTPUT_PIN) gpio_set_level(pin,value);
    else if (channels[pin]) {
        int duty=mode==SERVO_PIN ? (544+value*1856/180)*16384/20000 : (value==255 ? 256 : value);
        ledc_set_duty(LEDC_LOW_SPEED_MODE,channels[pin]-1,duty);
        ledc_update_duty(LEDC_LOW_SPEED_MODE,channels[pin]-1);
    }
}
static int sample(int pin,int mode) {
    if (mode==INPUT_PIN) return gpio_get_level(pin);
    int value=adc1_get_raw(analogChannel(pin));
    return value<0 ? 0 : value;
}
static void flush(bool usb) {
    if (!used) return;
#if NATIVE_USB
    if (usb) usb_serial_jtag_write_bytes(tx,used,pdMS_TO_TICKS(100));
    else
#endif
        uart_write_bytes(UART_NUM_0,tx,used);
    used=0;
}
static bool native;
static void input(uint8_t *data,int len,bool usb) {
    for (int i=0; i<len; i++) {
        // Take over from the other connector only on a new handshake.
        if (native!=usb) {
            if (data[i]!=0xf9) continue;
            resetLive();
            native=usb;
        }
        receiveByte(data[i]);
        flush(usb);
    }
}
void app_main(void) {
    esp_log_level_set("*",ESP_LOG_NONE);
    for (int p=0; p<PINS; p++) modes[p]=UNUSED_PIN;
    ESP_ERROR_CHECK(uart_driver_install(UART_NUM_0,1024,1024,0,NULL,0));
    ESP_ERROR_CHECK(uart_set_baudrate(UART_NUM_0,115200));
#if NATIVE_USB
    usb_serial_jtag_driver_config_t usb=USB_SERIAL_JTAG_DRIVER_CONFIG_DEFAULT();
    usb.tx_buffer_size=1024;
    bool available=usb_serial_jtag_driver_install(&usb)==ESP_OK;
#endif
    ESP_ERROR_CHECK(adc1_config_width(ADC_WIDTH_BIT_12));
    ledc_timer_config_t timer={
        .speed_mode=LEDC_LOW_SPEED_MODE, .timer_num=LEDC_TIMER_0,
        .duty_resolution=LEDC_TIMER_8_BIT, .freq_hz=1000, .clk_cfg=LEDC_AUTO_CLK
    };
    ESP_ERROR_CHECK(ledc_timer_config(&timer));
    timer.timer_num=LEDC_TIMER_1;
    timer.duty_resolution=LEDC_TIMER_14_BIT;
    timer.freq_hz=50;
    ESP_ERROR_CHECK(ledc_timer_config(&timer));
    uint8_t bytes[128];
    TickType_t last=xTaskGetTickCount();
    while (true) {
        input(bytes,uart_read_bytes(UART_NUM_0,bytes,sizeof(bytes),0),false);
#if NATIVE_USB
        if (available) input(bytes,usb_serial_jtag_read_bytes(bytes,sizeof(bytes),0),true);
#endif
        TickType_t now=xTaskGetTickCount();
        if (now-last>=pdMS_TO_TICKS(20)) {
            pollInputs();
            flush(native);
            last=now;
        }
        vTaskDelay(1);
    }
}
