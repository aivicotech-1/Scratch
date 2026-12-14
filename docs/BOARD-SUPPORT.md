# Boards in Blocks Orbit

## Available boards

| Board | Connection | Implemented controls |
| --- | --- | --- |
| Quarky | USB or Bluetooth | Existing movement, stop, LEDs/matrix/text, sounds, button and touch controls |
| Wizbot / Wizbot Maxx | USB or Bluetooth | Existing grid/draw, movement, LEDs, sounds, buttons, motors, IR, servo and line-following commands; Junior retains its simplified palette |
| Arduino | USB serial / Firmata | Digital input/output, analog input, PWM, servo angle, I²C and SPI when advertised by firmware, reset outputs |
| ESP32 | USB serial or Wi-Fi through a local bridge / compatible Firmata | Digital input/output, analog input, PWM, servo angle, I²C and SPI when advertised by firmware |
| micro:bit | USB MicroPython or Bluetooth services | USB: display, buttons, acceleration and temperature. Bluetooth adds compass/calibration, GPIO/PWM, UART, events, device information and sensor/display settings |

These are the live controls. See [Upload mode and firmware](UPLOAD.md) for standalone programs, compatible boards and local helper setup.

## Where to use boards

- **Main Blocks:** Board and Connect in the navbar. Select a board to reveal its category. Changing boards hides unrelated categories while preserving saved scripts. Device errors stop the affected stack and are available through the board error reporter.
- **Junior:** Board selects the robot or Arduino/ESP32/micro:bit. The additional Junior pin blocks use `pin,value`, for example `13,1`. Read blocks show the result in the character's speech bubble. Junior robot modes retain their existing controls.
- **Python Editor / Notebook:** Board and Connect use the shared panel. Selecting a board enables the Boards & Robots API. The text serial monitor and board connection cannot own USB simultaneously.
- **3D/XR:** The shared panel provides direct controls. The Python tool can also use `orbit_boards` alongside `XRObject` scene commands. Stopping the Python tool stops board outputs. XR's visual scene-block palette is not a hardware-block palette.
- **Paint / ML:** The board panel provides connection and direct command controls. Drawing and model training do not themselves generate device programs. Use the coding workspaces to combine model predictions with board commands.

Every new editor session starts with **No board**. Reopening a project preserves board scripts without automatically selecting, requesting or reconnecting hardware. Choose **No board** to disconnect and hide board categories.

## Board settings and live checks

Choose **Board**, select a model, then open the gear next to its name. On narrow screens, open the **•••** menu and choose **Board settings**. Settings are local to this browser and model. Saving or resetting preferences sends no movement commands. To restore the defaults, disconnect, choose **Reset defaults**, then **Save settings**.

- **Motor direction** on Quarky, Wizbot and Wizbot Maxx swaps forward with backward or left with right. Set the default speed in the same panel. Explicit speed commands override the default. Firmware-controlled paths and line following keep their original directions.
- **Servo calibration** maps input angles of 0°, 90° and 180° to the minimum, center and maximum. The three values must increase from left to right. Reverse direction swaps the endpoints. On Arduino and ESP32, this applies to the chosen servo pin only. On Wizbot and Maxx it applies to the built-in servo command. Use **Try a command** only when ready for movement.
- **Sensor dashboard** shows incoming robot buttons, IR and touch data when available. For Arduino or ESP32, choose an unused analog channel or digital pin. Starting monitoring puts that pin in input mode. On micro:bit, choose a temperature, button or accelerometer reading. Use **Stop monitoring** to end the session. Closing the panel or switching boards also ends it.
- **Connection diagnostics** shows browser support, the connection state and available device information. After connecting, choose **Check connection** to request a firmware or sensor reply. A micro:bit without a readable sensor service can report only the Bluetooth link state.

Run `node scripts/test-board-settings.cjs` and `node scripts/test-board-advanced.cjs` with the local site running on port 8601. These tests use browser fixtures. Verify direction, travel limits and sensor accuracy on each physical setup before relying on the settings.

## Firmware and connection setup

Use a supported browser with Web Serial/Web Bluetooth on localhost or HTTPS. Browser support and available transports are shown by actionable connection errors.

