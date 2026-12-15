/** The physics and motion engine. The rest of the game only imports from here. */
export { Vec2 } from './vec';
export { FixedLoop } from './loop';
export { Body } from './body';
export { ParticlePool } from './particles';
export type { SpawnOpts } from './particles';
export { ScreenShake, Spring, ease, clamp } from './feel';
export { waveHeight, waveSlope } from './sea';
