const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/booking-receipt.js');
const R = globalThis.SetBookingReceipt;
const values = {email:'sample@example.invalid', time:'3:30 PM', return_time:'Not applicable.', details:'Fiction only', route:'Airport → Red Hook'};
const options = {customerTemplate:'isolated-test-template', wait:async()=>{}};
test('one reference reaches operator and customer, with separate reply addresses', async()=>{
 const calls=[]; const provider={send:async(...args)=>calls.push(args)};
 const ref=R.createReference(), result=await R.submit(provider,'test','admin',values,ref,options);
 assert.match(ref,/^SET-[A-F0-9]{16}$/);assert.notEqual(R.createReference(),ref);
 assert.equal(result.reference,ref);assert.equal(result.customerEmailSent,true);
 assert.equal(calls[0][2].request_id,ref);assert.match(calls[0][2].details,/Needs review/);
 assert.equal(calls[0][2].reply_to,values.email);
 assert.equal(calls[1][2].request_id,ref);assert.match(calls[1][2].subject,/received/);
 assert.equal(calls[1][2].booking_status,'Waiting for confirmation');
 assert.equal(calls[1][2].time,'3:30 PM AST');assert.equal(calls[1][2].reply_to,'setlimovi@gmail.com');
 assert.equal(calls[1][2].to_email,values.email);
});
test('customer mail failure never turns a received ride request into a failure',async()=>{
 let calls=0;const provider={send:async()=>{if(++calls===2)throw Error('mail offline')}};
 const result=await R.submit(provider,'test','admin',values,'SET-SAMPLE',options);
 assert.equal(calls,2);assert.equal(result.customerEmailSent,false);assert.match(R.receiptText(result),/SET-SAMPLE/);
 assert.doesNotMatch(R.receiptText(result),/receipt was sent/);
});
test('operator failure blocks receipt and obsolete confirmation template stays off',async()=>{
 let calls=0;
 await assert.rejects(R.submit({send:async()=>{calls++;throw Error('unavailable')}},'test','admin',values,'SET-SAMPLE',options));
 assert.equal(calls,1);calls=0;
 for(const template of ['','template_o15zm0b','admin']){
  const result=await R.submit({send:async()=>++calls},'test','admin',values,'SET-SAMPLE',{...options,customerTemplate:template});
  assert.equal(result.customerEmailSent,false);
 }
 assert.equal(calls,3);
});
test('island date and pickup instant do not depend on browser timezone',()=>{
 assert.equal(R.islandDate(new Date('2027-01-20T03:59:00Z')),'2027-01-19');
 assert.equal(R.islandDate(new Date('2027-01-20T04:01:00Z')),'2027-01-20');
 assert.equal(R.islandInstant('2027-01-19','15:30').toISOString(),'2027-01-19T19:30:00.000Z');
});
