const {createHmac, timingSafeEqual, randomUUID} = require('node:crypto');

const duration = 30 * 60 * 1000;
const horizon = 45 * 24 * 60 * 60 * 1000;
const calApi = 'https://api.cal.com/v2';
const demoHosts = [
  {id: 'udbhav', name: 'Udbhav Jalan', role: 'Founder'},
  {id: 'sample', name: 'Sample host', role: 'Away Pods team'}
];
const demoBookings = new Map();

function configuration(env = process.env) {
  if (env.VERCEL_ENV === 'preview') return {mode: 'demo', hosts: demoHosts};
  const {PODS_CAL_API_KEY: apiKey, PODS_BOOKING_SECRET: secret} = env;
  if (env.VERCEL_ENV !== 'production' || !apiKey || !secret || secret.length < 32) return null;
  try {
    const hosts = JSON.parse(env.PODS_CAL_HOSTS);
    if (!Array.isArray(hosts) || hosts.length < 1 || hosts.length > 3 ||
        hosts.some(host => !host || typeof host.id !== 'string' || !/^[a-z0-9-]{1,30}$/.test(host.id) ||
          typeof host.name !== 'string' || !host.name.trim() || host.name.length > 70 ||
          (host.role !== undefined && (typeof host.role !== 'string' || host.role.length > 50)) ||
          !Number.isSafeInteger(host.eventTypeId) || host.eventTypeId < 1) ||
        new Set(hosts.map(host => host.id)).size !== hosts.length ||
        new Set(hosts.map(host => host.eventTypeId)).size !== hosts.length) return null;
    return {mode: 'live', hosts, apiKey, secret};
  } catch {
    return null;
  }
}

function receiptSignature(secret, lead, expiresAt) {
  const data = [lead.submissionId, lead.name, lead.email.toLowerCase(), expiresAt];
  return createHmac('sha256', secret).update(JSON.stringify(data)).digest('hex');
}

function issueReceipt(data, config = configuration(), now = Date.now()) {
  if (!config) return {};
  if (config.mode === 'demo') return {booking_demo: true};
  const expiresAt = now + 60 * 60 * 1000;
  const lead = {submissionId: data.submission_id, name: data.name, email: data.email};
  return {booking_token: `${expiresAt}.${receiptSignature(config.secret, lead, expiresAt)}`};
}

function validReceipt(secret, lead, now) {
  const token = typeof lead.bookingToken === 'string' && /^(\d{13})\.([0-9a-f]{64})$/.exec(lead.bookingToken);
  if (!token || !/^[0-9a-f-]{36}$/i.test(lead.submissionId || '') || Number(token[1]) <= now) return false;
  return timingSafeEqual(Buffer.from(token[2], 'hex'), Buffer.from(receiptSignature(secret, lead, Number(token[1])), 'hex'));
}

function demoSlots(host, from, until) {
  const times = host.id === 'udbhav' ? [900, 960, 990, 1050] : [750, 840, 960, 1020];
  const slots = [];
  const first = new Date(from);
  first.setUTCHours(0, 0, 0, 0);
  for (let day = first.getTime(); day < until; day += 86400000) {
    const weekday = new Date(day).getUTCDay();
    if (weekday === 0 || weekday === 6) continue;
    for (const time of times) {
      const start = day + time * 60000;
      if (start >= from + 600000 && start + duration <= until && !demoBookings.has(`${host.id}:${start}`)) slots.push(start);
    }
  }
  return slots;
}

async function slotsFor(host, config, from, until) {
  if (config.mode === 'demo') return demoSlots(host, from, until);
  const url = new URL(`${calApi}/slots`);
  url.search = new URLSearchParams({
    eventTypeId: String(host.eventTypeId),
    start: new Date(from).toISOString(),
    end: new Date(until).toISOString(),
    timeZone: 'UTC',
    format: 'range'
  });
  const response = await fetch(url, {
    headers: {'cal-api-version': '2024-09-04', Authorization: `Bearer ${config.apiKey}`},
    signal: AbortSignal.timeout(6000),
    redirect: 'error'
  });
  if (!response.ok) throw new Error('availability_failed');
  const result = await response.json();
  if (result.status !== 'success' || !result.data || typeof result.data !== 'object' || Array.isArray(result.data))
    throw new Error('availability_invalid');
  const starts = new Set();
  for (const day of Object.values(result.data)) {
    if (!Array.isArray(day)) throw new Error('availability_invalid');
    for (const slot of day) {
      const start = Date.parse(slot?.start);
      const end = Date.parse(slot?.end);
      if (end - start === duration && start >= from && end <= until) starts.add(start);
    }
  }
  return [...starts];
}

