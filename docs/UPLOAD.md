# Blocks Orbit · Upload mode and firmware

Open **Board**, select the board, and choose **Upload mode** or **Firmware**. If the board is already selected, use the gear next to its name. On a narrow screen, look in **•••**. Stop your project and disconnect live control or the serial monitor before uploading.

**Back up your board first.** An upload replaces the existing program. Flashing firmware can erase other files. Disconnect external actuators before testing a new program. A successful build checks the source only. Verify the behavior on the actual board.

## Install USB Live Control

Use desktop Chrome or Edge on HTTPS or localhost. The website supplies the firmware. No terminal, helper, project or compiler is needed.

1. Plug in a USB data cable. Select **Board → Arduino** or **Board → ESP32**. Open the gear next to the board and choose **Firmware**.
2. Select the exact model, including the bootloader choice for a classic Nano. Click **Choose Arduino USB** or **Choose ESP32 USB** and pick the matching port.
3. After backing up the board, confirm replacement and click **Install firmware**. Leave the cable connected. The browser checks the download hash, verifies the write and asks the board for its protocol version, pin capabilities and analog mapping.
4. When **Live Control connected** appears, close the panel and run a project with the green flag. If the USB port changes during restart, reconnect the cable and choose **Live control → Connect USB**. Subsequent sessions only need Connect USB while this firmware remains installed.

**Arduino** uses StandardFirmata 2.5.9 at 57600 baud on Uno R3 and classic Nano with ATmega328P, and Mega 2560. The [source and credits](../web/boards/live/arduino-source.zip) include rebuild instructions and the library licenses. Developers with the local Arduino CLI cache can regenerate the images and archive using `node scripts/build-live-avr.cjs`.

