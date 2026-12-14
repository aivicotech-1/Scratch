# ESP32 browser assets

Students use the website and a USB cable. Only developers refreshing the checked-in files need these steps. Vercel copies the files from web/boards/esp without installing the device SDK. Run commands from the repository root on Windows, using a project-local temporary directory.

## Runtime

- Source is [scripts/esp-orbit.c](../scripts/esp-orbit.c). It uses the ESP-IDF 4.4.7 SDK distributed with Arduino-ESP32 2.0.17. The build uses Espressif's drivers and FreeRTOS directly. No uploaded sketch, user text or arbitrary source is passed to a host compiler by the browser.
- [Espressif package index](https://espressif.github.io/arduino-esp32/package_esp32_index.json) supplies the 2.0.17 platform ZIP and its matching Windows compiler and esptool_py packages. Verify the SHA-256 of each archive from the package index before unpacking under `.cache/esp-dev`. Use `core/esp32-2.0.17`, `xtensa-esp32-elf-gcc/xtensa-esp32-elf`, `xtensa-esp32s3-elf-gcc/xtensa-esp32s3-elf`, `riscv32-esp-elf-gcc/riscv32-esp-elf` and `esptool_py/esptool` as the extracted paths.
- Run `node scripts/build-esp-runtime.cjs`. Then run `node scripts/build-esp-runtime.cjs --live` for the USB Live Control applications. Keep all ten .bin files and images.mjs together. The image manifest contains SHA-256 hashes. Check the app headers and partition sizes. The bootloader is DIO 40 MHz on ESP32 and C3, DIO 80 MHz on S3. These profiles target standard SPI flash.
- Factory app at 0x10000, partition table at 0x8000, Blocks Orbit program at 0x90000. Bootloader at 0x1000 on ESP32 or 0 on C3/S3. The program sector uses a little-endian magic, instruction count and FNV-1a checksum followed by fixed six-byte records (opcode, pin, 32-bit value). Each repeat/forever emits a loop start and end. The app rejects truncated or damaged programs and bounds loop depth.

## USB Live Control

[scripts/esp-live.c](../scripts/esp-live.c) handles UART0 and the native USB Serial/JTAG interface on C3 and S3. [scripts/live-protocol.h](../scripts/live-protocol.h) implements the Firmata messages used for digital, analog, PWM and servo blocks. Live firmware uses the same factory partition and ignores the standalone program sector. The installer verifies the application before reconnecting at 115200 baud.

## Browser transport

Run `npm install --prefix .cache/esp-bundle --no-audit --no-fund --ignore-scripts esptool-js@0.7.1 esbuild@0.28.2 @noble/hashes@2.5.0` then `node scripts/bundle-esp.cjs`. Keep esptool.mjs and the included [third-party notices](../web/boards/esp/THIRD-PARTY.txt) together. The browser loads this module on demand. The installer uses the [Espressif Web Serial library](https://github.com/espressif/esptool-js) and checks the real chip identity before writing any page.

## Testing

Run `npm run test:upload` and, with the server running, `node scripts/test-upload-browser.cjs`. These tests emulate serial devices, including the ESP32 ROM, flasher replies, decompression, digest and disconnect paths. They do not access physical devices. Confirm boot and GPIO behavior separately on each physical board.
