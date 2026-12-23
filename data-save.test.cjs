const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync(__dirname+'/index.html','utf8').match(/<script>([\s\S]*?)<\/script>/)[1];
const nodes=new Map(),calls=[],cleared=[];
function $(s){if(!nodes.has(s))nodes.set(s,{value:'',checked:false,innerHTML:'',textContent:'',disabled:false,dataset:{},classList:{toggle(){}},addEventListener(){},querySelectorAll(){return []},querySelector(k){return $(s+' '+k)}});return nodes.get(s)}
let remote=[],fail='',hold=null;
const ctx=vm.createContext({console,structuredClone,Date,Map,Set,URL,setTimeout,clearTimeout,window:{addEventListener(){}},document:{querySelector:$,querySelectorAll(){return []},addEventListener(){}},localStorage:{getItem(){return null},setItem(){},removeItem(k){cleared.push(k)}},fetch:async(url,opts)=>{
 const r=JSON.parse(opts.body);calls.push(r);if(r.fn===fail)throw Error('模擬連線失敗');if(r.fn==='listDays'&&hold)await hold;
 return {json:async()=>({ok:true,data:r.fn==='listDays'?remote:r.fn==='saveDay'||r.fn==='saveData'?'ok':null})};
}});
vm.runInContext(source,ctx);const run=s=>vm.runInContext(s,ctx);
const fixture=(date,M=11)=>({date,entries:{n4:{mfg:'12.24',qc:'C000004',item:'107桶',M,CP:17.1,F:5.4,p:{s6:0,s610:32.34,s35:13.48,bd:0.64}},n5:{mfg:'12.24',qc:'C000005',M:11.2,CP:20,F:8,p:{fines:2.1,pdi:98.1}},n2:{ns:true,M:99,p:{s6:99}}},extras:[{id:'xtest',code:'11042',qc:'CEXTRA',M:12,p:{fines:0,pdi:97}}]});
let n=0;function test(name,f){f();console.log('PASS:',name);n++}
function setDay(day){ctx.fixture=day;run('curDate=fixture.date;cur=structuredClone(fixture);dirty=true;days={}');calls.length=0;cleared.length=0}
(async()=>{
 await new Promise(r=>setImmediate(r));setDay(fixture('2026-12-24'));remote=[JSON.stringify(fixture('2026-12-22')),JSON.stringify(fixture('2026-11-16'))];
 await $('#saveData').onclick();
 test('button explicitly persists day then data through existing backend',()=>assert.deepEqual(calls.map(c=>c.fn),['listDays','saveDay','saveData']));
 const payload=JSON.parse(calls[2].args[0]),grid=payload.grid;
 test('correct ROC monthly sheet',()=>assert.equal(payload.name,'data 115.12'));
 test('NIR chemistry, physical values, metadata, zero, extras all copied to Excel columns',()=>{const mash=grid.find(r=>r[3]==='C000004'&&r[0]==='12/24');assert.equal(mash[2],'12.24');assert.equal(mash[5],'107桶');assert.equal(mash[7],11);assert.equal(mash[9],17.1);assert.equal(mash[11],5.4);assert.deepEqual(Array.from(mash.slice(16)),[0,32.34,13.48,0.64]);const pellet=grid.find(r=>r[3]==='C000005'&&r[0]==='12/24');assert.equal(pellet[18],2.1);assert.equal(pellet[19],98.1);const other=grid.find(r=>r[3]==='CEXTRA'&&r[0]==='12/24');assert.equal(other[13],0);assert.equal(other[15],97)});
 test('other dates retained, other months excluded from data',()=>{assert.ok(grid.some(r=>r[0]==='12/22'));assert.ok(!grid.some(r=>r[0]==='11/16'));assert.ok(run("days['2026-11-16']"))});
 test('NO SAMPLE stale values excluded and statistics remain formulas',()=>{assert.ok(!grid.some(r=>r.includes(99)));assert.ok(grid.some(r=>String(r[7]).includes('AVERAGE(')))});
 test('success shown and saved draft cleared',()=>{assert.match($('#dataSaveStatus').textContent,/已將 2026-12-24.*data 115.12/);assert.equal(run('dirty'),false);assert.equal(cleared.length,1)});
 remote=Object.values(run('days')).map(JSON.stringify);run('cur.entries.n4.M=12;dirty=true');calls.length=0;await $('#saveData').onclick();
 const updated=JSON.parse(calls[2].args[0]).grid.filter(r=>r[3]==='C000004'&&r[0]==='12/24');
 test('repeat click updates selected day without duplicates',()=>{assert.equal(updated.length,1);assert.equal(updated[0][7],12)});
 setDay(fixture('2026-12-24'));let release;hold=new Promise(r=>release=r);const pending=$('#saveData').onclick();await $('#saveData').onclick();
 test('double clicks blocked and both save controls disabled',()=>{assert.equal(calls.length,1);assert.equal($('#save').disabled,true);assert.equal($('#saveData').disabled,true)});
 run('cur.entries.n4.M=13;dirty=true');release();hold=null;await pending;
 test('edits during network wait remain unsaved draft',()=>{assert.equal(run('cur.entries.n4.M'),13);assert.equal(run('dirty'),true);assert.equal(cleared.length,0)});
 setDay(fixture('2026-12-24'));fail='listDays';await $('#saveData').onclick();
 test('history read failure stops writes and preserves draft',()=>{assert.deepEqual(calls.map(c=>c.fn),['listDays']);assert.equal(run('dirty'),true);assert.equal($('#saveData').disabled,false)});
 fail='';remote=['INVALID JSON'];calls.length=0;await $('#saveData').onclick();
 test('malformed historical data cannot trigger monthly overwrite',()=>assert.deepEqual(calls.map(c=>c.fn),['listDays']));
 remote=[];fail='saveDay';calls.length=0;await $('#saveData').onclick();
 test('day failure stops data overwrite',()=>assert.deepEqual(calls.map(c=>c.fn),['listDays','saveDay']));
 fail='saveData';calls.length=0;await $('#saveData').onclick();
 test('data failure accurately reports partial save and preserves draft for retry',()=>{assert.match($('#dataSaveStatus').textContent,/日報已儲存，但 data 寫入失敗/);assert.equal(run('dirty'),true);assert.equal(cleared.length,0)});
 fail='';calls.length=0;await $('#saveData').onclick();
 test('retry completes normally',()=>{assert.equal(run('dirty'),false);assert.match($('#dataSaveStatus').textContent,/已將/)});
 console.log(n+' data save checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