async function availability(config, now) {
  const until = now + horizon;
  const results = await Promise.allSettled(config.hosts.map(host => slotsFor(host, config, now, until)));
  const slots = [];
  const hosts = config.hosts.map(({id, name, role}, index) => {
    const result = results[index];
    const available = result.status === 'fulfilled';
    if (available) {
      for (const start of result.value) slots.push({hostId: id, start: new Date(start).toISOString()});
    }
    return {id, name, role, available};
  });
  slots.sort((first, second) => first.start.localeCompare(second.start));
  return {mode: config.mode, from: new Date(now).toISOString(), until: new Date(until).toISOString(), hosts, slots};
}

function validAttendee(lead) {
  if (typeof lead.name !== 'string' || !lead.name.trim() || lead.name.length > 120 ||
      typeof lead.email !== 'string' || lead.email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(lead.email) ||
      typeof lead.timeZone !== 'string' || lead.timeZone.length > 80) return false;
  try {
    new Intl.DateTimeFormat('en', {timeZone: lead.timeZone});
    return !/^[+-]/.test(lead.timeZone);
  } catch {
    return false;
  }
}

function meetLink(value) {
  try {
    const url = new URL(value);
    if (url.origin === 'https://meet.google.com' && !url.username && !url.password) return url.href;
  } catch { /* Some Calendar invites carry the link instead of the API response. */ }
}

async function book(config, lead, now) {
  const host = config.hosts.find(candidate => candidate.id === lead.hostId);
  const start = typeof lead.start === 'string' ? Date.parse(lead.start) : NaN;
  if (!host || !Number.isFinite(start) || new Date(start).toISOString() !== lead.start ||
      start <= now || start + duration > now + horizon || !validAttendee(lead) || lead.contactUrl)
    return {error: 'invalid'};
  if (config.mode === 'live' && !validReceipt(config.secret, lead, now)) return {error: 'receipt'};
  const summary = {start: lead.start, end: new Date(start + duration).toISOString(), hostName: host.name};
  if (config.mode === 'demo') {
    for (const [key, booking] of demoBookings) if (Date.parse(booking.end) < now) demoBookings.delete(key);
    const available = demoSlots(host, now, now + horizon);
    if (!available.includes(start)) return {error: 'taken'};
    const booking = {...summary, uid: randomUUID(), status: 'accepted'};
    demoBookings.set(`${host.id}:${start}`, booking);
    return {mode: 'demo', booking};
  }

  try {
    const from = Math.max(now, start - duration);
    const until = Math.min(now + horizon, start + 2 * duration);
    if (!(await slotsFor(host, config, from, until)).includes(start)) return {error: 'taken'};
  } catch {
    return {error: 'unavailable'};
  }
  try {
    // Use the public booking path. The provider enforces its normal conflict and booking limits.
    const response = await fetch(`${calApi}/bookings`, {
      method: 'POST',
      headers: {'cal-api-version': '2024-08-13', 'Content-Type': 'application/json'},
      signal: AbortSignal.timeout(10000),
      redirect: 'error',
      body: JSON.stringify({
        start: lead.start,
        eventTypeId: host.eventTypeId,
        attendee: {name: lead.name, email: lead.email, timeZone: lead.timeZone, language: 'en'},
        leadEnrichmentOptOut: true,
        metadata: {pods_submission_id: lead.submissionId}
      })
    });
    if (response.status === 409) return {error: 'taken'};
    if (response.status >= 400 && response.status < 500) return {error: 'rejected'};
    if (!response.ok) return {error: 'unknown'};
    const result = await response.json();
    const booking = result.data;
    if (result.status !== 'success' || typeof booking?.uid !== 'string' ||
        booking.eventTypeId !== host.eventTypeId || Date.parse(booking.start) !== start ||
        Date.parse(booking.end) - start !== duration || !['accepted', 'pending'].includes(booking.status))
      return {error: 'unknown'};
    return {mode: 'live', booking: {...summary, uid: booking.uid, status: booking.status, meetUrl: meetLink(booking.meetingUrl) || meetLink(booking.location)}};
  } catch {
    // A lost acknowledgement may have come after the provider created the invite.
    return {error: 'unknown'};
  }
}

module.exports = {availability, book, configuration, issueReceipt};
