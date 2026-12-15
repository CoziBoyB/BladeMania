/** Loads every JSON file in data/ at build time. Will edits the JSON; the game picks it up on the next build. */
import type { Content } from './content';
import type { Scene } from './dialogue/types';
import factions from '../data/factions.json';
import characters from '../data/characters.json';
import weather from '../data/weather.json';
import locations from '../data/locations.json';
import evidence from '../data/evidence.json';
import codex from '../data/dry_texts.json';
import showdownFiles from './showdowns';
import { battleData } from './battle/data';

const sceneFiles = import.meta.glob('../data/dialogue/*.json', { eager: true, import: 'default' }) as Record<string, Scene>;
const scenes: Record<string, Scene> = {};
for (const [path, s] of Object.entries(sceneFiles)) scenes[path.split('/').pop()!.replace('.json', '')] = s;

/** `codex` holds the Dry Texts (data/dry_texts.json); the code keeps its old short name. */
export const content = { factions, characters, weather, locations, evidence, codex, scenes, showdowns: showdownFiles, battles: battleData.battles } as unknown as Content;
