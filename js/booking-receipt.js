(function (root) {
  'use strict';

  const BOOKING_DESK = 'setlimovi@gmail.com';
  // Set only after an independent EmailJS receipt template is configured and verified.
  const CUSTOMER_RECEIPT_TEMPLATE_ID = '';
  const LEGACY_CONFIRMATION_TEMPLATE_ID = 'template_o15zm0b';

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

  async function submit(emailjs, service, adminTemplate, values, ref, options = {}) {
    const start = islandTime(values.time);
    const end = islandTime(values.return_time);
    const meta = {
      request_id: ref,
      booking_status: 'Needs review',
      time: start,
      return_time: end
    };
    const admin = {
      ...values,
      ...meta,
      details: 'Request ' + ref + ' | Needs review. ' + (values.details || ''),
      reply_to: values.email
    };
    await emailjs.send(service, adminTemplate, admin);

    const template = options.customerTemplate ?? CUSTOMER_RECEIPT_TEMPLATE_ID;
    if (!template || template === LEGACY_CONFIRMATION_TEMPLATE_ID || template === adminTemplate) {
      return {reference: ref, customerEmailSent: false};
    }
    const customer = {
      ...meta,
      booking_status: 'Waiting for confirmation',
      subject: 'SET ride request received | ' + ref,
      customer_email: values.email,
      to_email: values.email,
      reply_to: BOOKING_DESK,
      date: values.date,
      route: values.route,
      passengers: values.passengers,
      return_date: values.return_date,
      return_pickup: values.return_pickup,
      return_dropoff: values.return_dropoff
    };
    try {
      const wait = options.wait ?? (() => new Promise(resolve => root.setTimeout(resolve, 1100)));
      await wait();
      await emailjs.send(service, template, customer);
      return {reference: ref, customerEmailSent: true};
    } catch (_) {
      return {reference: ref, customerEmailSent: false};
    }
  }

  function receiptText(result) {
    return 'Request ' + result.reference + ' received. Waiting for confirmation. ' +
      (result.customerEmailSent ? 'A receipt was sent to your email.' :
        'Keep this reference. If you need to follow up, contact ' + BOOKING_DESK + '.');
  }

  root.SetBookingReceipt = {createReference, islandTime, islandDate, islandInstant, submit, receiptText};
})(globalThis);
