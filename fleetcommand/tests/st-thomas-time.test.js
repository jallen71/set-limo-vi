import test from 'node:test';
import assert from 'node:assert/strict';
import {pickupInstant,formatPickup} from '../public/st-thomas-time.js';

test('St. Thomas pickup keeps island time in winter and summer',()=>{
 for(const date of ['2027-01-19','2027-07-19']){
  const expected=date+'T19:30:00.000Z';
  assert.equal(pickupInstant(date+'T15:30'),expected);
  assert.match(formatPickup(expected),/3:30\sPM AST/);
 }
 assert.equal(pickupInstant('2027-01-19T23:45'),'2027-01-20T03:45:00.000Z');
});
test('invalid local dates and explicit offsets are rejected',()=>{
 for(const bad of ['','2027-02-29T15:30','2027-01-19T24:00','2027-01-19T15:30Z'])
  assert.throws(()=>pickupInstant(bad),/valid St. Thomas/);
});
