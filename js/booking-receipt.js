(function (root) {
  'use strict';

  let lastKey = '', lastPayload = '';
  const challengeUrl = 'https://www.google.com/recaptcha/api.js?render=';
  // Empty placeholders prevent unconfigured draft pages from contacting a deployment.
  const defaultGoogle = {endpoint:'', siteKey:''};

  function createReference() {
    const bytes = root.crypto.getRandomValues(new Uint8Array(8));
    return 'SET-' + Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('').toUpperCase();
  }

  function islandTime(value) {
    return /^\d{1,2}:\d{2}\s[AP]M$/i.test(value || '') ? value + ' AST' : value;
  }

  function islandDate(date = new Date()) {
    return new Date(date.getTime() - 4 * 3600000).toISOString().slice(0, 10);
  }

  function islandInstant(date, time) {
    return new Date(date + 'T' + time + ':00-04:00');
  }

  function toIntake(values) {
    const fields = {
      name:values.name, email:values.email, phone:values.phone, date:values.dateIso, time:values.time,
      pickup:values.pickup, dropoff:values.dropoff, passengers:values.passengers, roundtrip:values.roundtrip,
      returnDate:values.returnDateIso || '', returnTime:values.roundtrip==='Yes' ? values.return_time : '',
      returnPickup:values.roundtrip==='Yes' ? values.return_pickup : '',
      returnDropoff:values.roundtrip==='Yes' ? values.return_dropoff : '', flight:values.flight_number,
      details: [
        values.details, values.service_type ? 'Service: '+values.service_type : '',
        values.hours_requested ? 'Service duration: '+values.hours_requested : '',
        values.extra_stop==='Yes' ? 'Extra stop: '+values.stop_details : '',
        values.luggage_pieces ? 'Luggage pieces: '+values.luggage_pieces : ''
      ].filter(Boolean).join('\n')
    };
    const fingerprint = JSON.stringify(fields);
    if (lastPayload !== fingerprint) {lastPayload = fingerprint;lastKey=createReference();}
    return {...fields,requestKey:lastKey};
  }

  async function verify(siteKey) {
    if (!siteKey) return ''; // Owner-only TEST stays restricted by the server and test recipient.
    if (!/^[A-Za-z0-9_-]{10,100}$/.test(siteKey)) throw Error('Verification is not configured');
    if (!root.grecaptcha) {
      await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        const timer=root.setTimeout(()=>reject(Error('Verification did not load')),5500);
        script.src=challengeUrl+encodeURIComponent(siteKey);
        script.onload=()=>{root.clearTimeout(timer);resolve();};
        script.onerror=()=>{root.clearTimeout(timer);reject(Error('Verification did not load'));};
        document.head.append(script);
      });
    }
    return await new Promise((resolve,reject)=> {
      const timer=root.setTimeout(()=>reject(Error('Verification timed out')),6500);
      root.grecaptcha.ready(()=>{
        root.grecaptcha.execute(siteKey,{action:'set_booking'}).then(
          value=>{root.clearTimeout(timer);resolve(value);},
          error=>{root.clearTimeout(timer);reject(error);}
        );
      });
    });
  }

  async function submit(values) {
    const config = root.SET_GOOGLE_INTAKE || defaultGoogle;
    const url = new URL(config.endpoint || 'about:blank');
    if (url.origin!=='https://script.google.com' || !/^\/macros\/s\/[A-Za-z0-9_-]+\/(exec|dev)$/.test(url.pathname) ||
        url.search || url.hash || url.username || url.password) throw Error('SET intake is not configured');
    const payload = {...toIntake(values),challenge:await verify(config.siteKey)};
    // A regular top-level POST avoids cross-origin fetch/redirect handling. Apps Script renders the receipt.
    const form=document.createElement('form');
    form.method='POST';form.action=url.href;form.enctype='application/x-www-form-urlencoded';
    form.hidden=true;
    for (const [name,value] of Object.entries(payload)) {
      const input=document.createElement('input');input.type='hidden';input.name=name;input.value=value ?? '';
      form.append(input);
    }
    document.body.append(form);
    form.submit();
  }

  root.SetBookingReceipt = {createReference, islandTime, islandDate, islandInstant, toIntake, submit};
})(globalThis);
