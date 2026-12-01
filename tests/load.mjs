// Loads the pure geometry/zoning code from main.js (which otherwise needs a browser DOM)
// by evaluating the exact source text between known markers. No logic is copied.
import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
function slice(from, to) {
  const a = src.indexOf(from);
  const b = src.indexOf(to, a);
  if (a < 0 || b < 0) throw new Error(`marker not found: ${from} / ${to}`);
  return src.slice(a, b);
}
const geometry = slice('function signedArea', '// ==========================================================================\n  // Parcel presets'.replace(/\n/g, src.includes('\r\n') ? '\r\n' : '\n'));
const r11 = slice('var VANCOUVER_R1_1', 'function applyVancouverPreset');
export const lib = new Function(`${geometry}\n${r11}\nreturn { signedArea, shoelaceArea, polygonPerimeter, offsetPolygonInward, computeEnvelope, VANCOUVER_R1_1 };`)();
