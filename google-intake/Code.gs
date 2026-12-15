/** SET booking intake. No payment, calendar write, or reservation confirmation. */
const SET_MAX_BODY = 12000;
const SET_BOOKING_DESK = 'setlimovi@gmail.com';
const SET_COLUMNS = ['Ref','Request key','Payload hash','Received UTC','Received AST day','Status','Dispatch email','Customer email','Request JSON'];

function doPost(e) {
  try {
    const result = setIntake(e);
    return setResponse(result);
  } catch (err) {
    console.warn('SET intake status: ' + (err && err.setCode || 'NOT_SAVED'));
    return setResponse({error: err && err.setCode === 'INVALID' ?
      'Check the trip details and try again.' :
      'We could not verify that your request was saved. If you retry, use the same form. You can also contact SET directly.'});
  }
}

function setError(code) {
  const e = Error(code);
  e.setCode = code;
  return e;
}

function setIntake(e) {
  const cfg = PropertiesService.getScriptProperties();
  const mode = cfg.getProperty('SET_MODE');
  const sheetId = cfg.getProperty('SET_SHEET_ID');
  if (!sheetId || !['TEST','LIVE'].includes(mode)) throw setError('NOT_CONFIGURED');
  const now = new Date();
  const day = Utilities.formatDate(now, 'America/St_Thomas', 'yyyy-MM-dd');
  if (!e || !e.postData || !Number.isFinite(Number(e.contentLength)) ||
      Number(e.contentLength) < 1 || Number(e.contentLength) > SET_MAX_BODY) throw setError('INVALID');
  const values = setValidate(e.parameter || {}, now);
  const testTo = (cfg.getProperty('SET_TEST_RECIPIENT') || '').toLowerCase();
  if (mode === 'TEST' && (!testTo || values.email.toLowerCase() !== testTo)) throw setError('INVALID');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(4000)) throw setError('BUSY');
  try {
    const sheet = SpreadsheetApp.openById(sheetId).getSheetByName('SET Requests');
    if (!sheet || JSON.stringify(sheet.getRange(1,1,1,SET_COLUMNS.length).getValues()[0]) !== JSON.stringify(SET_COLUMNS)) {
      throw setError('WRONG_SHEET');
    }
    const fingerprint = setHash(JSON.stringify(values));
    const count = sheet.getLastRow() - 1;
    const hit = count > 0 ? sheet.getRange(2,2,count,1).createTextFinder(values.key)
      .matchEntireCell(true).matchCase(true).findNext() : null;
    if (hit) {
      const prior = sheet.getRange(hit.getRow(),1,1,8).getValues()[0];
      if (prior[2] !== fingerprint) throw setError('INVALID');
      return {ref:prior[0], emailed:prior[7] === 'SENT', duplicate:true, trip:setReceiptTrip(values)};
    }
    if (mode === 'LIVE') setVerifyVisitor(e.parameter.challenge, cfg);
    const todayRows = count > 0 ? sheet.getRange(2,5,count,1).createTextFinder(day).matchEntireCell(true).findAll().length : 0;
    if (todayRows >= 35) throw setError('QUEUE_LIMIT');
    const ref = 'SET-' + Utilities.getUuid().replace(/-/g,'').slice(0,16).toUpperCase();
    const row = count + 2;
    const record = { ...values };
    delete record.key;
    sheet.appendRow([ref,values.key,fingerprint,now.toISOString(),day,'Needs review','PENDING','PENDING',JSON.stringify(record)]);
    SpreadsheetApp.flush();

    const summary = ['Request: ' + ref,'Pickup: ' + values.date + ' at ' + values.time + ' AST',
      'Route: ' + values.pickup + ' → ' + values.dropoff,'Passengers: ' + values.passengers];
    if (values.roundtrip) summary.push('Return: ' + values.returnDate + ' at ' + values.returnTime + ' AST',
      'Return route: ' + (values.returnPickup || values.dropoff) + ' → ' + (values.returnDropoff || values.pickup));
    const prefix = mode === 'TEST' ? '[TEST] ' : '';
    const dispatchTo = mode === 'TEST' ? testTo : SET_BOOKING_DESK;
    const ops = summary.concat(['Status: Needs review','Name: ' + values.name,'Phone: ' + values.phone,'Email: ' + values.email,
      'Flight: ' + (values.flight || 'Not provided'),'Details: ' + (values.details || 'None provided')]);
    const dispatchSent = setMail({to:dispatchTo,replyTo:mode === 'TEST' ? testTo : values.email,
      subject:prefix+'New Booking Request — '+ref,body:ops.join('\n')});
    const customer = summary.concat(['Waiting for confirmation. This is not a booked ride. No payment was taken.',
      'Keep this reference if you need to follow up.','Superb Executive Transportation']);
    const sent = setMail({to:values.email,replyTo:SET_BOOKING_DESK,
      subject:prefix+'SET ride request received | '+ref,body:customer.join('\n')});
    try { sheet.getRange(row,7,1,2).setValues([[dispatchSent ? 'SENT' : 'FAILED',sent ? 'SENT' : 'FAILED']]); }
    catch (_) { console.warn('SET intake status: MAIL_STATUS_NOT_RECORDED'); }
    return {ref,emailed:sent,trip:setReceiptTrip(values)};
  } finally { lock.releaseLock(); }
}

