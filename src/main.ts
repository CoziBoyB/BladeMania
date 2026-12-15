/** Entry point: load fonts and art, then show the title screen. */
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/vt323/latin-400.css';
import { App } from './game/app';
import { TitleView } from './game/views/title';

async function main(): Promise<void> {
  const boot = document.getElementById('boot')!;
  try {
    await Promise.all([document.fonts.load('8px "Press Start 2P"'), document.fonts.load('11px VT323')]);
    const app = new App(document.getElementById('game') as HTMLCanvasElement);
    await app.boot((d, t) => { boot.textContent = `Raising the Lantern… ${d}/${t}`; });
    if (app.problems.length) console.warn('Content problems:\n' + app.problems.join('\n'));
    boot.remove();
    app.start(new TitleView(app));
    (window as any).__dd = app;
  } catch (e) {
    boot.textContent = 'The game could not start: ' + (e as Error).message;
    throw e;
  }
}
main();
