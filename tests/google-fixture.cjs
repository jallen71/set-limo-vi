const vm = require('node:vm');
const fs = require('node:fs');
const {createHash,randomUUID} = require('node:crypto');
function fixture(options={}) {
 const columns=['Ref','Request key','Payload hash','Received UTC','Received AST day','Status','Dispatch email','Customer email','Request JSON'];
 const rows=[columns], mail=[];
 const settings={SET_MODE:options.live?'LIVE':'TEST',SET_SHEET_ID:'isolated',SET_TEST_RECIPIENT:'rider@example.invalid',
   SET_RECAPTCHA_SECRET:'fixture-secret',SET_PUBLIC_HOST:'set.example.invalid',...options.settings};
 const sheet={getLastRow:()=>rows.length,appendRow:row=>{if(options.failStore)throw Error('disk');rows.push([...row])},
  getRange:(row,col,n=1,width=1)=>({
   getValues:()=>rows.slice(row-1,row-1+n).map(r=>r.slice(col-1,col-1+width)),
   setValues:v=>{for(let j=0;j<v.length;j++)for(let k=0;k<v[j].length;k++)rows[row-1+j][col-1+k]=v[j][k]},
   createTextFinder:value=>{const result=()=>rows.slice(row-1,row-1+n).map((r,i)=>r[col-1]===value?{getRow:()=>i+row}:null).filter(Boolean);
    const finder={matchCase:()=>finder,matchEntireCell:()=>finder,findNext:()=>result()[0]??null,findAll:result};return finder}
  })};
 let response;
 class FixedDate extends Date { constructor(...args){super(...(args.length?args:['2026-12-14T03:30:00Z']))} }
 const ctx=vm.createContext({
  Date: FixedDate, console:{warn:()=>{}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>settings[k]??null})},
  Utilities:{formatDate:d=>new Date(d.getTime()-4*3600000).toISOString().slice(0,10),
   computeDigest:(_,s)=>createHash('sha256').update(s).digest(), DigestAlgorithm:{SHA_256:'sha256'},
   base64EncodeWebSafe:bytes=>Buffer.from(bytes).toString('base64url'),getUuid:randomUUID},
  LockService:{getScriptLock:()=>({tryLock:()=>!options.busy,releaseLock:()=>{}})},
  SpreadsheetApp:{openById:()=>({getSheetByName:()=>sheet}),flush:()=>{}},
  UrlFetchApp:{fetch:()=>({getResponseCode:()=>200,getContentText:()=>JSON.stringify(options.challenge??{success:true,hostname:'set.example.invalid',action:'set_booking',score:0.9})})},
  MailApp:{getRemainingDailyQuota:()=>options.quota??50,sendEmail:m=>{
   if(rows.length===1)throw Error('before write');
   if(options.failMail)throw Error('mail unavailable');
   mail.push(m);
  }},
  HtmlService:{createHtmlOutput:html=>({addMetaTag:()=>{response=html;return html}})}
 });
 vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../google-intake/Code.gs'),'utf-8'),ctx);
 return {submit(parameter){response=undefined;ctx.doPost({parameter,contentLength:Buffer.byteLength(new URLSearchParams(parameter).toString()),postData:{}});return response;},rows,mail};
}
const sample=()=>({requestKey:'SET-1234567890ABCDEF',name:'Sample Rider',email:'rider@example.invalid',phone:'3405550101',
 date:'2027-01-19',time:'3:30 PM',pickup:'Cyril E. King Airport',dropoff:'Red Hook Ferry Terminal',passengers:'4',
 roundtrip:'No',flight:'ZZ100',details:'Internal test',challenge:'simulated-token'});
module.exports={fixture,sample};