**ESP32** uses Blocks Orbit USB firmware at 115200 baud for ESP32, C3 and S3. The [flash requirements](#esp32) below apply. Installing replaces the bootloader, partition layout and application where they differ. Stored data can be lost. This firmware handles digital I/O, 12-bit ADC1 input, 8-bit PWM, servo angles and reset. PWM and servos share six channels on C3 and eight on ESP32 and S3. Check **Supported pins and connection details** for available pins. Use a separate compatible firmware for Wi-Fi, SPI or I²C.

**Upload mode** replaces Live Control with your standalone program. Repeat the firmware steps when you want to run live blocks again.

## Upload directly from the browser

For **Arduino Uno R3, classic Nano, Mega 2560, ESP32, ESP32-C3 and ESP32-S3**, select the board in Junior, join your blocks and click **Upload code** beside **Connect**. In other editors, open **Upload mode** in Board settings. Use desktop Chrome or Edge on HTTPS or localhost. This path needs no compiler installation, terminal, helper URL or cloud project transfer.

1. Match the model to the label on the board. Select the old bootloader option only for a classic Nano that uses it. Keep **Current project** selected or try the blink example.
2. Plug in a USB data cable. Click **Choose Arduino USB** or **Choose ESP32 USB** and pick the correct port. Uploading does not require live control. If it is active, choose **End live control and continue**.
3. Back up the board before confirming replacement. Click **Upload code** and keep USB attached until verification finishes. A failed transfer may already have changed the old program.
4. The board starts the new program after the bootloader exits. Uploading replaces live-control firmware. Returning to live control requires compatible Firmata.

### Arduino

The browser generates native code locally for 16 MHz ATmega328P and ATmega2560 boards. The sketch preview is an equivalent Arduino IDE example. Digital outputs, hardware PWM, waits, repeat and forever are supported. Direct servo output uses pins 9 and 10 on Uno and Nano, or 2, 3, 5–8, 11, 12 and 44–46 on Mega. Use separate timers for PWM and servos. The uploader checks the chip signature before writing and reads every page back. Only recognized USB adapters are offered. Uno R4, Nano Every and Mega 1280 are excluded.

### ESP32

Use an unprotected ESP32, ESP32-C3 or ESP32-S3 development module with at least 4 MB of standard SPI flash. Octal flash, secure boot and encrypted boards are unsupported. **The first upload installs a bootloader, a new partition table, the Blocks Orbit runner and your program. Existing firmware and saved data can be lost.** The browser checks the selected chip, board protection and flash capacity before writing. It verifies packaged images using SHA-256, skips unchanged regions and checks each written region using the device's flash digest. Later projects normally update one 4 KiB program sector.

Supported blocks include digital output, 8-bit PWM, waits, repeat and forever. Select a safe output pin on your module. The example uses GPIO 2, which may require an external LED. If the board does not enter download mode automatically, hold BOOT as the upload starts and release after connection. See [Espressif's boot mode guide](https://docs.espressif.com/projects/esptool/en/latest/esp32/advanced-topics/boot-mode-selection.html).

Development sources and build instructions are in [ESP32 browser assets](ESP32-BUILD.md).

Technical references include [Chrome Web Serial](https://developer.chrome.com/docs/capabilities/serial), [Arduino AVR board profiles](https://github.com/arduino/ArduinoCore-avr/blob/master/boards.txt), the [ATmega328P datasheet](https://ww1.microchip.com/downloads/en/DeviceDoc/Atmel-7810-Automotive-Microcontrollers-ATmega328P_Datasheet.pdf) and [STK500 protocol](https://ww1.microchip.com/downloads/en/AppNotes/doc2525.pdf).

## Advanced uploads and firmware

Choose **Advanced · Use local compiler** only for a custom firmware sketch or a local Arduino CLI build.

The helper runs on the computer with the USB cable. The website can stay on Vercel. No Arduino IDE or cloud compiler is required.

1. Install Node.js 22.12 or newer and Arduino CLI on your PATH. This checkout also detects an isolated CLI and data directory in `.cache/orbit-cli`. Never copy the cache into a published build.
2. If using a fresh Arduino CLI installation, run `arduino-cli core update-index`. For Uno R3, Mega 2560 or classic Nano, run `arduino-cli core install arduino:avr` and `arduino-cli lib install Firmata Servo`. For ESP32, C3 or S3 development modules, run `arduino-cli core install esp32:esp32`. Install only the core for the board you use.
3. Download the helper under **Set up the local helper** and extract the ZIP, or use the Blocks Orbit repository. Open a terminal in that folder. No npm dependencies are needed for the helper. Run the command shown in the board panel. For the local site use `npm run boards:upload`. For the deployed site use `npm run boards:upload -- --origin https://scratch-topaz-nine.vercel.app`.
4. Keep the terminal open. Paste its private URL into **Private helper URL**. Never share this URL. Allow local network access if prompted by the browser. Select your exact board, including the correct bootloader for a classic Nano.
5. Choose **Current project** or the blink example. Review the generated sketch and pin numbers. The ESP32 example uses GPIO 2, which may require an external LED and resistor. **Compile program** works without a board. Downloading the sketch saves a copy without flashing it.
6. Use **Find USB ports** and choose the port belonging to the board. Check the replacement confirmation and press **Upload program**. Keep USB connected until the helper finishes. Stop the helper with Ctrl+C when done.

For a local AVR build, use **Firmware → Advanced · Use local compiler → Compile firmware** with the installed StandardFirmata example. The advanced ESP32 build requires your own compatible Firmata sketch. Supply its path and matching profile when starting the helper, for example `npm run boards:upload -- --target esp32 --firmware "E:\MyFirmata\MyFirmata.ino"`. Profiles are `uno`, `nano`, `nanoOld`, `mega`, `esp32`, `c3` and `s3`. Supply a trusted local Arduino sketch whose main .ino name matches its directory. Check the required transport and baud rate. Firmware is sent only after a separate confirmation and **Upload firmware**.

The generic ESP32 profiles exclude unavailable outputs and pins commonly reserved for onboard memory. Check the exact module pinout before wiring outputs. See the GPIO guides for [ESP32](https://docs.espressif.com/projects/esp-idf/en/stable/esp32/api-reference/peripherals/gpio.html), [C3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32c3/api-reference/peripherals/gpio.html) and [S3](https://docs.espressif.com/projects/esp-idf/en/stable/esp32s3/api-reference/peripherals/gpio.html).

The helper listens only on loopback. Each session accepts one website origin and a random key. It regenerates the program from a limited list of typed operations. The browser cannot supply compiler flags, executable paths or firmware paths. Uploads require a current build for that model and a matching serial device from the USB scan. Builds expire after ten minutes and are consumed on an upload attempt. USB identifiers may be shared by multiple boards. Always confirm the actual model and port.

## micro:bit

- **Firmware** accepts an application HEX for the correct board version. Download a MicroPython HEX from the [micro:bit Python editor](https://python.microbit.org/). Select the file and use Chrome or Edge to choose the **MICROBIT** drive. Never select MAINTENANCE. If drive selection is unavailable, copy the HEX to MICROBIT manually. A valid checksum cannot establish the origin or device compatibility of a file. After copying, wait for the board to restart and check for FAIL.TXT.
- **Upload mode** uses browser USB serial with existing micro:bit MicroPython. Review or edit the program, confirm replacement, choose **Upload program** and select the micro:bit. The browser requests a backup download if main.py already exists, verifies a temporary copy, writes main.py and compares the bytes. Keep a separate backup in case the transfer is interrupted. Press the board's Reset button after verification. Use **Download main.py** to save just the source.
- Upload mode supports source up to 16 KiB, subject to available device space. The device must have room for a temporary copy. This feature does not update DAPLink interface firmware.

## Supported project subset

- **Blocks and Junior** use one green flag stack on the selected sprite or character. Use fixed values, waits, repeat loops and a final forever loop. Arduino supports digital, PWM and servo writes. ESP32 supports digital and PWM writes. micro:bit supports text, 5×5 LED images and clear display. Live calibration settings are not baked into generated programs.
- **Python Editor and Notebook** use the active file or the current notebook's code cells. For Arduino and ESP32, use simple assignments like `b = Arduino()` followed by literal `b.digital_write(13, 1)`, `b.pwm_write(3, 128)`, `b.servo_write(9, 90)` (AVR only) and `sleep(1)`. For micro:bit use native MicroPython or supported `orbit_boards` text, pattern and clear calls. Notebook outputs, desktop Python packages and stage objects stay on the computer.
- **Paint, ML and XR** offer example programs and the firmware panel. Their creative projects do not convert to standalone programs.
- **Quarky, Wizbot and Wizbot Maxx** retain live controls. Use the manufacturer’s firmware tool for the exact robot model. No generic AVR or ESP32 image is sent to these devices.

## Verification

With localhost running, use `node scripts/test-live-browser.cjs` for the firmware installer and automatic reconnection. With the AVR compiler cache and avr8js available, use `node --test scripts/test-live-simulator.cjs` for CPU simulation of the Uno, Nano and Mega images and the portable ESP32 protocol parser. These checks do not validate physical USB timing, real pins or peripheral wiring.

Run `npm run test:upload` to check program generation, serial transfers with a simulated device, and failure handling. For optional CPU simulation, install the test-only package with `npm install --prefix .cache/avr-emulator --ignore-scripts avr8js@0.21.0` and run `node --test scripts/test-avr-simulator.cjs`. With localhost running, run `node scripts/test-upload-browser.cjs --compile` to compile an Arduino sketch and StandardFirmata using Arduino CLI. The browser test always simulates USB device listing and writes.
