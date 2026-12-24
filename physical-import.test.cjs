const assert=require('node:assert/strict');
const fs=require('node:fs');const vm=require('node:vm');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const js=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(js);console.log('PASS: complete application JavaScript parses');
const core=js.slice(js.indexOf('const PhysicalDraft'),js.indexOf('// ---------- NIR Excel import'));
const ctx=vm.createContext({});vm.runInContext(core+';this.P=PhysicalDraft;',ctx);const P=ctx.P;
let n=0;function test(name,fn){fn();n++;console.log('PASS:',name)}
function calc(row){return JSON.parse(JSON.stringify(P.calculate(row)))}
test('net weight and rounding',()=>assert.equal(P.percent(4.33,160.54,1.91),2.73));
test('zero weight remains a valid zero',()=>assert.equal(P.percent(0,100,2),0));
test('missing sieve is not zero',()=>assert.equal(P.percent('',100,2),null));
for(const [name,weight,total,tare] of [['zero net',1,2,2],['negative tare',1,100,-1],['missing tare',1,100,null],['negative sieve',-1,100,2],['oversized sieve',99,100,2],['infinite input',Infinity,100,2]])
 test(name,()=>assert.throws(()=>P.percent(weight,total,tare)));
test('pellet uses calculated fines and direct durability',()=>assert.deepEqual(calc({mode:'pellet',total:160.54,tare:1.91,fines:4.33,pdi:99.35}),{fines:2.73,pdi:99.35}));
test('mash uses three sieve columns',()=>assert.deepEqual(calc({mode:'mash',total:101,tare:1,s6:2,s610:30,s35:10}),{s6:2,s610:30,s35:10}));
test('crumbles use two sieves without durability',()=>assert.deepEqual(calc({mode:'crumble',total:102,tare:2,sA:3,sB:8,pdi:98}),{sA:3,sB:8}));
test('sieve totals cannot exceed net mass',()=>assert.throws(()=>calc({mode:'mash',total:100,tare:2,s6:50,s610:49})));
test('durability out of bounds',()=>assert.throws(()=>calc({mode:'pellet',pdi:101})));
test('corn remains separate',()=>assert.deepEqual(calc({mode:'cornFine',total:391.65,tare:1.84,s12:1.59}),{s12:0.41}));
test('traditional name and alias alignment',()=>assert.equal(P.resolveCode({label:'超肉后A'},[{code:'11252',name:'超肉後 A'}]),'11252'));
test('ambiguous exact names are not auto-matched',()=>assert.equal(P.resolveCode({label:'同名'},[{code:'1',name:'同名'},{code:'2',name:'同名'}]),null));
test('unmatched name remains unresolved',()=>assert.equal(P.resolveCode({label:'契約。南牧'},[{code:'107I2',name:'契約仔豬'}]),null));
// Execute original importer and new UI controller against minimal DOM, without cloud calls.
const elements=new Map();const el=s=>{if(!elements.has(s))elements.set(s,{value:'',checked:false,textContent:'',innerHTML:'',disabled:false,addEventListener(){},querySelectorAll(){return []}});return elements.get(s)};
const c=vm.createContext({console,structuredClone,Date,Map,Set,URL,document:{querySelector:el,querySelectorAll(){return []}},window:{addEventListener(){}},localStorage:{setItem(){}},FileReader:function(){}});
const fixture=process.argv[2]?JSON.parse(fs.readFileSync(process.argv[2],'utf8')):[['样品编号','M','CP','fat','品管編號','項目','粗細度','粗細度;含粉率','粗細度;堅牢度'],['肉后A 粒/散粒，12/18，C100001',11.68,20.1,8.94,'C000000','155桶',null,1.76,97.62]];
let setup=`const $=s=>document.querySelector(s);const esc=s=>String(s??''); const num=v=>v==null||v===''?null:Number(v);const nz=s=>String(s??'').normalize('NFKC').replace(/\\s+/g,'');\n`;
setup+=`const STD={'11262':{name:'肉后A'},'11252':{name:'超肉后A'},'13041':{name:'種19'},'11052':{name:'超肉后'},'11032':{name:'肉前 (粒)'},'11033':{name:'肉前 (碎粒)'}};\n`;
setup+=`const SLOTS=[{no:5,code:'11262',name:'肉后A',phys:[{k:'fines'},{k:'pdi'}]},{no:7,code:'11252',name:'超肉后A',phys:[{k:'fines'},{k:'pdi'}]},{no:10,code:'11033',name:'肉前碎',phys:[{k:'sA'},{k:'sB'}]},{no:4,code:'13041',name:'種19',phys:[{k:'s6'},{k:'s610'},{k:'s35'}]}]; const EXTRA_PHYS=[{k:'fines'},{k:'pdi'}];\n`;
setup+=`let cur={entries:{n5:{qc:'C100003',M:11.68,CP:20.1,F:8.94,p:{fines:8,pdi:70},raw:{fines:{w0:100,wf:8}}}},extras:[]},curDate='2026-12-22',dirty=false,aiOn=false;\nfunction slotFor(k){return k.startsWith('x')?{phys:EXTRA_PHYS}:SLOTS.find(s=>'n'+s.no===k)};function entry(k){return cur.entries[k]??={}};function saveDraft(){};function renderAll(){};function toast(){};function shrink(){};function productList(){};function aiReady(){return aiOn};\n`;
const importer=js.slice(js.indexOf('const nz='),js.indexOf('// ---------- AI recognition'));
// nz already supplied above, remove its one declaration from extracted importer.
const ui=js.slice(js.indexOf('// ---------- Handwritten physical analysis intake'),js.indexOf('// ---------- 標準表與已完成日報上傳'));
vm.runInContext(setup+core+importer.replace(/const nz=.*?;\n/,'')+ui,c);
const run=s=>vm.runInContext(s,c);c.fixture=fixture;
c.XLSX={read:()=>({SheetNames:['样本'],Sheets:{样本:{}}}),utils:{sheet_to_json:()=>fixture}};
(async()=>{
 for(const label of ['肉前 /散碎粒，12/23，C303001，田清廉','肉前／碎粒，12/23','肉前 (碎粒)，12/23','肉前碎，12/23']){c.sampleLabel=label;test('crumble alias maps to broiler slot: '+label,()=>assert.equal(run('matchLabel(sampleLabel)'),'n10'))}
 test('pellet stays separate',()=>assert.equal(run("matchLabel('肉前 /散粒，12/23')"),'new:11032'));
 test('crumble values map to sieves, not fines/durability',()=>assert.equal(JSON.stringify(run("mapPhys('n10',{phys:[null,7.87,6.53]})")),JSON.stringify({sA:7.87,sB:6.53})));
 const rows=await run('parseNir({arrayBuffer:async()=>new ArrayBuffer(0)})');
 test('all workbook sample rows parsed',()=>assert.equal(rows.length,fixture.length-1));
 test('QC ID extracted from sample label',()=>assert.equal(rows[0].qc,String(fixture[1][0]).match(/C\d{5,}/i)[0].toUpperCase()));
 run(`physicalRows=[{label:'肉后A',target:'n5',mode:'pellet',total:160.54,tare:1.91,fines:4.33,pdi:99.35,checked:true}];`);
 el('#physicalDate').value='2026-12-23';el('#physicalConfirm').checked=true;run('applyPhysical()');
 test('wrong date cannot change report',()=>assert.equal(run('cur.entries.n5.p.fines'),8));
 el('#physicalDate').value='2026-12-22';el('#physicalConfirm').checked=false;run('applyPhysical()');
 test('confirmation required',()=>assert.equal(run('cur.entries.n5.p.fines'),8));
 el('#physicalConfirm').checked=true;run('applyPhysical()');
 test('physical calculation reaches corresponding report entry',()=>assert.equal(run('cur.entries.n5.p.fines'),2.73));
 test('NIR chemistry preserved',()=>assert.equal(run('cur.entries.n5.CP'),20.1));
 test('stale raw weights cleared',()=>assert.equal(run('cur.entries.n5.raw'),undefined));
 test('raw source and date preserved for audit',()=>assert.equal(run('cur.entries.n5.physicalDraft.date'),'2026-12-22'));
 run(`physicalRows=[{label:'肉后A',target:'n5',mode:'pellet',total:100,tare:1,fines:4,pdi:98,checked:true},{label:'錯誤',target:'n7',mode:'pellet',total:1,tare:2,fines:3,checked:true}];`);el('#physicalConfirm').checked=true;run('applyPhysical()');
 test('invalid batch is atomic: no partial overwrite',()=>assert.equal(run('cur.entries.n5.p.fines'),2.73));
 test('QC mismatch cannot overwrite different batch',()=>assert.throws(()=>run(`physicalValidate({target:'n5',qc:'C999999',mode:'pellet',pdi:98})`)));
 console.log(`${n} tests passed`);
})().catch(e=>{console.error(e);process.exitCode=1});
// Full startup smoke test: DOM is stubbed, external services return empty data.
const nodes=new Map();function nodeFor(s){if(!nodes.has(s))nodes.set(s,{value:'',checked:false,innerHTML:'',textContent:'',dataset:{},classList:{toggle(){}},addEventListener(){},querySelectorAll(){return []},querySelector(k){return nodeFor(s+' '+k)}});return nodes.get(s)};
const boot=vm.createContext({console,structuredClone,Date,Map,Set,URL,setTimeout,clearTimeout,window:{addEventListener(){}},document:{querySelector:nodeFor,querySelectorAll(){return []},addEventListener(){}},localStorage:{getItem(){return null},setItem(){},removeItem(){}},fetch:async(url,opts)=>({json:async()=>({ok:true,data:JSON.parse(opts?.body||'{}').fn==='listDays'?[]:null})})});
vm.runInContext(js,boot);
setImmediate(()=>{assert.ok(nodes.get('#groups').innerHTML.includes('產蛋高峰前期'));assert.equal(nodes.get('#physicalGo').disabled,true);assert.ok(nodes.get('#physicalMsg').textContent.includes('尚未啟用'));console.log('PASS: complete app boots, renders report and reports AI configuration');});
// Monthly data payload must reach writeData_, rather than the similarly named detail-row array.
const backend=vm.createContext({LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})}});
vm.runInContext(fs.readFileSync(__dirname+'/Code.gs','utf8'),backend);
vm.runInContext(`let monthlyWritten=null;const sh={getLastRow:()=>0,appendRow(){},getRange:()=>({setValues(){return this},setFontWeight(){return this},sort(){}})};daysSheet_=()=>sh;rowsSheet_=()=>sh;writeData_=x=>monthlyWritten=x;saveDay('2026-12-22','{}',[],[[]],{ok:1,n:1},'MONTHLY-PAYLOAD');`,backend);
assert.equal(vm.runInContext('monthlyWritten',backend),'MONTHLY-PAYLOAD');console.log('PASS: monthly data payload preserved when saving a day');
