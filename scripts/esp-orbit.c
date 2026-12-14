// Blocks Orbit standalone ESP-IDF runtime. Built once per chip for the website.
// A separate, checksummed data partition holds bounded, fixed-width instructions.
#include <stdint.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_partition.h"
#include "driver/gpio.h"
#include "driver/ledc.h"

typedef struct __attribute__((packed)) { uint8_t op,pin; uint32_t value; } Step;
typedef struct __attribute__((packed)) {
    uint32_t magic, count, hash;
    Step code[512];
} Program;
static Program program;
static uint8_t channels[64];
static uint8_t nextChannel;

static void output(Step s) {
    if (s.pin >= sizeof(channels) || !GPIO_IS_VALID_OUTPUT_GPIO(s.pin)) return;
    if (s.op==1) {
        if (channels[s.pin]) ledc_stop(LEDC_LOW_SPEED_MODE,channels[s.pin]-1,0);
        gpio_reset_pin(s.pin);
        gpio_set_direction(s.pin, GPIO_MODE_OUTPUT);
        gpio_set_level(s.pin, s.value!=0);
    } else {
        if (!channels[s.pin]) {
            if (nextChannel >= LEDC_CHANNEL_MAX) return;
            channels[s.pin]=++nextChannel;
        }
        ledc_channel_config_t channel={
            .gpio_num=s.pin, .speed_mode=LEDC_LOW_SPEED_MODE,
            .channel=channels[s.pin]-1, .timer_sel=LEDC_TIMER_0,
            .duty=s.value==255?256:s.value
        };
        ledc_channel_config(&channel);
    }
}

void app_main(void) {
    const esp_partition_t *part=esp_partition_find_first(ESP_PARTITION_TYPE_DATA,0x40,"orbit");
    if (!part || esp_partition_read(part,0,&program,sizeof(program))!=ESP_OK) return;
    if (program.magic!=0x314f4242 || !program.count || program.count>512) return;
    uint32_t hash=2166136261u;
    for (unsigned i=0;i<program.count*sizeof(Step);i++)
        hash=(hash ^ ((uint8_t *)program.code)[i])*16777619u;
    if (hash!=program.hash) return;
    ledc_timer_config_t timer={.speed_mode=LEDC_LOW_SPEED_MODE,.duty_resolution=LEDC_TIMER_8_BIT,
        .timer_num=LEDC_TIMER_0,.freq_hz=1000,.clk_cfg=LEDC_AUTO_CLK};
    if (ledc_timer_config(&timer)!=ESP_OK) return;
    struct {uint32_t start,remaining;} loop[8];
    unsigned depth=0,pc=0,budget=0;
    while (pc<program.count) {
        const Step s=program.code[pc++];
        if (++budget==256) {vTaskDelay(1);budget=0;}
        switch(s.op) {
        case 1: case 2: output(s);break;
        case 3: if (s.value) vTaskDelay(pdMS_TO_TICKS(s.value));break;
        case 4:
            if (depth>=8) return;
            loop[depth].start=pc;
            loop[depth++].remaining=s.value;
            break;
        case 5:
            if (!depth) return;
            if (!loop[depth-1].remaining) { vTaskDelay(1);pc=loop[depth-1].start; }
            else if (--loop[depth-1].remaining) pc=loop[depth-1].start;
            else depth--;
            break;
        default: return;
        }
    }
}
