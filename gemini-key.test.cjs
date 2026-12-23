const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(source);
const code=source.slice(source.indexOf('// ---------- Per-page Gemini API key'),source.indexOf('// ---------- Handwritten physical analysis intake'));
const nodes=new Map(),handlers={},calls=[],stored=[];
const $=s=>{if(!nodes.has(s))nodes.set(s,{value:'',innerHTML:'',textContent:'',disabled:false,addEventListener(){}});return nodes.get(s)};
const ctx=vm.createContext({$,URL,window:{addEventListener:(k,f)=>handlers[k]=f},AbortController,setTimeout,clearTimeout,console,localStorage:{setItem:(...x)=>stored.push(x)},sessionStorage:{setItem:(...x)=>stored.push(x)}});
vm.runInContext(`let aiOn=false,aiFiles=[{}];const esc=s=>String(s).replace(/[<>]/g,'');function updatePhysicalService(){};function gs(fn,...args){this.fallback={fn,args};return Promise.resolve('BACKEND')};`+code,ctx);
const run=s=>vm.runInContext(s,ctx),secret='test_key_for_unit_checks_only_12345';
const models=[{name:'models/gemini-unit-flash',displayName:'Unit Flash',supportedGenerationMethods:['generateContent']},{name:'models/gemini-unit-pro',supportedGenerationMethods:['generateContent']},{name:'models/gemini-unit-flash-preview',supportedGenerationMethods:['generateContent']},{name:'models/gemini-unit-tts',supportedGenerationMethods:['generateContent']},{name:'models/gemini-embedding-unit',supportedGenerationMethods:['embedContent']}];
const installFetch=()=>ctx.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>options.method==='GET'?{models}:{candidates:[{finishReason:'STOP',content:{parts:[{text:'[{"label":"範例"}]'}]}}]}}};
let count=0;function test(n,f){f();count++;console.log('PASS:',n)}
(async()=>{
 $('#geminiKey').value=secret;run('setBrowserApiKey()');
 test('key enables recognition',()=>assert.equal(run('aiReady()'),true));
 test('password input cleared after applying',()=>assert.equal($('#geminiKey').value,''));
 test('no local or session persistence',()=>assert.equal(stored.length,0));
 test('key not in status',()=>assert.ok(!$('#geminiKeyStatus').textContent.includes(secret)));
 installFetch();const result=await run(`extractAi('read image',[{mime:'image/jpeg',data:'TEST_IMAGE'}])`);
 test('model discovered before generation',()=>{assert.equal(calls[0].options.method,'GET');assert.ok(calls[0].url.startsWith('https://generativelanguage.googleapis.com/v1beta/models?'))});
 test('generation uses actual discovered model, not a fixed default',()=>assert.equal(calls[1].url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-unit-flash:generateContent'));
 test('unsupported models excluded and stable flash preferred',()=>{assert.equal(run('availableGeminiModels.length'),3);assert.equal($('#geminiModel').value,'gemini-unit-flash')});
 test('JSON reaches caller',()=>assert.equal(result,'[{"label":"範例"}]'));
 test('key only in request headers',()=>{for(const c of calls){assert.equal(c.options.headers['x-goog-api-key'],secret);assert.ok(!c.url.includes(secret));assert.ok(!String(c.options.body).includes(secret))}});
 test('image only in generation body',()=>assert.equal(JSON.parse(calls[1].options.body).contents[0].parts[1].inline_data.data,'TEST_IMAGE'));
 test('no key sent to Apps Script',()=>assert.equal(ctx.fallback,undefined));
 await run("geminiRequest('',[],true)");test('connection test refreshes list without sending images',()=>{assert.equal(calls[2].options.method,'GET');assert.equal(calls[2].options.body,undefined)});
 $('#geminiModel').value='gemini-unit-pro';await run("geminiRequest('p',[])");test('user model selection respected',()=>assert.ok(calls.at(-1).url.includes('/gemini-unit-pro:')));
 $('#geminiModel').value='gemini-missing-model';await assert.rejects(run("geminiRequest('p',[])"),/下拉選單/);console.log('PASS: missing model cannot be submitted');count++;
 $('#geminiModel').value='gemini-unit-flash';
 ctx.fetch=async()=>({ok:false,status:403,json:async()=>({error:{message:secret}})});
 let message='';try{await run("geminiRequest('p',[])")}catch(e){message=e.message}
 test('HTTP errors never echo key material',()=>{assert.ok(message.includes('權限'));assert.ok(!message.includes(secret))});
 // Pagination includes later pages and removes duplicates.
 ctx.fetch=async(url)=>({ok:true,json:async()=>url.includes('pageToken=NEXT')?{models:[models[0],{name:'models/gemini-new-flash',supportedGenerationMethods:['generateContent']}]}:{models:[models[0]],nextPageToken:'NEXT'}});
 await run('loadGeminiModels(true)');test('model list pagination and deduplication',()=>assert.equal(run('availableGeminiModels.length'),2));
 $('#geminiKeyClear').onclick();test('clear resets model cache and key',()=>{assert.equal(run('aiReady()'),false);assert.equal(run('availableGeminiModels.length'),0);assert.equal($('#geminiModel').value,'')});
 run('aiOn=true');assert.equal(await run("extractAi('p',[])"),'BACKEND');test('backend fallback preserved',()=>assert.equal(ctx.fallback.fn,'aiExtract'));
 $('#geminiKey').value=secret;run('setBrowserApiKey()');handlers.pagehide();test('leaving page clears key',()=>assert.equal(run('browserApiKey'),''));
 $('#geminiKey').value='short';assert.throws(()=>run('setBrowserApiKey()'),/完整/);test('invalid key rejected and cleared',()=>assert.equal($('#geminiKey').value,''));
 $('#geminiKey').value=secret;run('setBrowserApiKey()');installFetch();await run('loadGeminiModels()');
 ctx.fetch=async(url,options)=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'}))));
 const pending=run("geminiRequest('p',[])");await new Promise(r=>setImmediate(r));$('#geminiKeyClear').onclick();await assert.rejects(pending,/取消/);console.log('PASS: clearing key cancels generation request');count++;
 $('#geminiKey').value=secret;run('setBrowserApiKey()');const listing=run('loadGeminiModels()');$('#geminiKeyClear').onclick();await assert.rejects(listing,/取消/);test('cancelled discovery does not restore cleared models',()=>assert.equal(run('availableGeminiModels.length'),0));

 // Simulate the reported 503 response; do not contact Google or spend API quota.
 run('const actualRetryWait=waitGeminiRetry;let retryDelays=[];waitGeminiRetry=async ms=>{retryDelays.push(ms)};');
 let attempts=0;ctx.fetch=async()=>({ok:++attempts===3,status:attempts===3?200:503});
 const retryResponse=await run("fetchGeminiWithRetry('https://generativelanguage.googleapis.com/v1beta/models/test:generateContent',{signal:new AbortController().signal})");
 test('503 retries twice then returns successful response',()=>{assert.equal(attempts,3);assert.equal(retryResponse.ok,true)});
 test('retry backoff increases and is bounded',()=>{const delays=run('retryDelays');assert.ok(delays[0]>=2000&&delays[0]<2500);assert.ok(delays[1]>=4000&&delays[1]<4500)});
 attempts=0;ctx.fetch=async()=>{attempts++;return {ok:false,status:503}};
 const failedResponse=await run("fetchGeminiWithRetry('https://generativelanguage.googleapis.com/test',{signal:new AbortController().signal})");
 test('persistent 503 stops after three total attempts',()=>{assert.equal(attempts,3);assert.equal(failedResponse.status,503)});
 for(const status of [400,401,403,404,429]){attempts=0;ctx.fetch=async()=>{attempts++;return {ok:false,status}};await run("fetchGeminiWithRetry('https://generativelanguage.googleapis.com/test',{signal:new AbortController().signal})");test('does not retry HTTP '+status,()=>assert.equal(attempts,1))}
 attempts=0;ctx.fetch=async()=>{attempts++;return {ok:false,status:503,headers:{get:()=> '120'}}};await run("fetchGeminiWithRetry('https://generativelanguage.googleapis.com/test',{signal:new AbortController().signal})");
 test('does not retry before long Retry-After interval',()=>assert.equal(attempts,1));
 run('waitGeminiRetry=actualRetryWait;this.waitAbort=new AbortController()');const waitPending=run('waitGeminiRetry(5000,waitAbort.signal)');run('waitAbort.abort()');await assert.rejects(waitPending,e=>e.name==='AbortError');test('cancel interrupts retry delay immediately',()=>true);
 console.log(count+' key and model tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
