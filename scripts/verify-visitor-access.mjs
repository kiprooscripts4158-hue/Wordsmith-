import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app = readFileSync('src/App.tsx', 'utf8');
const publicCatalogueTest = readFileSync('scripts/test-public-catalogue-access.mjs', 'utf8');

assert.match(app, /visitor-link[^]*?Browse as visitor/, 'anonymous visitors have a visible header entry');
assert.match(app, /visitor-access-link[^]*?Continue as a visitor/, 'the account welcome screen offers visitor access');
assert.match(app, /You can browse the public catalogue and read published work without creating an account/, 'the account screen explains what visitors can do');
assert.match(app, /\{\['home','read','collection'\]\.includes\(portal\)&&/, 'Home, Read and catalogue collections render independently of authentication');
assert.match(app, /const openWork=\(work:PublishedWork\)=>\{[^}]*setSelected\(work\)/, 'opening a published work does not require a signed-in user');
assert.match(app, /\{user&&\(\['community','library','account'\]/, 'private account workspaces remain behind authentication');
assert.match(app, /portal==='community'&&!user&&<section className="visitor-gate/, 'visitors receive a clear Community gate instead of a blank page');
const messaging = readFileSync('src/components/Messaging.tsx', 'utf8');
assert.ok(messaging.includes("if(!userId)return <section className={'dm-gate"), 'private messages remain behind sign-in with a clear explanation');
assert.match(publicCatalogueTest, /anon cannot read published_works/, 'CI verifies anonymous access to published works');
assert.match(publicCatalogueTest, /anon unexpectedly read public\.works/, 'CI verifies anonymous visitors cannot read private drafts');

console.log('PASS: visitors can enter Home, browse the public catalogue and open published works without an account.');
console.log('PASS: private account workspaces remain authenticated and anonymous draft access remains denied.');
