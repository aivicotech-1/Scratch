import originalMakeToolboxXML from '../scratch-editor/packages/scratch-gui/src/lib/make-toolbox-xml.js';

const xmlOpen = '<xml style="display: none">';
const xmlClose = '</xml>';
const categorySeparator = '<sep gap="36"/>';

export function makeJuniorToolboxXML(isInitialSetup = false, isStage = false, targetId = '', categoriesXML = [], costumeName = '', backdropName = '', soundName = '') {
    const isStageTarget = isInitialSetup || isStage;
    const safeSound = (soundName || '').replace(/[<>&"]/g, '');

    const eventsXML = `
    <category name="Events" id="event" colour="#F1A92B" secondaryColour="#C48416">
        <block type="event_whenflagclicked"/>
        <sep gap="24"/>
        <block type="event_whenthisspriteclicked"/>
        <sep gap="24"/>
        <block type="event_whenbroadcastreceived">
            <value name="BROADCAST_OPTION">
                <shadow type="event_broadcast_menu"/>
            </value>
        </block>
        <sep gap="24"/>
        <block type="event_broadcast">
            <value name="BROADCAST_INPUT">
                <shadow type="event_broadcast_menu"/>
            </value>
        </block>
    </category>`;

    const motionXML = `
    <category name="Motion" id="motion" colour="#4388EC" secondaryColour="#2360B8">
        ${isStageTarget ? `
        <label text="Stage selected: no motion blocks"></label>
        ` : `
        <block type="motion_movesteps">
            <value name="STEPS">
                <shadow type="math_number">
                    <field name="NUM">10</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="motion_changexby">
            <value name="DX">
                <shadow type="math_number">
                    <field name="NUM">-10</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="motion_changeyby">
            <value name="DY">
                <shadow type="math_number">
                    <field name="NUM">10</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="motion_changeyby">
            <value name="DY">
                <shadow type="math_number">
                    <field name="NUM">-10</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="motion_turnright">
            <value name="DEGREES">
                <shadow type="math_number">
                    <field name="NUM">15</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="motion_turnleft">
            <value name="DEGREES">
                <shadow type="math_number">
                    <field name="NUM">15</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="motion_ifonedgebounce"/>
        <sep gap="24"/>
        <block type="motion_gotoxy">
            <value name="X">
                <shadow type="math_number">
                    <field name="NUM">0</field>
                </shadow>
            </value>
            <value name="Y">
                <shadow type="math_number">
                    <field name="NUM">0</field>
                </shadow>
            </value>
        </block>
        `}
    </category>`;

    const looksXML = `
    <category name="Looks" id="looks" colour="#9B5DE5" secondaryColour="#7332C2">
        ${isStageTarget ? '' : `
        <block type="looks_sayforsecs">
            <value name="MESSAGE">
                <shadow type="text">
                    <field name="TEXT">Hello!</field>
                </shadow>
            </value>
            <value name="SECS">
                <shadow type="math_number">
                    <field name="NUM">2</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="looks_say">
            <value name="MESSAGE">
                <shadow type="text">
                    <field name="TEXT">Hello!</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="looks_changesizeby">
            <value name="CHANGE">
                <shadow type="math_number">
                    <field name="NUM">10</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="looks_changesizeby">
            <value name="CHANGE">
                <shadow type="math_number">
                    <field name="NUM">-10</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="looks_setsizeto">
            <value name="SIZE">
                <shadow type="math_number">
                    <field name="NUM">100</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="looks_show"/>
        <sep gap="24"/>
        <block type="looks_hide"/>
        <sep gap="24"/>
        <block type="looks_nextcostume"/>
        <sep gap="24"/>
        `}
        <block type="looks_nextbackdrop"/>
    </category>`;

    const soundXML = `
    <category name="Sound" id="sound" colour="#D946EF" secondaryColour="#A81BB8">
        <block type="sound_playuntildone">
            <value name="SOUND_MENU">
                <shadow type="sound_sounds_menu">
                    <field name="SOUND_MENU">${safeSound}</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="sound_play">
            <value name="SOUND_MENU">
                <shadow type="sound_sounds_menu">
                    <field name="SOUND_MENU">${safeSound}</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="sound_stopallsounds"/>
        <sep gap="24"/>
        <block type="sound_changevolumeby">
            <value name="VOLUME">
                <shadow type="math_number">
                    <field name="NUM">10</field>
                </shadow>
            </value>
        </block>
    </category>`;

    const controlXML = `
    <category name="Control" id="control" colour="#F97316" secondaryColour="#C2410C">
        <block type="control_wait">
            <value name="DURATION">
                <shadow type="math_positive_number">
                    <field name="NUM">1</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="control_repeat">
            <value name="TIMES">
                <shadow type="math_whole_number">
                    <field name="NUM">4</field>
                </shadow>
            </value>
        </block>
        <sep gap="24"/>
        <block type="control_forever"/>
        <sep gap="24"/>
        <block type="control_stop"/>
    </category>`;

    const penXML = `
    <category name="Pen" id="pen" colour="#0FBD8C" secondaryColour="#087B5B">
        <block type="pen_clear"/>
        <sep gap="24"/>
        <block type="pen_penDown"/>
        <sep gap="24"/>
        <block type="pen_penUp"/>
        <sep gap="24"/>
        <block type="pen_setPenColorToColor">
            <value name="COLOR">
                <shadow type="colour_picker"/>
            </value>
        </block>
        <sep gap="24"/>
        <block type="pen_changePenSizeBy">
            <value name="SIZE">
                <shadow type="math_number">
                    <field name="NUM">1</field>
                </shadow>
            </value>
        </block>
    </category>`;

    return [
        xmlOpen,
        eventsXML, categorySeparator,
        motionXML, categorySeparator,
        looksXML, categorySeparator,
        soundXML, categorySeparator,
        controlXML, categorySeparator,
        penXML,
        xmlClose
    ].join('\n');
}

export default function makeToolboxXML(...args) {
    if (typeof window !== 'undefined' && window.__orbitJuniorMode) {
        return makeJuniorToolboxXML(...args);
    }
    const boardIds = new Set(['orbitquarky','orbitwizbot','orbitarduino','orbitesp32','orbitmicrobit']);
    if (Array.isArray(args[3])) args[3] = args[3].filter(category =>
        !boardIds.has(category.id) || category.id === 'orbit' + window.__orbitBoard);
    return originalMakeToolboxXML(...args);
}
