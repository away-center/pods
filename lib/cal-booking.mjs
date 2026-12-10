import { createHmac, timingSafeEqual } from 'node:crypto';

const states = new Map([
  ['BOOKING_CREATED', 'booked'],
  ['BOOKING_RESCHEDULED', 'rescheduled'],
  ['BOOKING_CANCELLED', 'cancelled'],
]);

function dateTime(input) {
  if (typeof input !== 'string' || !/(?:Z|[+-]\d{2}:\d{2})$/i.test(input)) return null;
  const ms = Date.parse(input);
  return Number.isFinite(ms) ? new Date(ms).toISOString() : null;
}

function identifier(input) {
  return typeof input === 'string' && /^[\w-]{1,128}$/.test(input) ? input : null;
}

// Verify the original bytes before reading any attendee or booking fields.
export function hasSignature(bytes, signature, secret) {
  if (!secret || !/^[a-f0-9]{64}$/i.test(signature || '')) return false;
  const expected = createHmac('sha256', secret).update(bytes).digest();
  return timingSafeEqual(expected, Buffer.from(signature, 'hex'));
}

export function bookingEvent(envelope) {
  const status = states.get(envelope?.triggerEvent);
  if (!status) return null;
  const p = envelope.payload;
  if (!p || p.organizer?.email?.toLowerCase() !== 'hello@awaypods.com' ||
      (p.type && p.type !== 'exploratory-call')) return null;
  const attendee = p.attendees?.[0];
  const email = typeof attendee?.email === 'string' ? attendee.email.trim().toLowerCase() : '';
  const uid = identifier(p.uid);
  const start = dateTime(p.startTime);
  const end = dateTime(p.endTime);
  const observedAt = dateTime(envelope.createdAt);
  if (!uid || !observedAt || !start || !end || start >= end ||
      email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('Malformed booking event');
  }
  const previousUid = identifier(p.rescheduleUid);
  const name = String(attendee.name || '').slice(0,160);
  const timeZone = String(attendee.timeZone || '').slice(0,100);
  const candidate = p.metadata?.submission_id;
  const submissionId = typeof candidate === 'string' &&
    /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(candidate) ? candidate.toLowerCase() : '';
  return {status, uid, previousUid: previousUid || '', email, name, start, end, observedAt, timeZone, submissionId};
}
