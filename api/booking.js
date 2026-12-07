const {availability, book, configuration} = require('../lib/booking.cjs');

module.exports = async (request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  const reply = (status, data) => response.status(status).json(data);
  if (!['GET', 'POST'].includes(request.method)) {
    response.setHeader('Allow', 'GET, POST');
    return reply(405, {error: 'method'});
  }
  const config = configuration();
  if (!config) return reply(503, {error: 'offline'});
  const now = Date.now();
  if (request.method === 'GET') {
    const result = await availability(config, now);
    if (!result.hosts.some(host => host.available)) return reply(503, {error: 'unavailable'});
    return reply(200, result);
  }

  const {host, origin} = request.headers;
  const local = process.env.PODS_LOCAL_PREVIEW === '1' && /^(localhost|127\.0\.0\.1):\d+$/.test(host || '');
  if (origin !== `${local ? 'http' : 'https'}://${host}` ||
      !request.headers['content-type']?.startsWith('application/json')) return reply(400, {error: 'invalid'});
  let data;
  try {
    const raw = typeof request.body === 'string' ? request.body : JSON.stringify(request.body);
    if (raw && Buffer.byteLength(raw) <= 4096) data = JSON.parse(raw);
  } catch { /* Public validation errors share the same response. */ }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return reply(400, {error: 'invalid'});

  const result = await book(config, data, now);
  const errorStatuses = {invalid: 400, receipt: 401, taken: 409, unavailable: 503, rejected: 422, unknown: 502};
  return reply(errorStatuses[result.error] || 200, result);
};
