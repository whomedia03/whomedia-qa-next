import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const css = readFileSync(new URL('../src/product-theme.css', import.meta.url), 'utf8');
const tokens = Object.fromEntries([...css.matchAll(/--(a11y-[a-z]+):\s*(#[0-9a-f]{6})/g)].map(m => [m[1], m[2]]));
function luminance(hex: string) { const rgb = hex.slice(1).match(/../g)!.map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4); return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722; }
function contrast(a: string, b: string) { const values = [luminance(a),luminance(b)].sort((x,y)=>y-x); return (values[0]+.05)/(values[1]+.05); }
test('기능별 버튼·본문·보조문구의 명도 대비는 4.5:1 이상이다', () => {
 const pairs = [['#ffffff',tokens['a11y-blue']],['#ffffff',tokens['a11y-green']],['#ffffff',tokens['a11y-red']],[tokens['a11y-ink'],tokens['a11y-yellow']],[tokens['a11y-ink'],tokens['a11y-orange']],[tokens['a11y-text'],tokens['a11y-input']],[tokens['a11y-muted'],'#ffffff'],['#65748a',tokens['a11y-input']],['#ffffff','#166534'],['#ffffff','#b91c1c'],['#171717','#facc15'],['#ffffff','#172033'],['#bdcadb','#111b2c']];
 for (const [text,background] of pairs) assert.ok(contrast(text,background)>=4.5, `${text} / ${background}: ${contrast(text,background).toFixed(2)}`);
 assert.ok(contrast(tokens['a11y-line'],tokens['a11y-input'])>=3);
});

