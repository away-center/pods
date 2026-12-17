(() => {
  'use strict';
  const dialog = document.getElementById('book');
  const form = dialog?.querySelector('#lead-form');
  const enquiry = window.podsEnquiry;
  if (!form || !dialog.showModal || !enquiry) return;

  const home = document.body.classList.contains('pods-home');
  const start = dialog.classList.contains('book');
  const openClass = start ? 'book-open' : 'home-book-open';
  const field = name => form.elements.namedItem(name);
  const byId = id => document.getElementById((start ? '' : 'home-book-') + id);
  const thanks = byId('thanks');
  const sendError = byId('send-error');
  const submit = form.querySelector('[type=submit]');
  const roles = form.querySelectorAll('[name=role]');
  let opener;
  let busy = false;
  let submitted = false;

  function setError(key, message = '') {
    byId('e-' + key).textContent = message;
    const input = key === 'role' ? form.querySelector('fieldset') : field(key);
    if (message) input.setAttribute('aria-invalid', 'true');
    else input.removeAttribute('aria-invalid');
  }

  function openBook(button, source) {
    if (dialog.open) return;
    opener = button || document.querySelector('[data-cta=header_book]');
    if (!busy && !submitted) {
      field('cta_id').value = source.slice(0, 100);
      enquiry.setSource(source);
      if (button?.dataset.role) {
        roles.forEach(input => { input.checked = input.value === button.dataset.role; });
        setError('role');
      }
    }
    if (home) {
      document.querySelector('[data-menu]')?.setAttribute('aria-expanded', 'false');
      document.getElementById('pods-navigation')?.classList.remove('is-open');
      document.querySelectorAll('video[data-pods-video]').forEach(video => video.pause());
    }
    dialog.showModal();
    document.body.classList.add(openClass);
    enquiry.track('pods_form_open', {cta: source});
    (submitted ? thanks : field('name')).focus({preventScroll: true});
  }

  document.querySelectorAll('[data-home-book], [data-open-book]').forEach(button => {
    button.addEventListener('click', event => {
      if (button.matches('a') && (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return;
      event.preventDefault();
      const source = button.dataset.ctaSource || button.dataset.cta || (home ? 'home-header' : 'header_book');
      // enquiry.js already records clicks on links.
      if (!button.matches('a')) enquiry.track('pods_cta_click', {cta: source});
      openBook(button, source);
    });
  });
  dialog.querySelector('[data-close-book]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    document.body.classList.remove(openClass);
    const target = opener?.getClientRects().length ? opener : document.querySelector('[data-menu]');
    target?.focus({preventScroll: true});
  });
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const {left, right, top, bottom} = dialog.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) dialog.close();
  });

  for (const key of ['name', 'email', 'phone']) field(key).addEventListener('input', () => setError(key));
  field('phone_country_code').addEventListener('change', () => setError('phone'));
  roles.forEach(input => input.addEventListener('change', () => setError('role')));

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || submitted) return;
    sendError.hidden = true;
    const name = field('name').value.trim();
    const email = field('email').value.trim();
    const role = field('role').value;
    const phone = field('phone').value.trim();
    const code = field('phone_country_code').value;
    const errors = {};
    if (!name) errors.name = 'Please tell us your name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errors.email = 'Please enter your work email, like name@company.com.';
    if (!role) {
      const alternative = start ? 'Something else' : 'Build your own role';
      errors.role = `Please pick a role, or choose "${alternative}".`;
    }
    if ((phone || code) && (!/^\+[1-9]\d{0,3}$/.test(code) || !/^[0-9() .-]{6,25}$/.test(phone))) {
      errors.phone = 'Please enter a valid country code and phone number, or leave both blank.';
    }
    for (const [key, message] of Object.entries(errors)) setError(key, message);
    const firstError = Object.keys(errors)[0];
    if (firstError) {
      (firstError === 'role' ? roles[0] : field(firstError)).focus();
      return;
    }

    const first = name.split(/\s+/)[0];
    const note = field('note').value.trim();
    busy = true;
    submit.disabled = true;
    form.setAttribute('aria-busy', 'true');
    try {
      // Both dialogs use the optional-phone schema. submission_page captures the actual URL.
      const attendee = await enquiry.send(form, {
        page: 'start', first_name: first, last_name: name.slice(first.length).trim(),
        brief: note ? role + '\n' + note : role, additional_information: note
      });
      submitted = true;
      byId('thanks-name').textContent = ', ' + first;
      form.hidden = true;
      dialog.querySelector('.book-sub').hidden = true;
      thanks.hidden = false;
      enquiry.calendar(thanks, attendee);
      dialog.scrollTop = 0;
      if (dialog.open) thanks.focus();
    } catch {
      sendError.hidden = false;
      sendError.tabIndex = -1;
      if (dialog.open) sendError.focus();
    } finally {
      busy = false;
      submit.disabled = false;
      form.removeAttribute('aria-busy');
    }
  });

  if (!home && ['#ap-form', '#ap-start'].includes(location.hash)) {
    const source = new URLSearchParams(location.search).get('cta_source')?.trim().slice(0, 200);
    openBook(null, source || 'direct');
  }
})();