function setVerifyVisitor(token, cfg) {
  const secret = cfg.getProperty('SET_RECAPTCHA_SECRET');
  const hostname = cfg.getProperty('SET_PUBLIC_HOST');
  if (!secret || !hostname || typeof token !== 'string' || !token || token.length > 4096) throw setError('INVALID');
  const reply = UrlFetchApp.fetch('https://www.google.com/recaptcha/api/siteverify', {
    method:'post',payload:{secret,response:token},muteHttpExceptions:true
  });
  if (reply.getResponseCode() !== 200) throw setError('INVALID');
  const verdict = JSON.parse(reply.getContentText());
  if (verdict.success !== true || verdict.hostname !== hostname || verdict.action !== 'set_booking' ||
      typeof verdict.score !== 'number' || verdict.score < 0.5) throw setError('INVALID');
}

function setValidate(input, now) {
  function value(key, max, required=false) {
    const x = input[key];
    if (x == null) { if (required) throw setError('INVALID'); return ''; }
    if (typeof x !== 'string' || x.length > max || /[\u0000\u000b\u000c]/.test(x)) throw setError('INVALID');
    if (required && !x.trim()) throw setError('INVALID');
    return x.trim();
  }
  const key = value('requestKey',80,true);
  const email = value('email',200,true);
  const phone = value('phone',30,true);
  if (!/^SET-[A-F0-9]{16}$/.test(key) || !/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email) ||
      phone.replace(/\D/g,'').length !== 10) throw setError('INVALID');
  const name = value('name',150,true);
  const date = value('date',10,true);
  const time = value('time',12,true);
  const pickup = value('pickup',300,true), dropoff = value('dropoff',300,true);
  const passengers = Number(value('passengers',2,true));
  const start = setInstant(date,time);
  if (start < now.getTime() || start > now.getTime()+366*86400000 || pickup.toLowerCase() === dropoff.toLowerCase() ||
      !Number.isInteger(passengers) || passengers < 1 || passengers > 6) throw setError('INVALID');
  const roundtrip = value('roundtrip',3) === 'Yes';
  const returnDate = roundtrip ? value('returnDate',10,true) : '';
  const returnTime = roundtrip ? value('returnTime',12,true) : '';
  const returnPickup = roundtrip ? value('returnPickup',300) : '';
  const returnDropoff = roundtrip ? value('returnDropoff',300) : '';
  if (roundtrip && (setInstant(returnDate,returnTime) <= start ||
      (returnPickup && returnDropoff && returnPickup.toLowerCase() === returnDropoff.toLowerCase()))) throw setError('INVALID');
  return { key,name,email,phone,date,time,pickup,dropoff,passengers,roundtrip,returnDate,returnTime,returnPickup,returnDropoff,
    flight:value('flight',50),details:value('details',2200) };
}

function setInstant(date,time) {
  const parts = /^(0?[1-9]|1[0-2]):([0-5][0-9]) ([AP]M)$/.exec(time);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !parts) throw setError('INVALID');
  const h = Number(parts[1]) % 12 + (parts[3] === 'PM' ? 12 : 0);
  const value = new Date(date+'T'+String(h).padStart(2,'0')+':'+parts[2]+':00-04:00');
  if (!Number.isFinite(value.getTime()) || new Date(value.getTime()-4*3600000).toISOString().slice(0,10) !== date) throw setError('INVALID');
  return value.getTime();
}
function setHash(value) {
  return Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,value));
}
function setMail(msg) {
  try {
    if (MailApp.getRemainingDailyQuota() <= 0) return false;
    MailApp.sendEmail({ ...msg, name:'Superb Executive Transportation' });
    return true;
  } catch (_) { return false; }
}
function setReceiptTrip(v) {
  return {date:v.date,time:v.time,pickup:v.pickup,dropoff:v.dropoff,passengers:v.passengers,
    returnDate:v.roundtrip ? v.returnDate : '',returnTime:v.roundtrip ? v.returnTime : ''};
}

function setReceiptEscape(value) {
  const entities = {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'};
  return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) { return entities[ch]; });
}

function setReceiptSummary(trip) {
  if (!trip) return '';
  const esc = setReceiptEscape;
  return '<dl><dt>Pickup</dt><dd>'+esc(trip.date)+' at '+esc(trip.time)+' St. Thomas time (AST)</dd>'+
    '<dt>Route</dt><dd>'+esc(trip.pickup)+' → '+esc(trip.dropoff)+'</dd>'+
    '<dt>Passengers</dt><dd>'+esc(trip.passengers)+'</dd>'+
    (trip.returnDate ? '<dt>Return</dt><dd>'+esc(trip.returnDate)+' at '+esc(trip.returnTime)+' St. Thomas time (AST)</dd>' : '')+
    '</dl>';
}

function setResponse(result) {
  const ref = (/^SET-[A-F0-9]{16}$/.test(result.ref || '')) ? result.ref : '';
  const title = ref ? 'Request received' : 'Request not verified';
  const body = ref ? ('<p>Your reference: <strong>'+ref+'</strong></p><p>Waiting for confirmation. Your ride is not booked and no payment was taken.</p>'+setReceiptSummary(result.trip)+'<p>'+ (result.emailed ? 'A receipt was sent to your email.' : 'Keep this reference for follow-up.')+'</p>') :
    '<p>' + (result.error === 'Check the trip details and try again.' ? result.error : 'We could not verify that your request was saved. If you retry, use the same form. You can also contact SET directly.') + '</p>';
  return HtmlService.createHtmlOutput('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>'+title+'</title><style>body{font:1rem system-ui;color:#123645;padding:1.5rem;max-width:34rem;margin:2rem auto}a{color:#075b78}</style></head><body><main><h1>'+title+'</h1>'+body+'<p><a href="mailto:'+SET_BOOKING_DESK+'">Contact SET</a></p></main></body></html>').addMetaTag('viewport','width=device-width, initial-scale=1');
}
