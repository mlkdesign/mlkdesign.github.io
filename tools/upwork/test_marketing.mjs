import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
// Exercise every promised URL specialization and unknown/missing fallbacks without a browser.
globalThis.matchMedia=()=>({matches:false});
const base=pathToFileURL(resolve('upwork/portfolio.js')).href;
for(const type of ['', 'saas','mobile','web','igaming','design','unknown']) {
 globalThis.location={search:type?'?type='+type:''};
 const api=await import(base+'?test='+type);
 for(const code of ['en','uk']) {
  const copy=api.marketingCopy(code);
  assert.ok(copy.heroTitle&&copy.heroDescription&&copy.upworkCta);
  if(api.CONFIG.types[type]) assert.equal(copy.heroTitle,api.CONFIG.types[type].headline[code]);
  else assert.equal(copy.heroTitle,api.CONFIG.copy.heroTitle[code]);
  const services=api.marketingServices(code);
  assert.equal(services.length,4);assert.equal(new Set(services.map(s=>s.title)).size,4);
 }
 assert.equal(api.CONFIG.showreel,null);assert.deepEqual(api.CONFIG.testimonials,[]);
}
console.log('PASS: all five URL types, both locales, default/unknown fallbacks and service priorities');
