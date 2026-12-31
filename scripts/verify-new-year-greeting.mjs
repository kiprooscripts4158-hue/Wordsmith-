import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const component = readFileSync('src/components/NewYearGreeting.tsx', 'utf8');
const styles = readFileSync('src/new-year.css', 'utf8');
const app = readFileSync('src/App.tsx', 'utf8');
const manifest = JSON.parse(readFileSync('public/manifest.webmanifest', 'utf8'));

assert.match(component, /const FIRST_DAY = '2026-12-31'/);
assert.match(component, /const LAST_DAY_EXCLUSIVE = '2027-12-21'/);
assert.match(component, /today >= FIRST_DAY && today < LAST_DAY_EXCLUSIVE/);
assert.match(component, /localDateKey\(new Date\(\)\)/);
assert.match(component, /role="dialog" aria-modal="true"/);
assert.match(component, /Explore Wordsmith/);
assert.match(component, /setExplored\(true\)/);
assert.match(component, /Readers, join Wordsmith/);
assert.match(component, /Writers, bring your poems/);
assert.match(component, /literature Digispace where writers meet readers, criticism, and opportunities/);
assert.match(component, /Ex nihilo, nihil fit/);
assert.match(component, /is my mantra/);
assert.match(component, /new-year-banner/);
assert.match(component, /new-year-greeting__identity/);
assert.match(component, /✦|✧|✺/);
assert.match(component, /useEffect\(\(\) => \{\s*if \(!visible \|\| explored\) return;/, 'scroll lock only applies while the welcome overlay is open');
assert.match(component, /document\.body\.style\.overflow = 'hidden'/);
assert.match(styles, /new-year-banner/);
assert.match(styles, /new-year-greeting__action/);
assert.match(styles, /100svh/);
assert.match(app, /\{\['home','read','collection'\]\.includes\(portal\)&&<>\{portal==='home'&&<LaunchEdition onRead=/, 'the Issue No. 1 front page is only mounted on Home');
assert.match(app, /<NewYearGreeting\/><section id="library"/, 'the greeting banner sits immediately above the published collection');
assert.doesNotMatch(app, /<NewYearGreeting\s*\/>\s*\n\s*\{isOwner/, 'the greeting is not mounted as a blocking global overlay');
assert.equal(manifest.theme_color, '#11120f');
assert.equal(manifest.background_color, '#11120f');

assert.doesNotMatch(component, /Kiprotich Aron's Digispace/);
console.log('PASS: welcome escape, persistent collection invitation, reader/writer invitation, Digispace description, mantra, date window and conditional scroll lock.');