1. For supported Arduino and ESP32 USB boards, [install Live Control in your browser](UPLOAD.md#install-usb-live-control) if needed. After automatic connection, skip to step 5. For other boards, check their firmware requirements below.
2. Open **Board**, select the board, and read its connection instructions.
3. Choose USB or Bluetooth as offered, then select the physical device in the browser chooser.
4. Wait for **Connected**. Selecting a port alone does not establish a valid connection.
5. Try a command in the panel, then use its blocks or Python API.
6. Use **Stop outputs** or **Disconnect** when finished.

- Quarky/Wizbot retain the existing strict live-mode firmware checks. Maxx uses the Wizbot command family; physical compatibility with each hardware/firmware revision is still unverified.
- **Arduino** uses StandardFirmata over USB at 57600 baud with the browser installer. A different compatible firmware may require changing this speed.
- **ESP32** uses Blocks Orbit USB Live Control at 115200 baud. The browser installer supports ESP32, C3 and S3 development modules with standard SPI flash of at least 4 MB. Wi-Fi and advanced peripheral services require separate compatible firmware.
- Pin numbers, modes and analog-channel mapping come from Firmata's reported capabilities. An analog channel is not necessarily the same number as its physical GPIO. Unsupported pins/modes and missing readings produce errors.
- micro:bit: prepare a MakeCode Bluetooth program enabling the [LED, Button, Accelerometer and Temperature services](https://makecode.microbit.org/reference/bluetooth). Pair using that program's pairing settings. Missing services produce explicit errors. Text supports up to 20 ASCII characters; patterns use 25 zeros/ones, left to right and top to bottom.

The Wi-Fi bridge handles live controls only. Standalone programs for ESP32, C3 and S3 use [direct browser USB](UPLOAD.md#esp32). The local compiler is an advanced option.

### micro:bit USB live control

USB requires the micro:bit version of MicroPython already installed. Choose **micro:bit → Connect USB**. The connection interrupts any running MicroPython program, enters the interpreter and verifies the `microbit` module before enabling commands. Live commands run in RAM. Use Upload mode to install a startup program. Restarting the board returns control to its installed program. The existing MakeCode Bluetooth connection remains a separate option; MakeCode Bluetooth firmware does not provide the USB MicroPython interpreter.

### Peripheral buses and diagnostics

Connect Arduino/ESP32 and expand **Supported pins and connection details** to see the modes reported by firmware. **Try a command** now includes I²C writes/reads and SPI transfers. These commands also appear in Main Blocks and the Python API used by Editor, Notebook and XR. Junior can use them through its shared Connect panel; its simplified palette still contains the basic pin controls.

- I²C: one default bus, 7-bit device addresses 8–119, 1–24 bytes per transaction. A register of `-1` reads without sending a register address; 0–255 selects a register. Writes accept byte lists including any register/command bytes the peripheral requires. This implements one-shot reads, not continuous subscriptions or 10-bit addressing.
- SPI: ConfigurableFirmata's channel 0, one active device configuration, 8-bit words, MSB first, modes 0–3, active-low CS, 1–24 bytes per transfer. Every transfer releases CS when complete. Use the device's supported speed and the board's hardware SPI pins. SPI support must be compiled into its firmware; generic StandardFirmata does not guarantee it.
- A write being sent is not proof that the physical peripheral accepted it. Reads require matching replies. Unsupported firmware, invalid arguments and missing replies are reported explicitly.
- A peripheral timeout or Stop during an outstanding read requires reconnecting before another peripheral request. This prevents a delayed reply from being mistaken for a newer reading on older Firmata versions.

```python
from orbit_boards import Arduino  # ESP32 exposes the same methods.
b = Arduino()
b.i2c_write(60, [0, 255])  # Example bytes; use your device's data sheet.
print(b.i2c_read(60, register=0, count=2))
print(b.spi_transfer(10, [128, 255], speed=1000000, mode=0))
```

Device-specific peripheral drivers and physical hardware verification remain outside these checks. See [upload verification](UPLOAD.md#verification) for the separate upload tests.

### ESP32 Wi-Fi

The ESP32 must already run a compatible TCP Firmata server on the same local network as this computer. ConfigurableFirmata's Wi-Fi example uses port **27016**. Browser JavaScript cannot open that raw TCP connection, so Blocks Orbit includes a small local WebSocket-to-TCP bridge. It does not install firmware, store Wi-Fi credentials, scan the network or change the board's network settings.

1. In the repository terminal, with the project's dependencies installed, run the following, replacing the example IP with the ESP32's private IPv4 address:

   ```powershell
   npm run boards:wifi -- --host 192.168.1.50
   ```

2. Leave that terminal running. Copy the complete `ws://127.0.0.1:8766/firmata?token=…` URL it prints.
3. Open **Board → ESP32**, paste into **Wi-Fi bridge URL**, and click **Connect Wi-Fi**.
4. Wait for the Firmata capability check, then use the same ESP32 blocks/Python methods as USB.
5. Disconnect in the panel when finished; press Ctrl+C in the bridge terminal to shut it down.

For a different firmware port, append `--port 27016` with the actual port. For the deployed website, explicitly permit its exact origin:

```powershell
npm run boards:wifi -- --host 192.168.1.50 --origin https://YOUR-BLOCKS-ORBIT-SITE.vercel.app
```

An origin contains the scheme and hostname, with a port if needed, but no path or trailing slash. Repeat `--origin` to allow another exact origin. Without this option, only `http://localhost:8601` and `http://127.0.0.1:8601` are allowed. The bridge binds only to this computer's loopback interface, requires its random session token, connects only to the fixed private IPv4 target supplied at startup, and allows one browser owner at a time. It does not run on Vercel: it runs on the computer next to the board. Chrome requires permission to access apps on this device (loopback/local network) from an HTTPS site. Allow the browser prompt; if previously blocked, open that site's permissions, allow this access and reconnect. The isolated Chrome test verifies both denied and granted permission states; no browser security flags are disabled. Closing the browser connection sends a Firmata reset before closing TCP; output behavior still depends on the installed firmware.

Each bridge restart produces a new token. The app does not save or automatically reuse the bridge URL. A failed TCP connection, incompatible firmware, lost connection, wrong origin or token produces an error; a successful WebSocket connection alone does not count as a connected board.

### Additional micro:bit Bluetooth controls

The micro:bit program must enable the corresponding services. Discovery handles services and individual optional characteristics separately, so a missing characteristic does not hide other supported controls. **Bluetooth** is required for these new controls; the existing USB MicroPython controls remain as listed above. Unsupported or missing features report an actionable error.

- **Compass:** signed magnetic field x/y/z, heading in degrees, request calibration and read calibration status. Calibration follows the board's display and reports completion through a notification; this cannot be physically verified without a board.
- **Pins:** digital read/write for P0–P16; analog input for P0, P1, P2, P3, P4 and P10; PWM value 0–1023 and period 256–1,000,000 µs, with at most two tracked PWM outputs. Analog Bluetooth readings are **0–255**, because this service compresses the ADC value. Pin configuration preserves the other pins' masks. P19/P20, shared I²C pins, are not exposed by this control. Some pins share the LED display or buttons; availability and interference depend on the board program. Stop clears outputs changed by this session and the display; it does not erase the running firmware.
- **UART:** start listening, send text and consume received text. Sends use UTF-8 chunks of at most 20 bytes, with a maximum of 1,024 bytes per call. Receive text is reassembled across notifications. The buffer holds 4,096 characters; overflow is reported rather than silently returning incomplete data. The micro:bit program must handle incoming UART data and send replies; UART does not automatically execute Python or other code.
- **Events:** subscribe by type/value, send events, consume the received `[type, value]` queue and read the event types requested by the board. Zero is the profile's wildcard. The queue holds 128 events and reports overflow. Events are processed by the running micro:bit program; arbitrary event IDs do not automatically cause a hardware action.
- **Settings and information:** LED scroll delay; accelerometer, magnetometer and temperature periods; model, firmware revision and manufacturer strings. These settings are live service writes, not firmware changes.

The panel labels advanced commands **Bluetooth**. Main Blocks exposes matching reporters/commands, and the Python API is available in Editor, Notebook and XR:

```python
from orbit_boards import Microbit
m = Microbit()
print(m.heading(), m.magnetic_field('x'))
m.digital_write(0, 1)
print(m.analog_read(1))  # 0–255 over Bluetooth
m.pwm_write(2, 512, period=20000)
m.uart_listen()
m.uart_send('Hello\n')
print(m.uart_read())  # Text received so far; empty if nothing arrived.
m.listen_events(event_type=1000, value=0)
m.send_event(1000, 1)
print(m.read_events())
m.sensor_period('acceleration', 160)
m.scroll_delay(120)
print(m.device_info('firmware'))
m.clear()  # Clears the display and outputs managed by this session.
```

The DFU, firmware flashing and partial-flashing services are deliberately not requested or exposed.

## Python examples

Select/connect the matching board first. Python Editor and Notebook enable the API when selecting a board; XR's Python tool also exposes it.

```python
from orbit_boards import Arduino, ESP32, Microbit, Quarky, Wizbot, WizbotMaxx, board_status

board = Arduino()  # Use ESP32() when ESP32 is selected.
board.digital_write(13, 1)
print(board.digital_read(2))
print(board.analog_read(0))
# Check firmware capabilities before choosing a PWM/servo pin.
board.pwm_write(3, 128)
board.stop()
print(board_status())
```

```python
from orbit_boards import Microbit
board = Microbit()
board.show_text('Orbit')
board.show_pattern('0000001010000001000101110')
print(board.button_pressed('A'))
print(board.acceleration('x'))
print(board.temperature())
board.clear()
```

The existing Quarky/Wizbot APIs remain available through `quarky` and `wizbot`. `WizbotMaxx` uses the Wizbot command family.

## Verification and limits

Tests use simulated serial/Bluetooth devices. No physical board was available. Actual motors, LEDs, electrical readings, calibration, pairing and firmware compatibility still require hardware testing.

- `node --test scripts/test-boards.cjs`: Firmata framing, capability validation, input/output, invalid firmware, cancellation, Bluetooth service encoding/readings, board switching and block metadata.
- `node --test scripts/test-board-peripherals.cjs`: byte encoding, I²C/SPI reply matching, concurrent requests, unsupported modes, timeout recovery, Stop cancellation, micro:bit USB interpreter checks and display/sensor commands.
- `node scripts/test-board-upgrades.cjs`: new command controls and pin diagnostics, narrow layout, actual Python/Notebook worker calls, micro:bit USB live calls and Main Blocks VM reporters, with simulated devices.
- `node --test scripts/test-board-wireless.cjs`: micro:bit GPIO masks, signed compass data, calibration notifications, settings, UART UTF-8/chunking/overflow, event queues, missing characteristics, Stop/timeout behavior; real loopback TCP/WebSocket Firmata round trips, authentication/origin/ownership restrictions, cancellation and reconnect.
- `node scripts/test-board-https.cjs`: isolated Chrome HTTPS origin, explicitly denied/granted loopback-network permission and real authenticated bridge connection.
- `node scripts/test-board-wireless-xr.cjs`: XR's actual Python worker runs Wi-Fi GPIO/ADC/SPI and Bluetooth compass/PWM/UART/events.
- `node scripts/test-board-wireless-browser.cjs`: Chrome panel controls, real Wi-Fi bridge, Python/Notebook APIs, Main Blocks VM reporters and a routed HTTPS-origin connection check. TCP board and Bluetooth services are simulated.
- `node scripts/test-board-workspaces.cjs`: all seven workspace panels, actual Python/Notebook calls, Junior execution, Main Blocks VM execution, board-specific palettes and SB3 recovery without auto-connection.
- `node scripts/test-board-xr.cjs`: actual XR Python calls to ESP32/micro:bit transports and scene changes.
- `node scripts/test-board-bridge.cjs`: robot direction mapping and serial ownership.
- `node scripts/test-board-layout.cjs`: dialog stylesheet, desktop/narrow layout, six choices and Escape.
- Existing Junior robot/board and Python serial/debugger regression suites were also run.

The first main-palette test exposed incorrect filtering against XML attributes; filtering the category metadata fixed it. Visual review found a bundled stylesheet URL problem, corrected and checked with computed styles and screenshots. A delayed-transport test found that a pin write could resume after Stop; post-write cancellation checks now prevent that continuation. Notebook test fixture updates were corrected to use the persisted cell model.

Protocol references: [Firmata protocol](https://github.com/firmata/protocol/blob/master/protocol.md), [micro:bit Bluetooth profile](https://lancaster-university.github.io/microbit-docs/archive/v2.0.0-rc3/resources/bluetooth/microbit-profile-V1.9-Level-2.pdf).

Wireless references: [ConfigurableFirmata Wi-Fi example](https://github.com/firmata/ConfigurableFirmata/blob/master/examples/ConfigurableFirmata/ConfigurableFirmata.ino), [micro:bit Bluetooth profile 1.11](https://lancaster-university.github.io/microbit-docs/resources/bluetooth/bluetooth_profile.html), [runtime pin-service implementation](https://github.com/lancaster-university/codal-microbit-v2/blob/master/source/bluetooth/MicroBitIOPinService.cpp).
