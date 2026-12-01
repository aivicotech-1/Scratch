# Junior robot controls

Blocks Orbit Junior includes Quarky and Wizbot live-control blocks. Selecting a
board shows only that board's palettes; switching boards replaces the previous
robot categories. **Board → No board** hides them and clears the saved selection.
Importing a project preserves its robot scripts without enabling robot palettes.
Each editor opening or reload starts with no board selected, even if an older
version saved a selection. Select a board again to show its palettes. Blocks retain the
Blocks Orbit header and project format.
The browser sends commands directly through Web Serial or Web Bluetooth; there is
no cloud relay, desktop helper, firmware uploader, or automatic reconnection.

## Start and connect

1. Run `npm run dev` from the repository and open `http://localhost:8601/#junior`.
2. Use desktop Chrome or Edge. A deployed website must use HTTPS. Bluetooth
   availability also depends on the browser and operating system.
3. Choose **Board → Quarky** or **Board → Wizbot**.
   Wizbot opens **Select wizbot Type**, with **Wizbot Maxx** and **Wizbot**
   thumbnails. Choose the model you have. Back, Close or Escape leave the current
   selection unchanged. The model preference is remembered, but the board must be selected again after
   reopening or reloading Junior. Once selected, the model appears in
   Board and Connect; changing models disconnects an existing connection.
4. Install compatible live-mode firmware on the board using the manufacturer's
   software if needed. Blocks Orbit verifies firmware response version **5.1**
   and board ID **5** (Quarky) or **11** (Wizbot) before enabling commands.
5. Choose **Connect**, select USB or Bluetooth, and choose the physical device.
   USB defaults to 115200 baud. A successful connection displays **Connected**.
   Choosing a port alone does not establish a compatible board connection.
6. Start with **When green flag → Forward (1) → Stop robot**. Keep the robot on
   a clear surface. Quarky's value is seconds; Wizbot's value is grid steps.
7. Use **Stop scripts** to cancel all running stacks. **Stop robot** in a stack
   stops movement and then continues the stack. **Connect → Disconnect** closes
   the connection. Board changes also disconnect.

The firmware uses a shared reply index. If Stop interrupts a command awaiting a
reply, Blocks Orbit sends Stop and disconnects so a late reply cannot complete a
later movement. Reconnect before running again. A physical disconnect cannot
guarantee delivery of Stop; use the robot's physical stop/power control if needed.

## Board characters

Selecting Quarky, Wizbot or Wizbot Maxx adds and selects its pictured character
in the current scene, alongside Tobi. Each has its own scripts and can be moved,
edited or deleted like other characters. Selecting the same model again reuses
its character; other characters and their scripts are preserved. Board costumes
are embedded in saved projects. Reopening still starts without selected hardware:
saved characters do not enable robot categories or connect a device.

## Palettes

Wizbot and Wizbot Maxx show one **Wizbot** category with nine blocks and a
joined **Grid mode / Draw mode** switch. The switch changes the editor's mode
without inserting a block and sends the mode command when connected; an offline
choice is applied after connecting. Advanced and Line Following categories are
hidden from this Junior view. Their opcodes remain supported for older projects.
The inventory below includes those legacy controls, not just the visible palette.


Robot categories and block pictures now use reference artwork instead of emoji.
Direction, speed, button, motor, touch, arc, IR, sound and emotion menus also use
local reference images. Provenance and remaining static-preview differences are
recorded in `web/junior/art/robots/PROVENANCE.md`. No runtime CDN requests are needed.

The model preference is stored as `orbit.junior.wizbot.model.v1`; existing Wizbot
users retain the original Wizbot selection. Both model choices currently use the
existing Wizbot command family and strict firmware handshake. The selector is
not evidence of physical Maxx compatibility; that still requires hardware testing.
Run `node scripts/test-junior-board-art.cjs` for selection, persistence, images,
submenu artwork, narrow layout and model-switch checks.

| Palette | Blocks and menus |
| --- | --- |
| Quarky | Forward, Back, Turn left/right (seconds); Move forever (four directions); Set speed (slow/normal/fast); Stop robot; When button pressed (left/right); When pin touched (T1–T5); Play sound (six onboard phrases). |
| Quarky LED | Set LED color (nine colors); Display text and text color; Show animation (six); Show emotions (six); Display pattern (seven, with delay); Custom pattern (editable 7 × 5 color grid); Clear screen. |
| Wizbot | Grid/Draw mode; When button pressed (seven choices); Forward/Back/Turn left/Turn right (steps); Set LED; Off LED; Play note (six choices); Stop robot. |
| Wizbot Advanced | Grid/Draw mode; Run robot (four directions); Rotate left/right (angle); Button pressed condition; Set speed (normal/fast); left/right motor direction; Draw arc (eight); diagonal forward/back. |
| Wizbot Line Following | Calibrate IR; Line following until checkpoint, then run the enclosed blocks; IR detection (four left/right combinations); Move servo (0–180 degrees). |

