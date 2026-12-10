import { createHash } from 'node:crypto';

const pipelineId = '74ab94b3-de93-4bb4-89c2-ff41d5cb1b25';
const funnelId = '74ab94b3-de93-4bb4-89c2-ff41d5cb1b20';
const newStageId = '5a3e751e-12f6-4c68-aae3-1e42601d8489';

const entryFields = 'id updatedAt contactEmail bookingReference appDetails source';
const entriesQuery = `query($filter:PipelineEntryFilterInput!){
  pipelineEntries(first:40,filter:$filter){edges{node{${entryFields}}} pageInfo{hasNextPage}}
}`;
const peopleQuery = `query($filter:PersonFilterInput!){
  people(first:2,filter:$filter){edges{node{id emails{primaryEmail}}} pageInfo{hasNextPage}}
}`;
const updateMutation = `mutation($filter:PipelineEntryFilterInput!,$data:PipelineEntryUpdateInput!){
  updatePipelineEntries(filter:$filter,data:$data){id}
}`;

function stableId(kind, key) {
  const h = createHash('sha256').update('away-pods/cal/' + kind + '/' + key).digest('hex');
  return [h.slice(0,8),h.slice(8,12),'4'+h.slice(13,16),'a'+h.slice(17,20),h.slice(20,32)].join('-');
}

export function twentyClient(key, fetcher = fetch) {
  if (!key) throw Error('missing_crm_key');
  async function post(path, data) {
    const response = await fetcher('https://crm.away.center' + path, {
      method:'POST', redirect:'error', headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
      signal:AbortSignal.timeout(8000), body:JSON.stringify(data)
    });
    if (!response.ok) throw Error('crm_http_' + response.status);
    const result = await response.json();
    if (result.errors?.length || !result.data) throw Error('crm_rejected_request');
    return result.data;
  }
  async function list(query, field, filter) {
    const result = await post('/graphql',{query,variables:{filter}});
    const page = result[field];
    if (!Array.isArray(page?.edges) || page.pageInfo?.hasNextPage) throw Error('ambiguous_crm_match');
    return page.edges.map(edge => edge.node);
  }
  return {
    entries: filter => list(entriesQuery,'pipelineEntries',{and:[{pipelineId:{eq:pipelineId}},filter]}),
    people: filter => list(peopleQuery,'people',filter),
    create: (object,data) => post('/rest/'+object,data),
    async update(entry, data) {
      const filter = {and:[{id:{eq:entry.id}},{pipelineId:{eq:pipelineId}},{updatedAt:{eq:entry.updatedAt}}]};
      const r = await post('/graphql',{query:updateMutation,variables:{filter,data}});
      if (r.updatePipelineEntries?.length !== 1) throw Error('concurrent_update');
    }
  };
}

function unique(rows) {
  if (rows.length > 1) throw Error('ambiguous_crm_match');
  return rows[0];
}

function dateFields(iso) {
  const parts = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',
    day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(iso));
  const v = Object.fromEntries(parts.map(p => [p.type,p.value]));
  return {date:v.year+'-'+v.month+'-'+v.day, time:v.hour+':'+v.minute};
}

function related(entry,event) {
  const history = entry.appDetails?.calBooking?.uids || [];
  return [event.uid,event.previousUid].filter(Boolean).some(uid =>
    entry.bookingReference === 'cal:'+uid || history.includes(uid));
}

function bookingPatch(entry,event) {
  const old = entry.appDetails?.calBooking;
  const ranks = {booked:1,rescheduled:2,cancelled:3};
  if (old && (old.observedAt > event.observedAt ||
      (old.observedAt === event.observedAt && ranks[old.status] >= ranks[event.status]) ||
      (old.uid !== event.uid && old.uids?.includes(event.uid)))) return null;
  const start = dateFields(event.start), end = dateFields(event.end);
  const uids = [...new Set([...(old?.uids || []),event.previousUid,event.uid].filter(Boolean))];
  return {
    bookingReference:'cal:'+event.uid,
    confirmationStatus:{booked:'Booked',rescheduled:'Rescheduled',cancelled:'Cancelled'}[event.status],
    bookingStartDate:start.date,bookingStartTime:start.time,bookingEndDate:end.date,bookingEndTime:end.time,
    cancelledAt:event.status === 'cancelled' ? event.observedAt : null,
    appDetails:{...entry.appDetails,calBooking:{uid:event.uid,uids,status:event.status,
      start:event.start,end:event.end,timeZone:event.timeZone,observedAt:event.observedAt}}
  };
}

function emailPattern(email) { return email.replace(/[\\_%]/g, ch => '\\'+ch); }

export async function syncBooking(event, db) {
  const references = [event.uid,event.previousUid].filter(Boolean).map(uid => ({bookingReference:{eq:'cal:'+uid}}));
  let entry = unique(await db.entries({or:references}));
  if (event.submissionId && !entry) {
    entry = unique(await db.entries({id:{eq:event.submissionId}}));
    if (!entry) throw Error('awaiting_enquiry');
    if (entry.contactEmail?.trim().toLowerCase() !== event.email) throw Error('enquiry_email_mismatch');
    if (entry.bookingReference && !related(entry,event)) throw Error('enquiry_has_another_booking');
  }
  if (!entry) {
    const candidates = (await db.entries({contactEmail:{ilike:emailPattern(event.email)}}))
      .filter(row => row.contactEmail?.trim().toLowerCase() === event.email);
    entry = unique(candidates.filter(row => related(row,event))) ||
      unique(candidates.filter(row => row.source === 'awaypods_website' && !row.bookingReference));
  }
  if (entry) {
    const data = bookingPatch(entry,event);
    if (data) await db.update(entry,data);
    return;
  }

  // A shared booking link can precede a form. Retried/parallel creates use the same IDs.
  const people = await db.people({emails:{primaryEmail:{ilike:emailPattern(event.email)}}});
  const person = unique(people.filter(p => p.emails?.primaryEmail?.trim().toLowerCase() === event.email));
  const personId = person?.id || stableId('person',event.email);
  if (!person) {
    const [firstName,...rest] = (event.name || event.email).split(/\s+/);
    await db.create('people',{id:personId,name:{firstName,lastName:rest.join(' ')},emails:{primaryEmail:event.email}});
  }
  const id = stableId('booking',event.previousUid || event.uid);
  await db.create('pipelineEntries',{id,externalId:id,personId,pipelineId,funnelId,funnelStageId:newStageId,
    name:(event.name || event.email)+' — Away Pods exploratory call',contactEmail:event.email,
    source:'awaypods_cal',leadSource:'Cal.com',...bookingPatch({},event)});
}
