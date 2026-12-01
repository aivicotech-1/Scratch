# Wizbot and Wizbot Maxx audit

Tested locally on 18 November 2026. This is software and simulated-device
verification, not a claim of physical hardware equivalence.

## Reference and correction

Compared the previously downloaded public PictoBlox GUI bundle
`gui.59981a73c962f6bc06f5.js`, Junior modules 1546 and 1548, with our independent
implementation. No reference application code was executed by these tests.

- Grid mode sends command 19 with value 0; Draw mode sends value 1. Firmware
  determines the physical movement differences; these controls do not draw on
  the browser stage. The nine movement/LED/sound/event blocks remain available
  in both modes.
- Fixed LED and LED-off pacing: both now wait 250 ms, as the inspected reference
  helper does. Previously consecutive blocks could change colors too quickly
  to see. Cancellation is checked after the delay so Stop prevents continuation.
- The inspected sound helper ignores its selected tone and plays one melody.
  All six submenu choices retain that behavior; they are not six distinct sounds.

The manufacturer's [Junior Blocks guide](https://ai.thestempedia.com/docs/wizbot-neo-documentation/wizbot-neo-and-junior-blocks/)
also describes mode-dependent step lengths and turns, physical button assignments,
LED controls, sound and Stop.

## Automated coverage

`node scripts/test-junior-wizbot-audit.cjs` tests **both model selections** in
desktop Chrome against simulated serial firmware:

| Area | Checks |
| --- | --- |
| Modes | Grid/Draw packets, selected state, no inserted block, offline selection, reconnection |
| Movement | All four directions; 0, 0.5, 1, 1.5 and 2 steps; integer/fractional packet order |
| Number inputs | Decimal entry and negative-value clamping |
| Buttons | All seven submenu choices; matching physical telemetry triggers one event; held button does not retrigger |
| LEDs | All nine color packets, channel order, Off, 250 ms pacing |
| Sound | All six choices play the complete reference melody; packet frequencies and durations |
| Submenus | Palette selection, reopening, editing placed blocks, saved project values |
| Stop | Cancels a pending motor acknowledgement and prevents remaining steps |
| Layout | Single category, nine blocks, joined toggle and a usable popup at 487 px width |

Only melody rests are accelerated in the browser test; LED timing uses real time.
`test-junior-robots.cjs` additionally exercises Quarky, Wizbot and Maxx selections
over simulated Serial and Bluetooth, including legacy controls, packet framing,
sensors, cancellations, timeouts and rejected firmware. Board chooser/artwork and
integration regression suites are included in the audit run.

## Remaining physical checks

No physical robot was connected during this audit. Both Wizbot model choices still
use the shared Wizbot protocol and the existing firmware 5.1 / board ID 11 check.
Real Maxx firmware acceptance, step lengths, turning geometry, LEDs, buzzer output,
Bluetooth discovery and physical Stop behavior require tests on actual devices.
Do not infer hardware compatibility from a passing simulated-device test.

To validate a device, select its model and connect; run one Forward/Back/Left/Right
step separately in each mode, followed by Stop robot. Try each LED and sound choice,
and each When button pressed hat followed by Say. Disconnect/reconnect and repeat
the selected mode. The chosen mode controls the physical robot, not Tobi or the
board picture on the browser stage.
