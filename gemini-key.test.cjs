const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/index.html','utf8'),source=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const code=source.slice(source.indexOf('// ---------- Per-page Gemini API key'),source.indexOf('// ---------- Handwritten physical analysis intake'));
const nodes=new Map(),handlers={},calls=[],stored=[];
const $=s=>{if(!nodes.has(s))nodes.set(s,{value:'',textContent:'',disabled:false,addEventListener(){}});return nodes.get(s)};
const ctx=vm.createContext({$,window:{addEventListener:(k,f)=>handlers[k]=f},AbortController,setTimeout,clearTimeout,console,localStorage:{setItem:(...x)=>stored.push(x)},sessionStorage:{setItem:(...x)=>stored.push(x)}});
vm.runInContext(`let aiOn=false,aiFiles=[{}];function updatePhysicalService(){};function gs(fn,...args){this.fallback={fn,args};return Promise.resolve('BACKEND')};`+code,ctx);
const run=s=>vm.runInContext(s,ctx),secret='test_key_for_unit_checks_only_12345';
$('#geminiModel').value='gemini-2.5-flash';
let count=0;function test(n,f){f();count++;console.log('PASS:',n)}
(async()=>{
 $('#geminiKey').value=secret;run('setBrowserApiKey()');
 test('key enables both recognition routes',()=>assert.equal(run('aiReady()'),true));
 test('password input is cleared after applying',()=>assert.equal($('#geminiKey').value,''));
 test('key is never persisted to local or session storage',()=>assert.equal(stored.length,0));
 test('key not in report DOM status',()=>assert.ok(!$('#geminiKeyStatus').textContent.includes(secret)));
 ctx.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({candidates:[{finishReason:'STOP',content:{parts:[{text:'[{"label":"範例"}]'}]}}]})}};
 const result=await run(`extractAi('read image',[{mime:'image/jpeg',data:'TEST_IMAGE'}])`);
 test('Gemini JSON reaches caller',()=>assert.equal(result,'[{"label":"範例"}]'));
 test('request uses fixed Google endpoint',()=>assert.equal(calls[0].url,'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent'));
 test('key only in request header, not URL/body',()=>{assert.equal(calls[0].options.headers['x-goog-api-key'],secret);assert.ok(!calls[0].url.includes(secret));assert.ok(!calls[0].options.body.includes(secret))});
 test('image is in direct Google request',()=>assert.equal(JSON.parse(calls[0].options.body).contents[0].parts[1].inline_data.data,'TEST_IMAGE'));
 test('key never sent to Apps Script',()=>assert.equal(ctx.fallback,undefined));
 ctx.fetch=async(url,options)=>{calls.push({url,options});return {ok:true,json:async()=>({supportedGenerationMethods:['generateContent']})}};
 await run("geminiRequest('',[],true)");
 test('connection test sends no image or generation request',()=>{assert.equal(calls[1].options.method,'GET');assert.equal(calls[1].options.body,undefined);assert.ok(!calls[1].url.includes(':generateContent'))});
 ctx.fetch=async()=>({ok:false,status:403,json:async()=>({error:{message:secret}})});
 let message='';try{await run("geminiRequest('p',[])")}catch(e){message=e.message}
 test('HTTP errors never echo provider key material',()=>{assert.ok(message.includes('權限'));assert.ok(!message.includes(secret))});
 $('#geminiModel').value='gemini-2.5-flash/../../other';
 await assert.rejects(run("geminiRequest('p',[])"),/模型名稱/);console.log('PASS: malformed model cannot redirect requests');count++;
 $('#geminiModel').value='gemini-2.5-flash';
 $('#geminiKeyClear').onclick();test('clear removes key and disables unconfigured AI',()=>assert.equal(run('aiReady()'),false));
 run('aiOn=true');test('backend remains usable after local key cleared',()=>assert.equal(run('aiReady()'),true));
 assert.equal(await run("extractAi('p',[])"),'BACKEND');test('backend fallback receives only prompt and images',()=>assert.equal(ctx.fallback.fn,'aiExtract'));
 $('#geminiKey').value=secret;run('setBrowserApiKey()');handlers.pagehide();test('leaving page clears in-memory key',()=>assert.equal(run('browserApiKey'),''));
 $('#geminiKey').value='short';assert.throws(()=>run('setBrowserApiKey()'),/完整/);test('invalid input rejected and cleared',()=>assert.equal($('#geminiKey').value,''));
 // Clearing a key cancels an outstanding request and prevents a later result.
 $('#geminiKey').value=secret;run('setBrowserApiKey()');
 ctx.fetch=async(url,options)=>new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(Object.assign(new Error('aborted'),{name:'AbortError'}))));
 const pending=run("geminiRequest('p',[])");$('#geminiKeyClear').onclick();await assert.rejects(pending,/取消/);console.log('PASS: clearing key cancels pending requests');count++;
 console.log(count+' key settings tests passed');
})().catch(e=>{console.error(e);process.exitCode=1});
