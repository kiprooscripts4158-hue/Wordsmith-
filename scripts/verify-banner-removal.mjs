import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';

const app=readFileSync('src/App.tsx','utf8');
const main=readFileSync('src/main.tsx','utf8');
assert.doesNotMatch(app,/NewYearGreeting|new-year-banner|new-year-greeting/,'the New Year greeting and banner are removed from the application');
assert.doesNotMatch(main,/new-year\.css/,'the New Year stylesheet is no longer loaded');
assert.equal(existsSync('src/components/NewYearGreeting.tsx'),false,'the unused New Year greeting component is removed');
assert.equal(existsSync('src/new-year.css'),false,'the unused New Year stylesheet is removed');
console.log('PASS: New Year greeting, banner, component and stylesheet are removed.');
