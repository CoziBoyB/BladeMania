/** Loads every showdown in data/showdowns/ at build time. */
import type { ShowdownDef } from './showdown/types';
const files = import.meta.glob('../data/showdowns/*.json', { eager: true, import: 'default' }) as Record<string, ShowdownDef>;
const showdowns: Record<string, ShowdownDef> = {};
for (const [path, s] of Object.entries(files)) showdowns[path.split('/').pop()!.replace('.json', '')] = s;
export default showdowns;
