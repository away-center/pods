import { syncBooking, twentyClient } from '../../lib/twenty-booking.mjs';
import { bookingEvent, hasSignature } from '../../lib/cal-booking.mjs';

const reply = status => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } });

export async function receive(request, config, deliver) {
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { Allow: 'POST' } });
  if (!config.secret) return reply(503);
  if (Number(request.headers.get('content-length')) > 256 * 1024) return reply(413);
  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > 256 * 1024) return reply(413);
  if (!hasSignature(bytes, request.headers.get('x-cal-signature-256'), config.secret)) return reply(401);
  let event;
  try {
    event = bookingEvent(JSON.parse(bytes.toString('utf8')));
  } catch {
    return reply(400);
  }
  if (!event) return reply(204);
  try {
    await deliver(event);
    return reply(204);
  } catch {
    // Upstream failures must remain retryable. Never log booking bodies or credentials.
    return reply(503);
  }
}

export default {
  fetch(request) {
    const production = process.env.VERCEL_ENV === 'production';
    const secret = production ? process.env.PODS_CAL_WEBHOOK_SECRET : process.env.PODS_TEST_CAL_WEBHOOK_SECRET;
    const key = production ? process.env.PODS_TWENTY_API_KEY : process.env.PODS_TEST_TWENTY_API_KEY;
    return receive(request, {secret}, event => syncBooking(event, twentyClient(key)));
  }
};
