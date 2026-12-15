/** Where "Continue" takes you: a scene, or a showdown (saved as "showdown:<id>") or a battle ("battle:<id>"). */
import type { App, View } from '../app';
import { DialogueView } from './dialogue';
import { ShowdownView } from './showdown';
import { BattleView } from './battle';

export function resumeView(app: App, scene: string, node: string): View {
  if (scene.startsWith('battle:')) return new BattleView(app, scene.slice(7));
  if (scene.startsWith('showdown:')) return new ShowdownView(app, scene.slice(9));
  return new DialogueView(app, scene, node || undefined);
}
