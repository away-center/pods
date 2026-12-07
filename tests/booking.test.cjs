const {afterEach, test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const {availability, book, configuration, issueReceipt} = require('../lib/booking.cjs');
const bookingHandler = require('../api/booking.js');

const originalFetch = global.fetch;
const originalEnv = {...process.env};
afterEach(() => {
  global.fetch = originalFetch;
  process.env = {...originalEnv};
});

const now = Date.parse('2026-12-07T12:00:00Z');
const start = '2026-12-07T16:00:00.000Z';
const end = '2026-12-07T16:30:00.000Z';
const env = {
  VERCEL_ENV: 'production',
  PODS_CAL_API_KEY: 'test-key',
  PODS_BOOKING_SECRET: 'a-long-testing-secret-for-booking',
  PODS_CAL_HOSTS: JSON.stringify([
    {id: 'udbhav', name: 'Udbhav Jalan', eventTypeId: 123},
    {id: 'team', name: 'Sample Host', eventTypeId: 456}
  ])
};
const live = configuration(env);
const response = (status, body) => new Response(JSON.stringify(body), {status});
const slots = (entries = [{start, end}]) => response(200, {status: 'success', data: {'2026-12-07': entries}});

function lead() {
  const fields = {name: 'Test Attendee', email: 'test@example.test', submission_id: randomUUID()};
  return {
    name: fields.name, email: fields.email, submissionId: fields.submission_id,
    bookingToken: issueReceipt(fields, live, now).booking_token,
    timeZone: 'America/New_York', start, hostId: 'udbhav'
  };
}

test('production fails closed, and preview excludes production credentials', () => {
  assert.equal(configuration({...env, PODS_CAL_API_KEY: ''}), null);
  assert.equal(configuration({...env, PODS_BOOKING_SECRET: 'short'}), null);
  assert.equal(configuration({...env, PODS_CAL_HOSTS: '[]'}), null);
  const preview = configuration({...env, VERCEL_ENV: 'preview'});
  assert.equal(preview.mode, 'demo');
  assert.equal(preview.apiKey, undefined);
  assert.equal(preview.secret, undefined);
});

test('aggregates open half-hour slots and excludes unavailable host calendars', async () => {
  global.fetch = async (url, options) => {
    assert.equal(url.origin, 'https://api.cal.com');
    assert.equal(url.searchParams.get('format'), 'range');
    assert.equal(options.headers['cal-api-version'], '2024-09-04');
    assert.equal(options.headers.Authorization, 'Bearer test-key');
    if (url.searchParams.get('eventTypeId') === '456') return response(503, {});
    return slots([{start, end}, {start, end}, {start, end: '2026-12-07T16:45:00.000Z'}]);
  };
  const result = await availability(live, now);
  assert.deepEqual(result.slots, [{hostId: 'udbhav', start}]);
  assert.deepEqual(result.hosts.map(host => host.available), [true, false]);
  assert.equal(JSON.stringify(result).includes('eventTypeId'), false);
});

test('accepts only a current receipt issued for the same saved lead', async () => {
  global.fetch = () => assert.fail('Invalid requests must never contact Cal.com');
  const attendee = lead();
  for (const badLead of [
    {...attendee, email: 'another@example.test'},
    {...attendee, bookingToken: ''},
    {...attendee, submissionId: randomUUID()}
  ]) {
    assert.deepEqual(await book(live, badLead, now), {error: 'receipt'});
  }
  assert.deepEqual(await book(live, attendee, now + 3600000), {error: 'receipt'});
  assert.deepEqual(await book(live, {...attendee, hostId: 'another'}, now), {error: 'invalid'});
  assert.deepEqual(await book(live, {...attendee, timeZone: 'anywhere'}, now), {error: 'invalid'});
});

test('creates the booking for the chosen host only after rechecking the slot', async () => {
  const attendee = lead();
  const calls = [];
  global.fetch = async (url, options) => {
    calls.push(new URL(url).pathname);
    if (new URL(url).pathname.endsWith('/slots')) return slots();
    const body = JSON.parse(options.body);
    assert.equal(body.eventTypeId, 123);
    assert.equal(body.attendee.timeZone, 'America/New_York');
    assert.equal(body.metadata.pods_submission_id, attendee.submissionId);
    assert.equal(options.headers.Authorization, undefined);
    assert.equal(body.attendee.email, attendee.email);
    assert.equal(body.allowConflicts, undefined);
    return response(201, {status: 'success', data: {
      uid: 'accepted-uid', status: 'accepted', eventTypeId: 123, start, end,
      location: 'https://meet.google.com/abc-defg-hij'
    }});
  };
  const result = await book(live, attendee, now);
  assert.deepEqual(calls, ['/v2/slots', '/v2/bookings']);
  assert.equal(result.booking.hostName, 'Udbhav Jalan');
  assert.equal(result.booking.meetUrl, 'https://meet.google.com/abc-defg-hij');
  assert.equal(result.booking.status, 'accepted');
  assert.equal(JSON.stringify(result).includes(attendee.email), false);
});

test('reports a disappeared slot and avoids retrying after provider acknowledgement is lost', async () => {
  let bookingCalls = 0;
  global.fetch = async (url, options) => {
    assert.notEqual(options.method, 'POST');
    return slots([]);
  };
  assert.deepEqual(await book(live, lead(), now), {error: 'taken'});
  global.fetch = async (url, options) => {
    if (options.method !== 'POST') return slots();
    bookingCalls++;
    throw new Error('Simulated network interruption');
  };
  assert.deepEqual(await book(live, lead(), now), {error: 'unknown'});
  assert.equal(bookingCalls, 1);
});

test('preview booking reserves a sample slot without inviting anyone', async () => {
  global.fetch = () => assert.fail('Preview must never contact Cal.com');
  const preview = configuration({...env, VERCEL_ENV: 'preview'});
  const slot = (await availability(preview, now)).slots[0];
  const attendee = {...lead(), ...slot};
  const result = await book(preview, attendee, now);
  assert.equal(result.mode, 'demo');
  assert.equal(result.booking.status, 'accepted');
  assert.deepEqual(await book(preview, attendee, now), {error: 'taken'});
});

test('the booking route rejects cross-origin confirmation requests', async () => {
  process.env = {...env, VERCEL_ENV: 'preview'};
  const request = {method: 'POST', headers: {host: 'pods.example.test', origin: 'https://other.example.test', 'content-type': 'application/json'}, body: lead()};
  const responder = {
    setHeader() {},
    status(code) {this.code = code; return this;},
    json(data) {return data;}
  };
  assert.deepEqual(await bookingHandler(request, responder), {error: 'invalid'});
  assert.equal(responder.code, 400);
});
