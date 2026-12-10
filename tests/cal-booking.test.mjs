import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { receive } from '../api/webhooks/cal.mjs';

const secret = 'local-test-fixture';
const booking = {
  triggerEvent: 'BOOKING_CREATED', createdAt: '2026-12-09T08:00:00Z',
  payload: {type: 'exploratory-call', organizer: {email: 'hello@awaypods.com'},
    startTime: '2026-12-17T08:00:00Z', endTime: '2026-12-17T08:30:00Z',
    attendees: [{name: 'Sample Booker', email: 'Test@Example.com', timeZone: 'America/New_York'}],
    uid: 'booking-one', organizerIcsContent: 'not forwarded'}
};
function send(body, deliver, signWith = secret) {
  const json = JSON.stringify(body, null, 2);
  const signature = createHmac('sha256', signWith).update(json).digest('hex');
  return receive(new Request('https://example.test/api/webhooks/cal', {
    method:'POST', headers:{'x-cal-signature-256':signature}, body: json
  }), {secret}, deliver);
}
for (const [triggerEvent, status] of [['BOOKING_CREATED','booked'],['BOOKING_RESCHEDULED','rescheduled'],['BOOKING_CANCELLED','cancelled']]) {
  test(triggerEvent, async () => {
    let record;
    const res = await send({...booking, triggerEvent, payload:{...booking.payload,rescheduleUid:'previous'}}, value => { record = value; });
    assert.equal(res.status, 204);
    assert.equal(record.status, status);
    assert.equal(record.email, 'test@example.com');
    assert.equal(record.previousUid, 'previous');
    assert.equal(record.start, '2026-12-17T08:00:00.000Z');
    assert.ok(!('organizerIcsContent' in record));
  });
}
test('invalid signature does not deliver', async () => {
  let calls = 0;
  assert.equal((await send(booking, () => calls++, 'wrong')).status, 401);
  assert.equal(calls, 0);
});
test('malformed, unrelated and failed deliveries are distinguished', async () => {
  let calls = 0;
  const fail = () => {calls++; throw Error('temporary');};
  assert.equal((await send({...booking,payload:{...booking.payload,uid:''}},fail)).status,400);
  assert.equal((await send({...booking,payload:{...booking.payload,type:'another-event'}},fail)).status,204);
  assert.equal((await send({...booking,triggerEvent:'MEETING_ENDED'},fail)).status,204);
  assert.equal((await send(booking,fail)).status,503);
  assert.equal(calls,1);
});

import { bookingEvent } from '../lib/cal-booking.mjs';
import { syncBooking } from '../lib/twenty-booking.mjs';

const event = bookingEvent(booking);
function memoryDb(initial = []) {
  const entries = initial.map(r => ({...r}));
  const people = [];
  let writes = 0;
  const db = {
    async entries(f) {
      if (f.or) return entries.filter(r => f.or.some(x => r.bookingReference === x.bookingReference.eq));
      if (f.id) return entries.filter(r => r.id === f.id.eq);
      return entries.filter(r => r.contactEmail?.toLowerCase() === f.contactEmail.ilike);
    },
    async people() {return people;},
    async create(object,record) {
      (object === 'people' ? people : entries).push({...record});
      writes++;
    },
    async update(record,data) {Object.assign(record,data);writes++;}
  };
  return {db,entries,people,writes:()=>writes};
}

test('website lead stays on its board, retaining attribution through reschedule, cancel and stale retries', async () => {
  const mem = memoryDb([{id:'existing',source:'awaypods_website',contactEmail:event.email,
    funnelStageId:'contacted',appDetails:{originalCampaign:'paid'}}]);
  await syncBooking(event,mem.db);
  const moved = {...event,uid:'booking-two',previousUid:event.uid,status:'rescheduled',
    start:'2026-12-18T21:00:00.000Z',end:'2026-12-18T21:30:00.000Z',observedAt:'2026-12-10T00:00:00.000Z'};
  await syncBooking(moved,mem.db);
  await syncBooking({...moved,status:'cancelled',observedAt:'2026-12-11T00:00:00.000Z'},mem.db);
  await syncBooking(event,mem.db);
  await syncBooking(moved,mem.db);
  assert.equal(mem.entries.length,1);
  assert.equal(mem.people.length,0);
  assert.equal(mem.writes(),3);
  const [entry] = mem.entries;
  assert.equal(entry.confirmationStatus,'Cancelled');
  assert.equal(entry.bookingStartTime,'02:30');
  assert.equal(entry.bookingStartDate,'2026-12-19');
  assert.equal(entry.appDetails.originalCampaign,'paid');
  assert.equal(entry.funnelStageId,'contacted');
});

test('a direct link creates one person and one entry across retries', async () => {
  const mem=memoryDb();
  await syncBooking(event,mem.db);
  await syncBooking(event,mem.db);
  assert.equal(mem.writes(),2);
  assert.equal(mem.people.length,1);
  assert.equal(mem.entries.length,1);
  assert.equal(mem.entries[0].personId,mem.people[0].id);
});

test('ambiguous enquiries and pending or mismatched submission IDs do not write',async () => {
  const mem=memoryDb(['a','b'].map(id=>({id,contactEmail:event.email,source:'awaypods_website'})));
  await assert.rejects(syncBooking(event,mem.db),/ambiguous/);
  await assert.rejects(syncBooking({...event,submissionId:'later'},mem.db),/awaiting/);
  await assert.rejects(syncBooking({...event,submissionId:'a',email:'other@example.com'},mem.db),/mismatch/);
  assert.equal(mem.writes(),0);
});
