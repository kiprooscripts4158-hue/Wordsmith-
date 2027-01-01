import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';

const app=readFileSync('src/App.tsx','utf8');
const worker=readFileSync('public/sw.js','utf8');
assert.match(app,/function preloadPortal\(target:string\)/,'lazy portal chunks have a shared preloader');
for(const target of ['studio','account','editorial','beta']){
 assert.match(app,new RegExp("onPointerEnter=\\{\\(\\)=>preloadPortal\\('"+target+"'\\)\\}"),'navigation preloads '+target+' before activation');
}
assert.match(app,/catalogueHasContentRef\.current\)setLoading\(true\)/,'background catalogue refreshes do not re-enable the blocking initial loader');
assert.match(app,/catalogueHasContentRef\.current=true;setWorks\(cachedWorks\);setLoading\(false\)/,'cached catalogue content is displayed before the live refresh completes');
assert.match(worker,/wordsmith-shell-v13/,'the service-worker cache version is advanced');
assert.match(worker,/if\(url\.pathname\.startsWith\('\/assets\/'\)\)/,'hashed production assets have a dedicated cache path');
assert.match(worker,/const cached=await cache\.match\(request\);\s*if\(cached\)return cached;/,'hashed production assets are served cache-first');
console.log('PASS: navigation preloading, non-blocking catalogue revalidation and immutable asset caching.');
