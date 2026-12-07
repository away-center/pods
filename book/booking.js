(() => {
  'use strict';

  const zones = ['America/New_York', 'America/Chicago', 'America/Denver', 'America/Los_Angeles', 'Europe/London', 'Asia/Kolkata', 'UTC'];
  const weekdays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const template = `
    <p class="booking-demo" data-demo hidden>Preview · Sample slots. Calendar invites are disabled.</p>
    <p class="booking-message" role="status" data-loading>Loading the booking calendar…</p>
    <p class="booking-message" role="status" data-offline hidden>Online booking is currently unavailable. <a href="/contact/">Contact Away Pods</a> to arrange a call.</p>
    <form class="booking-contact" data-booking-contact hidden>
      <h2>Your details</h2>
      <label>Your name<input name="name" autocomplete="name" required maxlength="120"></label>
      <label>Work email<input name="email" type="email" autocomplete="email" required maxlength="254"></label>
      <label><span>What would you like to discuss? <small>(optional)</small></span><textarea name="brief" maxlength="5000" rows="3"></textarea></label>
      <div hidden aria-hidden="true"><label>Leave this blank<input name="contact_url" tabindex="-1" autocomplete="off"></label></div>
      <p class="booking-error" role="alert" data-details-error hidden></p>
      <button type="submit" class="booking-primary">Choose a time <span aria-hidden="true">→</span></button>
    </form>
    <div class="booking-schedule" data-schedule hidden>
      <h3 tabindex="-1" data-schedule-title>Choose a time</h3>
      <p class="booking-caption">30-minute call · Google Meet</p>
      <div data-controls>
        <div class="booking-host-group" role="group" aria-label="Choose a host" data-hosts></div>
        <p class="booking-caption" data-partial hidden>Some host calendars are temporarily unavailable.</p>
        <label class="booking-timezone">Time zone <select data-zone aria-label="Time zone"></select></label>
        <div class="booking-date-time">
          <div class="booking-calendar">
            <div class="booking-month">
              <strong data-month></strong>
              <div class="booking-month-buttons">
                <button type="button" data-prev aria-label="Previous month">‹</button>
                <button type="button" data-next aria-label="Next month">›</button>
              </div>
            </div>
            <div class="booking-days booking-weekdays" aria-hidden="true" data-weekdays></div>
            <div class="booking-days" aria-label="Available dates" role="group" data-days></div>
          </div>
          <div class="booking-times">
            <strong data-day-heading>Available times</strong>
            <p class="booking-caption" data-empty hidden></p>
            <div class="booking-slots" role="group" aria-label="Available times" data-times></div>
          </div>
        </div>
      </div>
      <p class="booking-error" role="alert" data-booking-error hidden></p>
      <p class="booking-message" role="status" data-booking-progress hidden>Confirming your call…</p>
      <button type="button" class="booking-primary booking-confirm" data-confirm disabled>Confirm booking <span aria-hidden="true">→</span></button>
    </div>
    <div class="booking-result" data-result tabindex="-1" hidden>
      <h3 data-result-title></h3>
      <p data-result-time></p>
      <p class="booking-caption" data-result-copy></p>
      <a class="booking-primary" data-meet target="_blank" rel="noopener noreferrer" hidden>Open Google Meet <span aria-hidden="true">↗</span></a>
    </div>`;

  function monthOffset(month, offset) {
    const date = new Date(`${month}T12:00:00Z`);
    date.setUTCMonth(date.getUTCMonth() + offset);
    return date.toISOString().slice(0, 10);
  }

  function monthOf(day) {
    return `${day.slice(0, 7)}-01`;
  }

  function button(className, label) {
    const control = document.createElement('button');
    control.type = 'button';
    control.className = className;
    control.textContent = label;
    return control;
  }

  function mount(element, enquiry) {
    element.classList.add('pods-booking');
    element.innerHTML = template;
    const find = name => element.querySelector(`[data-${name}]`);
    const contact = find('booking-contact');
    const schedule = find('schedule');
    const controls = find('controls');
    const offline = find('offline');
    const zoneInput = find('zone');
    const confirm = find('confirm');
    const error = find('booking-error');
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    let zone = localZone;
    let dayFormat = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'});
    let available;
    let lead = enquiry;
    let month;
    let date;
    let selected;
    let hostId = 'any';
    let busy = false;
    let blocked = false;

    const dayKey = instant => {
      const parts = Object.fromEntries(dayFormat.formatToParts(new Date(instant)).map(part => [part.type, part.value]));
      return `${parts.year}-${parts.month}-${parts.day}`;
    };
    const dayLabel = (day, options) => new Intl.DateTimeFormat('en-US', {...options, timeZone: 'UTC'}).format(new Date(`${day}T12:00:00Z`));
    const timeLabel = (start, withZone = false) => new Intl.DateTimeFormat('en-US', {
      timeZone: zone, hour: 'numeric', minute: '2-digit', ...(withZone ? {timeZoneName: 'short'} : {})
    }).format(new Date(start));
    const hostName = id => available.hosts.find(host => host.id === id).name;
    const slotsForHost = () => available.slots.filter(slot => hostId === 'any' || slot.hostId === hostId);

    for (const timeZone of new Set([localZone, ...zones])) {
      zoneInput.add(new Option(timeZone.replaceAll('_', ' ').replaceAll('/', ' / '), timeZone));
    }
    zoneInput.value = zone;
    find('weekdays').replaceChildren(...weekdays.map(label => {
      const item = document.createElement('span');
      item.textContent = label;
      return item;
    }));

    function showError(message) {
      error.textContent = message || '';
      error.hidden = !message;
    }

    function renderHosts() {
      const hostButtons = [
        {id: 'any', name: 'Any available host', available: true},
        ...available.hosts
      ].map(host => {
        const control = button('booking-host', host.name);
        control.disabled = !host.available;
        control.dataset.host = host.id;
        control.setAttribute('aria-pressed', String(host.id === hostId));
        if (host.role) {
          const role = document.createElement('small');
          role.textContent = host.role;
          control.append(role);
        }
        control.addEventListener('click', () => {
          hostId = host.id;
          for (const item of find('hosts').children) item.setAttribute('aria-pressed', String(item.dataset.host === hostId));
          showError('');
          selectMonth(month);
        });
        return control;
      });
      find('partial').hidden = available.hosts.every(host => host.available);
      find('hosts').replaceChildren(...hostButtons);
    }

    function selectMonth(value) {
      month = value;
      date = slotsForHost().map(slot => dayKey(slot.start)).find(day => monthOf(day) === month);
      renderCalendar();
    }

    function renderCalendar(focusDay) {
      const byDay = new Map();
      for (const slot of slotsForHost()) {
        const day = dayKey(slot.start);
        if (!byDay.has(day)) byDay.set(day, []);
        byDay.get(day).push(slot);
      }
      find('month').textContent = dayLabel(month, {month: 'long', year: 'numeric'});
      find('prev').disabled = month <= monthOf(dayKey(available.from));
      find('next').disabled = month >= monthOf(dayKey(available.until));
      const blank = new Date(`${month}T12:00:00Z`).getUTCDay();
      const days = [];
      for (let index = 0; index < blank; index++) days.push(document.createElement('span'));
      let focused;
      const dateLabelOptions = {weekday: 'long', month: 'long', day: 'numeric', year: 'numeric'};
      const lastDay = new Date(Date.parse(monthOffset(month, 1)) - 86400000).getUTCDate();
      for (let number = 1; number <= lastDay; number++) {
        const day = `${month.slice(0, 8)}${String(number).padStart(2, '0')}`;
        const control = button('booking-day', number);
        control.disabled = !byDay.has(day);
        control.setAttribute('aria-label', dayLabel(day, dateLabelOptions));
        control.setAttribute('aria-pressed', String(date === day));
        control.addEventListener('click', () => {
          date = day;
          showError('');
          renderCalendar(day);
        });
        if (focusDay === day) focused = control;
        days.push(control);
      }
      find('days').replaceChildren(...days);
      focused?.focus({preventScroll: true});

      const slots = byDay.get(date) || [];
      find('day-heading').textContent = date ? dayLabel(date, {weekday: 'long', month: 'short', day: 'numeric'}) : 'Available times';
      const empty = find('empty');
      empty.hidden = slots.length > 0;
      empty.textContent = 'No open times this month. Try another host or month.';
      selected = null;
      confirm.disabled = true;
      const times = slots.map(slot => {
        const control = button('booking-slot', timeLabel(slot.start));
        control.setAttribute('aria-pressed', 'false');
        const name = document.createElement('small');
        name.textContent = hostName(slot.hostId);
        control.append(name);
        control.addEventListener('click', () => {
          selected = slot;
          showError('');
          for (const item of find('times').children) item.setAttribute('aria-pressed', String(item === control));
          confirm.disabled = blocked;
        });
        return control;
      });
      find('times').replaceChildren(...times);
    }

    async function load() {
      const response = await fetch('/api/booking', {signal: AbortSignal.timeout(8500)});
      if (!response.ok) throw new Error('unavailable');
      available = await response.json();
      if (!available.hosts.some(host => host.id === hostId && host.available)) hostId = 'any';
      find('demo').hidden = available.mode !== 'demo';
      renderHosts();
      const first = slotsForHost()[0]?.start || available.from;
      selectMonth(monthOf(dayKey(first)));
    }

    function openCalendar() {
      contact.hidden = true;
      schedule.hidden = false;
      find('schedule-title').focus({preventScroll: true});
    }

    contact.addEventListener('submit', async event => {
      event.preventDefault();
      const submit = contact.querySelector('button[type="submit"]');
      if (submit.disabled || !contact.reportValidity()) return;
      submit.disabled = true;
      const detailsError = find('details-error');
      detailsError.hidden = true;
      try {
        const fields = contact.elements;
        if (!fields.name.value.trim() || fields.contact_url.value) throw new Error('Please enter your name and work email.');
        const brief = fields.brief.value.trim() || 'Away Pods exploratory call';
        lead = available.mode === 'demo'
          ? {name: fields.name.value.trim(), email: fields.email.value.trim()}
          : await window.podsEnquiry.send(contact, {page: 'start', role: 'Something else', brief});
        openCalendar();
      } catch (reason) {
        detailsError.textContent = reason.message;
        detailsError.hidden = false;
      } finally {
        submit.disabled = false;
      }
    });

    zoneInput.addEventListener('change', () => {
      zone = zoneInput.value;
      dayFormat = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit'});
      selectMonth(monthOf(dayKey(slotsForHost()[0]?.start || available.from)));
    });
    find('prev').addEventListener('click', () => selectMonth(monthOffset(month, -1)));
    find('next').addEventListener('click', () => selectMonth(monthOffset(month, 1)));

    confirm.addEventListener('click', async () => {
      if (!selected || !lead || busy || blocked) return;
      busy = true;
      controls.inert = true;
      confirm.disabled = true;
      find('booking-progress').hidden = false;
      showError('');
      let result;
      try {
        const booking = {...selected, ...lead, timeZone: zone};
        const response = await fetch('/api/booking', {
          method: 'POST', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify(booking), signal: AbortSignal.timeout(19500)
        });
        result = await response.json();
        if (!response.ok && !result.error) result = {error: 'unknown'};
      } catch {
        result = {error: 'unknown'};
      } finally {
        busy = false;
        controls.inert = false;
        find('booking-progress').hidden = true;
      }
      if (result.booking) {
        showResult(result);
        return;
      }
      if (result.error === 'taken') {
        busy = true;
        controls.inert = true;
        try {
          await load();
          showError('This time has just been taken. Please choose a new time.');
          find('schedule-title').focus();
          return;
        } catch {
          showError('This time has just been taken. Try refreshing to see the latest availability.');
          return;
        } finally {
          busy = false;
          controls.inert = false;
        }
      }
      if (result.error === 'receipt') {
        blocked = true;
        showError('Your booking session has expired. Reopen the booking page to start a new session.');
      } else if (!result.error || result.error === 'unknown') {
        blocked = true;
        showError('We couldn’t verify your booking. Check your email for an invitation before making another booking.');
      } else {
        showError('We couldn’t book this time. Please try again or contact Away Pods.');
        confirm.disabled = false;
      }
    });

    function showResult({booking, mode}) {
      schedule.hidden = true;
      const accepted = booking.status === 'accepted';
      find('result-title').textContent = mode === 'demo' ? 'Preview booking complete' : accepted ? 'Your call is booked' : 'Booking request received';
      const day = dayLabel(dayKey(booking.start), {weekday: 'long', month: 'long', day: 'numeric'});
      find('result-time').textContent = `${day} · ${timeLabel(booking.start)}–${timeLabel(booking.end, true)} · ${booking.hostName}`;
      find('result-copy').textContent = mode === 'demo' ? 'This was a sample booking.' : accepted
        ? 'Check your email for the calendar invitation, meeting link and options to reschedule or cancel.'
        : 'Look out for an email once the host confirms your call.';
      const meet = find('meet');
      if (accepted && booking.meetUrl) {
        meet.href = booking.meetUrl;
        meet.hidden = false;
      }
      const result = find('result');
      result.hidden = false;
      result.focus();
      if (mode === 'live' && accepted) window.podsEnquiry.track('pods_booking_confirmed', {eventId: lead.submissionId, cta: lead.cta});
    }

    load().then(() => {
      find('loading').hidden = true;
      if (lead) openCalendar();
      else contact.hidden = false;
    }).catch(() => {
      find('loading').hidden = true;
      offline.hidden = false;
      if (lead) offline.replaceChildren('Your enquiry is saved. We’ll follow up by email to arrange a call.');
    });
  }

  window.podsBooking = {mount};
  const page = document.querySelector('[data-booking-page]');
  if (page) mount(page);
})();
