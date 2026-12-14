const zone = 'America/St_Thomas';
const formatter = new Intl.DateTimeFormat('en-US', {
  timeZone: zone, dateStyle: 'medium', timeStyle: 'short'
});

// St. Thomas stays on Atlantic Standard Time (UTC−04:00) year-round.
export function pickupInstant(local) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local)) throw Error('Enter a valid St. Thomas date and time.');
  const date = new Date(local + ':00-04:00');
  if (!Number.isFinite(date.getTime()) ||
      new Date(date.getTime() - 4 * 3600000).toISOString().slice(0, 16) !== local) {
    throw Error('Enter a valid St. Thomas date and time.');
  }
  return date.toISOString();
}

export function formatPickup(instant) {
  return formatter.format(new Date(instant)) + ' AST';
}
