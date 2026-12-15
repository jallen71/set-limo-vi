const fs=require('node:fs'), vm=require('node:vm'), assert=require('node:assert/strict'), crypto=require('node:crypto').webcrypto;
const read=n=>fs.readFileSync(require('node:path').join(__dirname,'..',n+'.html'),'utf8'), pair=['index','booking'];
function extract(s){
 const start=s.indexOf('function createReceiptParams() {'); const end=s.indexOf('async function submitBookingRequest() {', start);
 const rest=s.slice(end); const after=rest.search(/\n\s{6,8}function (?:setSubmittingState|requirePolicyCheck)\(/);
 assert.ok(start>=0&&end>start&&after>0); return s.slice(start,end)+rest.slice(0,after)+'\nthis.run=submitBookingRequest';
}
function maker(s,fail,rt=true){
 const sent=[];const emailjs={async send(service,kind,p){sent.push({kind,value:JSON.parse(JSON.stringify(p))});if(kind===fail)throw Error('injected mail failure');}};
 const ctx={window:{crypto,emailjs},emailjs,EMAILJS_SERVICE_ID:'X',EMAILJS_ADMIN_TEMPLATE_ID:'ADMIN',EMAILJS_CUSTOMER_TEMPLATE_ID:'CUSTOMER',buildTemplateParams:()=>({date:'01/12/2027',time:'3:30 PM',return_time:rt?'5:30 PM':'Not applicable.',details:'Fictional test',route:'Airport to Red Hook',passengers:'4'}),setTimeout:f=>f(),console:{error(){}}};
 vm.createContext(ctx);vm.runInContext(extract(s),ctx);return {send:ctx.run,sent};
}
(async()=>{
 let checked=0;
 for(const k of pair){
 const s=read(k);for(const m of s.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);assert.match(s,/<label[^>]*>[^<]*\(St. Thomas time\)<\/label>/);checked++;
 let a=maker(s);let raw=await a.send();let p=raw.receipt??raw;const id=p.request_id;assert.match(id,/^SET-[0-9A-F]{16}$/);assert.ok(a.sent.every(x=>x.value.request_id===id&&x.value.details.includes(id)));assert.equal(a.sent.length,k==='index'?2:1);checked++;
 assert.equal(p.time,'3:30 PM St. Thomas time');assert.equal(p.return_time,'5:30 PM St. Thomas time');assert.equal(s.includes('Pending confirmation. No ride has been reserved yet.'),true);checked++;
 a=maker(s,'ADMIN');await assert.rejects(a.send());assert.equal(a.sent.length,1);checked++;
 a=maker(s,undefined,false);raw=await a.send();p=raw.receipt??raw;assert.notEqual(id,p.request_id);assert.equal(p.return_time,'Not applicable.');checked++;
 if(k==='index'){a=maker(s,'CUSTOMER');raw=await a.send();assert.equal(raw.customerEmailSent,false);assert.equal(raw.adminEmailSent,true);assert.equal(raw.receipt.request_id,a.sent[0].value.request_id);checked++;
 const start=s.indexOf('const receipt = document.getElementById("request-receipt");'),end=s.indexOf('receipt.focus();',start)+'receipt.focus();'.length;
 const nodes=Object.fromEntries(['request-receipt','request-receipt-details','request-receipt-echo'].map(id=>[id,{hidden:true,focus(){this.focused=true;}}]));
 vm.runInNewContext(s.slice(start,end),{document:{getElementById:id=>nodes[id]},sendResult:raw});assert.equal(nodes['request-receipt'].hidden,false);assert.ok(nodes['request-receipt-details'].textContent.includes(raw.receipt.request_id));assert.match(nodes['request-receipt-echo'].textContent,/could not be emailed/);checked++;
 const dn=s.match(/const selectedDate = ([^;]+);/)[1];const date=vm.runInNewContext(dn,{bookingDate:{value:'2027-01-12'},bookingTime:{value:'15:30'}});assert.equal(date.toISOString(),'2027-01-12T19:30:00.000Z');checked++;
 } else {const line=s.match(/document.getElementById\('successRequestReference'\).textContent = [^;]+;/)[0];const node={};vm.runInNewContext(line,{document:{getElementById:()=>node},receipt:p});assert.equal(node.textContent,'Request ID: '+p.request_id);checked++;}
 }
 console.log(checked+' no-send checks passed across both forms');
})().catch(err=>{console.error(err);process.exit(1)});