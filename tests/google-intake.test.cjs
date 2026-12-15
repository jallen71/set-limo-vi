const test=require('node:test'),assert=require('node:assert/strict');
const {fixture,sample}=require('./google-fixture.cjs');
test('storage comes first and both messages carry the same request reference',()=>{
 const f=fixture();const screen=f.submit(sample());
 assert.equal(f.rows.length,2);assert.equal(f.mail.length,2);
 const ref=f.rows[1][0];assert.match(screen,/Waiting for confirmation/);assert.ok(screen.includes(ref));
 assert.equal(f.rows[1][5],'Needs review');assert.ok(f.mail.every(m=>m.body.includes(ref) && m.body.includes('3:30 PM AST')));
 assert.doesNotMatch(screen,/rider@example.invalid/);assert.match(f.mail[1].subject,/request received/);
});
test('mail failure preserves the saved request and clearly labels follow-up',()=>{
 const f=fixture({failMail:true});const screen=f.submit(sample());
 assert.equal(f.rows.length,2);assert.equal(f.rows[1][6],'FAILED');assert.equal(f.rows[1][7],'FAILED');
 assert.match(screen,/Keep this reference/);assert.doesNotMatch(screen,/receipt was sent/);
});
test('storage failure never sends mail or shows a success receipt',()=>{
 for(const f of [fixture({failStore:true}),fixture({busy:true})]){
  assert.match(f.submit(sample()),/Request not verified/);assert.equal(f.mail.length,0);assert.equal(f.rows.length,1);
 }
});
test('identical retries do not write or send twice; changed payload needs a new key',()=>{
 const f=fixture();const a=f.submit(sample());const b=f.submit(sample());
 assert.equal(a,b);assert.equal(f.rows.length,2);assert.equal(f.mail.length,2);
 assert.match(f.submit({...sample(),dropoff:'Different terminal'}),/Request not verified/);
 assert.equal(f.rows.length,2);assert.equal(f.mail.length,2);
});
test('test cannot mail outsiders, and invalid or past trips are rejected',()=>{
 for(const change of [{email:'outsider@example.invalid'},{date:'2027-02-29'},{date:'2026-12-13'},{passengers:'7'},{roundtrip:'Yes',returnDate:'2027-01-19',returnTime:'2:00 PM'}]){
  const f=fixture();assert.match(f.submit({...sample(),...change}),/Request not verified/);assert.equal(f.rows.length,1);assert.equal(f.mail.length,0);
 }
});
test('public mode refuses missing or failed verification before storage and mail',()=>{
 for(const f of [fixture({live:true,settings:{SET_RECAPTCHA_SECRET:''}}),fixture({live:true,challenge:{success:false}}),fixture({live:true,challenge:{success:true,hostname:'wrong',action:'set_booking',score:0.9}}),fixture({live:true,challenge:{success:true,hostname:'set.example.invalid',action:'other',score:0.9}})]){
  assert.match(f.submit(sample()),/Request not verified/);assert.equal(f.rows.length,1);assert.equal(f.mail.length,0);
 }
 const good=fixture({live:true});assert.match(good.submit(sample()),/Request received/);assert.equal(good.mail[0].to,'setlimovi@gmail.com');
});
test('customer records are stored as JSON cells, not editable spreadsheet formulas',()=>{
 const f=fixture();f.submit({...sample(),name:'=IMPORTXML("https://example.invalid")',details:'=1+1'});
 assert.match(f.rows[1][8],/^\{/);assert.match(f.rows[1][8],/IMPORTXML/);
});

test('the saved receipt shows verified trip details in St. Thomas time and escapes customer input',()=>{
 const f=fixture();
 const trip={...sample(),dropoff:'<img src=x onerror=alert(1)>',details:'keep-private-test-note',name:'Private Test Rider',roundtrip:'Yes',returnDate:'2027-01-19',returnTime:'5:00 PM'};
 const out=f.submit(trip);
 assert.match(out,/3:30 PM St\. Thomas time \(AST\)/);
 assert.match(out,/5:00 PM St\. Thomas time \(AST\)/);
 assert.match(out,/&lt;img src=x onerror=alert\(1\)&gt;/);
 assert.doesNotMatch(out,/<img|keep-private-test-note|Private Test Rider|rider@example\.invalid/);
 assert.match(out,/<dt>Passengers<\/dt><dd>4<\/dd>/);
 assert.equal(f.submit(trip),out);
 assert.equal(f.rows.length,2); assert.equal(f.mail.length,2);
});