The five palettes contain **42 distinct block opcodes**; the two mode blocks also
appear in Advanced. Quarky touch/button, Wizbot button/IR, and line-following
blocks contain nested blocks. Use Forever around a condition to keep checking.
Wizbot's button event is a starting hat and triggers on a rising edge. Its
physical Execute button starts flag scripts. Both sensor state and connection
state are cleared on disconnect. Sensors must have reported before a condition
can run; absent data produces an error rather than pretending the condition is false.

## Testing each section

- **Movement:** test one direction at a time, followed by Stop robot. For Wizbot,
  try Grid and Draw mode, a 90-degree turn, then individual motors and arcs.
  Physical distances depend on calibration, battery, surface, and model.
- **Quarky LEDs:** set a solid color, display `Hello!`, select an animation/emotion,
  edit and apply a matrix cell, and clear the screen. Text supports printable ASCII.
- **Buttons/touch:** place a condition inside Forever with a Say block inside it.
  Press the selected button or touch pin. For a Wizbot hat, start a separate stack
  with When button pressed and put Say beneath it; no flag is needed.
- **Line following:** prepare a suitable track, run Calibrate IR, then Line
  following with a Say block inside its branch. It runs that branch after a
  checkpoint. No checkpoint within 60 seconds stops the robot and reports an error.
  IR states use the board's active/inactive bits directly.
- **Sound:** Quarky plays onboard sound names. The inspected Wizbot Junior helper
  plays the same melody for all six sound selections, so this implementation
  preserves that behavior. It does not claim six distinct melodies.
- **Save/load:** save `.orbitjr`, reload it, reconnect explicitly, and run it.
  Matrix colors, text color, pattern delay, menus, and nested groups are preserved.

## Implementation and protocol

- `web/junior/robot-blocks.js`: definitions, submenu values, value validation.
- `robot-ui.js`: parameter menus, numeric controls, 35-cell matrix editor.
- `robot-runtime.js`: board-specific execution, condition evaluation, cancellation.
- `robot-connection.js`: serial read/write streams, BLE notifications, request
  serialization, firmware handshake, timeout and disconnection handling.
- `robot-protocol.js`: independent packet codec and telemetry decoder.
- `studio.js`, `blocks.js`, `structure.js`, `boards.js`: Junior integration.

Outgoing packets are `FF 55 length 00 action command payload`, where action 1
requests a reply and action 2 writes. Numeric payloads use explicit little endian
encoding. Incoming typed frames end in CR LF; parsing uses their type's length,
so CR LF inside binary sensor values does not split a frame. Sensor packets never
acknowledge a pending movement. BLE service is `0xF005`, notification characteristic
`5261da01-fa7e-42ab-850b-7c80220097cc`, and command characteristic
`5261da02-fa7e-42ab-850b-7c80220097cc`.

| Command | Purpose |
| --- | --- |
| 130/action 1 | Firmware identity |
| 145, 147, 155 | Stop, continuous robot motion, timed Quarky motion |
| 148, 143, 138, 152, 153, 142, 156/158 | Quarky sound, matrix, clear, emotion, animation, pattern, text |
| 19, 15, 136, 149, 9, 161, 157 | Wizbot mode, steps, LEDs, speed, motors, angle, arc/diagonal |
| 132, 151, 33, 156, 154 | Wizbot IR calibration, follow line, servo, note, stop tone |

Shared command numbers have board-specific meanings; execution requires the
selected board to match each block. Unsupported firmware is rejected, not flashed.

## Validation and limits

Run `npm run test:junior-robots` for byte fixtures, all exposed command/menu values,
both transport mocks, binary framing, telemetry, cancellation, and saved project
validation. With localhost running, `npm run test:junior-boards` checks board
selection, all palette menus, LED edits, nested execution, and browser errors.

These tests use simulated devices. **Physical Quarky/Wizbot hardware has not been
tested.** The reference's Junior Wizbot protocol is the target; compatibility with
every Neo/Maxx revision or firmware is not established. UI pictograms are Blocks
Orbit's implementation, not a claim of pixel-identical artwork. Hardware firmware
and calibration determine actual movement and sound.

Reference: the public PictoBlox GUI bundle `gui.59981a73c962f6bc06f5.js` and Junior
menu chunk `31.2999d675478658ae3b4e.js`, inspected locally for interoperability.
Application wrappers and obfuscated reference code are not shipped. Official
guides: [Quarky Junior](https://ai.thestempedia.com/extension/junior-blocks-quarky/),
[Quarky LED](https://ai.thestempedia.com/extension/junior-blocks-quarky-led/),
[Wizbot Junior](https://ai.thestempedia.com/extension/junior-blocks-wizbot-neo/).

See [Wizbot and Maxx audit](JUNIOR-WIZBOT-AUDIT.md) for the complete mode, submenu, command and timing checks and the remaining physical-device checks.
