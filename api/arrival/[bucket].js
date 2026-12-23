// One accepted request = one rendered /start page, never a unique visitor.
// Vercel groups invocations by URL path. Only finite categories reach the application log.
const buckets = new Set(['hiring_cost_v2','followups_v2','x_other','other','diagnostic']);
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).end();
  }
  const path = req.url.split('?')[0];
  const bucket = path.split('/').pop();
  if (!buckets.has(bucket) || path !== '/api/arrival/' + bucket ||
      req.headers.origin !== 'https://awaypods.com' || req.headers.host !== 'awaypods.com' ||
      (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') ||
      Number(req.headers['content-length'] || 0) !== 0 || req.headers['transfer-encoding']) {
    return res.status(400).end();
  }
  console.info(JSON.stringify({metric:'pods_start_view', bucket, count:1}));
  return res.status(204).end();
};
