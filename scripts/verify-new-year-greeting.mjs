import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const component = readFileSync('src/components/NewYearGreeting.tsx', 'utf8');
const styles = readFileSync('src/new-year.css', 'utf8');
const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

assert.match(component, /const FIRST_DAY = '2026-12-31'/, 'the greeting starts on launch eve');
assert.match(component, /const LAST_DAY_EXCLUSIVE = '2027-12-21'/, 'the greeting remains visible through 20 December 2027');
assert.match(component, /today >= FIRST_DAY && today < LAST_DAY_EXCLUSIVE/, 'date window uses the visitor local calendar date and inclusive end date');
assert.match(component, /localDateKey\(new Date\(\)\)/, 'date boundaries are evaluated in the visitor local timezone');
assert.match(component, /wordsmith-new-year-2027-dismissed-v2/, 'the expanded message has a fresh dismissal key');
assert.match(component, /To everyone who has read a page/, 'the full community message is present');
assert.match(component, /To every writer:/, 'the message acknowledges writers');
assert.match(component, /To every reader:/, 'the message acknowledges readers');
assert.match(component, /With gratitude,/, 'the message includes a Wordsmith sign-off');
assert.match(styles, /new-year-greeting__masthead/, 'the greeting has a formal editorial masthead');
assert.match(styles, /prefers-reduced-motion:reduce/, 'the greeting respects reduced-motion preferences');
assert.match(styles, /:focus-visible/, 'the dismiss control has a visible keyboard focus state');
assert.equal(manifest.theme_color, '#11120f', 'installed app chrome uses the Midnight Gold charcoal');
assert.equal(manifest.background_color, '#11120f', 'installed app launch background uses the Midnight Gold charcoal');

console.log('PASS: New Year greeting dates, full message, accessibility and installed-app branding.');
