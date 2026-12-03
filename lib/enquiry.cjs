const limits = {
  name:120, first_name:120, last_name:120, email:254, company:160, brief:5000,
  hq_country:100, phone:50, phone_country_code:5, company_website:254, additional_information:5000,
  initial_team_size:100, target_timing:100, operating_model:100, pod_config:8000,
  requested_samples:500, founder_call_requested:20, landing_page:2000,
  submission_page:2000, lead_source:200, cta_source:200, page:100,
  submitted_at:40, submission_id:80, contact_url:500, role:100, cta_id:100, gclid:500, gbraid:500, wbraid:500, dclid:500, rdt_cid:500, twclid:500, fbclid:500, msclkid:500, li_fat_id:500, ttclid:500, referrer:2000
};
function validate(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const data = {};
  for (const [key,value] of Object.entries(input)) {
    const max = (Object.hasOwn(limits,key) ? limits[key] : 0) || (/^utm_[a-z0-9_]{1,50}$/.test(key) ? 500 : 0);
    if (!max) continue;
    if (typeof value !== 'string' || value.length > max) return null;
    data[key] = value.trim();
  }
  data.name = data.name || [data.first_name,data.last_name].filter(Boolean).join(' ');
  if (!data.name || data.name.length > 120 || !data.brief || data.contact_url ||
      (!(data.page === 'start' && data.role && !data.phone && !data.phone_country_code) && (!/^\+[1-9]\d{0,3}$/.test(data.phone_country_code || '') || !/^[0-9() .-]{6,25}$/.test(data.phone || ''))) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email || '') ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(data.submission_id || '')) return null;
  if (data.page === 'start' && data.cta_id && !["Operations and admin","Customer support","Sales support","Account manager","Founder's assistant","People and team coordinator","Something else"].includes(data.role)) return null;
  data.received_at = new Date().toISOString();
  return data;
}
module.exports = {validate};
