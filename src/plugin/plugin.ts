import streamDeck from '@elgato/streamdeck';
import { fileURLToPath } from 'node:url';
import { AudioHelper } from './audio_helper.ts';
import { OutputSwitch } from './output_switch.ts';
import { OutputSwitchController } from './output_switch_controller.ts';

const helperPath = fileURLToPath(new URL('./audio_helper.exe', import.meta.url));
const logger = streamDeck.logger.createScope('audio-dial');
const helper = new AudioHelper(helperPath, logger);
const controller = new OutputSwitchController(helper, logger);

helper.start();
streamDeck.actions.registerAction(new OutputSwitch(helper, controller));
process.once('exit', () => helper.stop());

streamDeck.connect().catch((error: unknown) => logger.warn(`could not connect to Stream Deck: ${String(error)}`));
