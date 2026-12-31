import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const component = readFileSync('src/components/NewYearGreeting.tsx', 'utf8');
const styles = readFileSync('src/new-year.css', 'utf8');
const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

assert.match(component, /const FIRST_DAY = '2026-12-31'/);
assert.match(component, /const LAST_DAY_EXCLUSIVE = '2027-12-21'/);
assert.match(component, /today >= FIRST_DAY && today < LAST_DAY_EXCLUSIVE/);
assert.match(component, /localDateKey\(new Date\(\)\)/);
assert.match(component, /role="dialog" aria-modal="true"/);
assert.match(component, /new-year-greeting__intro/);
assert.match(component, /new-year-greeting__readers/);
assert.match(component, /new-year-greeting__writers/);
assert.match(component, /To every reader:/);
assert.match(component, /To every writer:/);
assert.match(component, /With gratitude,/);
assert.doesNotMatch(component, /dismiss|Dismiss|<button|<X/);
assert.doesNotMatch(component, /localStorage/);
assert.match(component, /✦|✧|✺/);
assert.match(component, /useEffect\(\(\) => \{\s*if \(!visible\) return;/, 'scroll lock is active only while the greeting is visible');
assert.match(component, /document\.body\.style\.overflow = 'hidden'/);
assert.doesNotMatch(component, /EX NIHILO/, 'the greeting footer uses decoration only and adds no message copy');
assert.match(styles, /position:fixed/);
assert.match(styles, /overflow:hidden/);
assert.match(styles, /100svh/);
assert.match(styles, /new-year-greeting__stars/);
assert.match(styles, /new-year-greeting__footer/);
assert.equal(manifest.theme_color, '#11120f');
assert.equal(manifest.background_color, '#11120f');

console.log('PASS: mandatory full-screen greeting, reader/writer paragraphs, decorations, date window, conditional scroll lock and PWA branding.');
