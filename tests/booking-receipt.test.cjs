const test = require('node:test');
const assert = require('node:assert/strict');
require('../js/booking-receipt.js');
const R = globalThis.SetBookingReceipt;
test('the existing forms map to a single request key and stable trip details',()=>{
 const ride={name:'Alex',email:'test@example.invalid',phone:'3405550101', dateIso:'2027-01-19',time:'3:30 PM',
  pickup:'Airport',dropoff:'Red Hook',passengers:'4',roundtrip:'No',service_type:'Transfer',luggage_pieces:'2'};
 const one=R.toIntake(ride), two=R.toIntake(ride);
 assert.match(one.requestKey,/^SET-[A-F0-9]{16}$/);assert.deepEqual(one,two);
 assert.equal(one.date,'2027-01-19');assert.match(one.details,/Luggage pieces: 2/);
 assert.notEqual(R.toIntake({...ride,time:'4:00 PM'}).requestKey,one.requestKey);
});
test('island date and pickup instant do not depend on browser timezone',()=>{
 assert.equal(R.islandDate(new Date('2027-01-20T03:59:00Z')),'2027-01-19');
 assert.equal(R.islandDate(new Date('2027-01-20T04:01:00Z')),'2027-01-20');
 assert.equal(R.islandInstant('2027-01-19','15:30').toISOString(),'2027-01-19T19:30:00.000Z');
});
