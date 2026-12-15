// Render the launcher icon (game-icons "anvil-impact", CC BY 3.0) to PNG mipmaps.
const { chromium } = require('playwright');
const path = require('path');
const set = require(path.join(__dirname, '../node_modules/@iconify-json/game-icons/icons.json'));
const body = set.icons['anvil-impact'].body.replace(/currentColor/g, '#fff4e6');
const sizes = { mdpi: 48, hdpi: 72, xhdpi: 96, xxhdpi: 144, xxxhdpi: 192 };
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 512, height: 512 }, deviceScaleFactor: 1 });
  await p.setContent(`<html><body style="margin:0;background:transparent"><div style="width:512px;height:512px;border-radius:112px;background:radial-gradient(circle at 50% 35%,#ff9a3d,#e76624 45%,#7a2508);display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 512 512" width="360" height="360" style="filter:drop-shadow(0 8px 10px #0006)">${body}</svg></div></body></html>`);
  const fs = require('fs');
  for (const [d, s] of Object.entries(sizes)) {
    const dir = path.join(__dirname, `../android/res/mipmap-${d}`);
    fs.mkdirSync(dir, { recursive: true });
    await p.setViewportSize({ width: 512, height: 512 });
    const buf = await p.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: 512, height: 512 } });
    // Downscale in-page for quality
    const p2 = await b.newPage({ viewport: { width: s, height: s } });
    await p2.setContent(`<body style="margin:0"><img src="data:image/png;base64,${buf.toString('base64')}" width="${s}" height="${s}"></body>`);
    await p2.screenshot({ path: path.join(dir, 'ic_launcher.png'), omitBackground: true });
    await p2.close();
  }
  await b.close();
  console.log('icons written');
})();
