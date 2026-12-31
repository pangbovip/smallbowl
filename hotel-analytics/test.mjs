import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import worker from './worker.mjs';

const origin = 'https://chinavisit.org';
const req = (body, o = {}) => new Request(origin + '/api/hotel-click', {method:'POST', headers:{Origin:origin,'Content-Type':'application/json',...o}, body:JSON.stringify(body)});
test('one aggregate event, no personal information', async () => {
  const recorded = [];
  const env = {HOTEL_CLICKS: {writeDataPoint: x => recorded.push(x)}};
  assert.equal((await worker.fetch(req({provider:'trip',lang:'ja',placement:'top'}),env)).status,204);
  assert.deepEqual(recorded,[{indexes:['trip:ja:top'],blobs:['trip','ja','top'],doubles:[1]}]);
  assert.equal((await worker.fetch(req({provider:'trip',lang:'ja',placement:'top',email:'not-allowed'}),env)).status,400);
  assert.equal((await worker.fetch(req({provider:'bad',lang:'ja',placement:'top'}),env)).status,400);
  assert.equal((await worker.fetch(req({provider:'agoda',lang:'ko',placement:'body'},{Origin:'https://example.org'}),env)).status,403);
  assert.equal(recorded.length,1);
  assert.equal((await worker.fetch(new Request(origin + '/api/hotel-click',{headers:{Origin:origin}}),env)).status,405);
});
test('event listener preserves normal navigation and rejects synthetic/invalid events', () => {
  const listeners={}, events=[];
  const ctx={document:{addEventListener:(key,fn)=>listeners[key]=fn},window:{},fetch:(url,opts)=>{events.push([url,JSON.parse(opts.body),opts.credentials,opts.keepalive]);return Promise.resolve();}};
  vm.runInNewContext(fs.readFileSync('hotel-tracking.js','utf8'),ctx);
  const event=(provider,lang,placement,override={})=>({isTrusted:true,type:'click',defaultPrevented:false,target:{closest:()=>({dataset:{hotelProvider:provider,hotelLang:lang,hotelPlacement:placement}})},...override});
  listeners.click(event('trip','en','top'));
  listeners.click(event('agoda','ja','body'));
  listeners.auxclick(event('whatsapp','ko','top',{type:'auxclick',button:1}));
  listeners.click(event('trip','en','top',{isTrusted:false}));
  listeners.click(event('unknown','en','top'));
  listeners.auxclick(event('trip','en','top',{type:'auxclick',button:2}));
  const endpoint='https://chinavisit-hotel-clicks.pangbo-vip.workers.dev/api/hotel-click';
  assert.deepEqual(events,[[endpoint,{provider:'trip',lang:'en',placement:'top'},'omit',true],[endpoint,{provider:'agoda',lang:'ja',placement:'body'},'omit',true],[endpoint,{provider:'whatsapp',lang:'ko',placement:'top'},'omit',true]]);
});
test('no analytics configured is harmless', () => {
  const listeners={};
  vm.runInNewContext(fs.readFileSync('hotel-tracking.js','utf8'),{document:{addEventListener:(k,f)=>listeners[k]=f},window:{}});
  assert.doesNotThrow(()=>listeners.click({type:'click',isTrusted:true,target:{closest:()=>({dataset:{hotelProvider:'trip',hotelLang:'en',hotelPlacement:'top'}})}}));
});

test('CORS and isolated QA', async () => {
  const recorded=[];
  const env={HOTEL_CLICKS:{writeDataPoint:x=>recorded.push(x)}};
  const preflight=await worker.fetch(new Request(origin+'/api/hotel-click',{method:'OPTIONS',headers:{Origin:origin}}),env);
  assert.equal(preflight.status,204);
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'),origin);
  assert.equal((await worker.fetch(req({provider:'qa',lang:'en',placement:'top'}),env)).status,400);
  const qa=new Request(origin+'/api/hotel-click-qa',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({provider:'qa',lang:'en',placement:'top'})});
  assert.equal((await worker.fetch(qa,env)).status,204);
  assert.equal(recorded[0].blobs[0],'qa');
  assert.equal((await worker.fetch(new Request(origin+'/health'),env)).status,200);
});
