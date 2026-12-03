(() => {
  'use strict';
  const menu = document.querySelector('[data-menu]');
  const nav = document.getElementById('pods-navigation');
  if (menu && nav) {
    const close = () => { menu.setAttribute('aria-expanded','false'); nav.classList.remove('is-open'); };
    menu.addEventListener('click',() => {
      const open = menu.getAttribute('aria-expanded') !== 'true';
      menu.setAttribute('aria-expanded',String(open)); nav.classList.toggle('is-open',open);
    });
    nav.addEventListener('click',event => { if (event.target.closest('a')) close(); });
    document.addEventListener('keydown',event => { if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') { close(); menu.focus(); } });
    document.addEventListener('click',event => { if (!nav.contains(event.target) && !menu.contains(event.target)) close(); });
  }
  document.querySelectorAll('[data-unified-form]').forEach(form => podsEnquiry.bind(form,{context:{page:'contact'}}));
  // Mirror existing accordion state onto its focusable control for assistive technology.
  document.querySelectorAll('.faq-i').forEach((item,index) => {
    const button = item.querySelector('.faq-q'), answer = item.querySelector('.faq-a');
    answer.id ||= `faq-answer-${index}`;
    button.setAttribute('aria-controls',answer.id);
    const sync = () => { const open = item.getAttribute('aria-expanded') === 'true'; button.setAttribute('aria-expanded',String(open)); answer.setAttribute('aria-hidden',String(!open)); };
    new MutationObserver(sync).observe(item,{attributes:true,attributeFilter:['aria-expanded']}); sync();
  });

  // Additive native media players. Empty config means no empty/broken embeds.
  // Sources must be direct downloadable HTTPS MP4 URLs, not Drive viewing pages.
  const placements = {
    nirvaan1: {label:'Away Pods: your team in India', title:'Build your team in India', topic:'THE MODEL', runtime:'1:13'},
    nirvaan2: {label:'Away Pods: what work can you hand off?', title:'What work can you hand off?', topic:'THE OPPORTUNITY', runtime:'1:22'},
    uj: {label:'Away Pods: find people you would hire', title:'Find people you would hire', topic:'YOUR QUESTIONS', runtime:'1:50'}
  };
  const mediaConfig = window.PODS_CONFIG?.videos || {};
  const podsVideos = [];
  // Both landing pages use the approved WebP posters and viewport playback.
  const homeMedia = document.body.classList.contains('pods-home');
  const updatedMedia = homeMedia || (/^\/start\/?$/.test(location.pathname) && Boolean(document.getElementById('ap-page')));
  const startViewport = updatedMedia && 'IntersectionObserver' in window;
  const playbackMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let startPlayback = null;
  function installStartViewportPlayback(videos, env) {
  const {doc, motion, Observer, dialog} = env;
  const states = new Map(videos.map(video => [video, {ratio:0, internalPauses:0, manualPaused:false, blocked:false, pending:null, autoPlaying:false}]));
  const pause = video => {
    const state = states.get(video);
    if (!state) return;
    state.pending = null;
    state.autoPlaying = false;
    if (!video.paused) {
      state.internalPauses++;
      video.pause();
    }
  };
  const hidden = () => doc.hidden || Boolean(dialog?.open);
  function reconcile() {
    if (hidden()) { videos.forEach(pause); return; }
    for (const video of videos) {
      const state = states.get(video);
      if (state.ratio < 0.2 || (motion.matches && state.autoPlaying)) pause(video);
    }
    if (motion.matches || videos.some(v => !v.paused || states.get(v).pending)) return;
    const next = videos.filter(v => {
      const s = states.get(v);
      return s.ratio >= 0.5 && !s.manualPaused && !s.blocked && !v.ended;
    }).sort((a,b) => states.get(b).ratio - states.get(a).ratio)[0];
    if (!next) return;
    const state = states.get(next), request = {};
    state.pending = request;
    state.autoPlaying = true;
    // Browsers generally permit autoplay only when muted. Never autoplay sound.
    next.muted = true;
    try {
      Promise.resolve(next.play()).then(() => {
        if (state.pending === request) state.pending = null;
      }, () => {
        if (state.pending !== request) return;
        state.pending = null;
        state.autoPlaying = false;
        state.blocked = true;
      });
    } catch (_) {
      state.pending = null; state.autoPlaying = false; state.blocked = true;
    }
  }
  videos.forEach(video => {
    const state = states.get(video);
    video.addEventListener('play', () => {
      if (video.paused) return;
      state.manualPaused = false;
      state.blocked = false;
      if (hidden() || state.ratio < 0.2) { pause(video); return; }
      // Only one player at a time; a visitor can choose another with native controls.
      videos.forEach(other => { if (other !== video) pause(other); });
    });
    video.addEventListener('pause', () => {
      if (state.internalPauses) { state.internalPauses--; return; }
      state.autoPlaying = false;
      state.pending = null;
      if (!video.ended) state.manualPaused = true;
    });
    video.addEventListener('ended', () => {
      state.autoPlaying = false;
      state.pending = null;
    });
    video.addEventListener('volumechange', () => {
      // An explicit unmute during automatic playback is a user choice.
      if (!video.muted && !video.paused) state.autoPlaying = false;
    });
  });
  const observer = new Observer(entries => {
    entries.forEach(entry => {
      const state = states.get(entry.target);
      state.ratio = entry.intersectionRatio;
      if (state.ratio < 0.2) state.blocked = false;
    });
    reconcile();
  }, {threshold:[0,0.2,0.5,1]});
  videos.forEach(video => observer.observe(video));
  doc.addEventListener('visibilitychange', reconcile);
  motion.addEventListener?.('change', reconcile);
  if (dialog && env.MutationObserver) {
    new env.MutationObserver(reconcile).observe(dialog,{attributes:true,attributeFilter:['open']});
  }
  return {pause, reconcile};
}
  const isHttps = value => typeof value === 'string' && /^https:\/\/[^\s]+$/i.test(value);
  const narrow = window.matchMedia('(max-width: 700px)');
  document.querySelectorAll('[data-pods-video-slot]').forEach(slot => {
    const key = slot.dataset.podsVideoSlot;
    const data = mediaConfig[key];
    if (!data || !isHttps(data.landscape)) return;
    const video = document.createElement('video');
    video.setAttribute('data-pods-video', '');
    video.setAttribute('aria-label', placements[key]?.label || 'Away Pods video');
    video.controls = true;
    video.autoplay = false; // autoplay is driven by the viewport, not by page load.
    video.playsInline = true;
    if (startViewport && !playbackMotion.matches) {
      video.defaultMuted = true;
      video.muted = true;
    }
    video.preload = 'none';
    const posterForViewport = () => {
      if (key === 'uj' && narrow.matches) {
        if (updatedMedia && isHttps(data.startPortraitPoster)) return data.startPortraitPoster;
        if (isHttps(data.portraitPoster)) return data.portraitPoster;
      }
      return updatedMedia && isHttps(data.startPoster) ? data.startPoster : data.poster;
    };
    const applyPoster = () => {
      const poster = posterForViewport();
      if (isHttps(poster) && video.poster !== poster) video.poster = poster;
    };
    applyPoster();
    const sourceForViewport = () => key === 'uj' && narrow.matches && isHttps(data.portrait) ? data.portrait : data.landscape;
    const setSource = () => {
      if (video.src === sourceForViewport()) return;
      const wasStarted = video.currentTime > 0 && !video.ended;
      const previousTime = video.currentTime;
      if (startPlayback) startPlayback.pause(video); else video.pause();
      video.src = sourceForViewport();
      if (wasStarted) video.addEventListener('loadedmetadata', () => {
        video.currentTime = Math.min(previousTime, video.duration || previousTime);
      }, {once:true});
      video.dataset.mobilePortrait = String(key === 'uj' && narrow.matches && isHttps(data.portrait));
    };
    setSource();
    if (key === 'uj') narrow.addEventListener('change', () => {
      applyPoster();
      setSource();
      startPlayback?.reconcile();
    });
    if (isHttps(data.captions)) {
      const track = document.createElement('track');
      track.kind = 'captions'; track.srclang = 'en'; track.label = 'English'; track.src = data.captions;
      video.append(track);
    }
    const kicker = document.createElement('div');
    kicker.className = 'pods-media-kicker';
    const episode = document.createElement('span');
    episode.textContent = `AWAY PODS / ${placements[key]?.topic || 'VIDEO'}`;
    const runtime = document.createElement('span');
    runtime.className = 'pods-media-length';
    runtime.textContent = placements[key]?.runtime || '';
    kicker.append(episode, runtime);
    const caption = document.createElement('figcaption');
    caption.textContent = placements[key]?.title || 'Away Pods video';
    if (slot.hasAttribute('data-pods-editorial')) {
      // Reference speaker portraits from the supplied HTML; original native posters remain untouched.
      const portraits = {nirvaan1:'data:image/webp;base64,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',nirvaan2:'data:image/webp;base64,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',uj:'data:image/jpeg;base64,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'};
      const stage = document.createElement('div');
      stage.className = 'pods-editorial-stage';
      const cover = document.createElement('button');
      cover.type = 'button';
      cover.className = 'pods-editorial-cover';
      cover.setAttribute('aria-label', 'Play ' + placements[key].title + ', ' + placements[key].runtime);
      const copy = document.createElement('span');
      copy.className = 'pods-cover-copy';
      const logo = document.createElement('img');
      logo.src = '/assets/brand/away-pods-logo.svg'; logo.alt = 'away Pods'; logo.className = 'pods-cover-logo';
      const topic = document.createElement('span'); topic.className = 'pods-cover-topic'; topic.textContent = placements[key].topic;
      const title = document.createElement('span'); title.className = 'pods-cover-title'; title.textContent = placements[key].title;
      copy.append(logo, topic, title);
      const visual = document.createElement('span'); visual.className = 'pods-cover-visual';
      const photo = document.createElement('img'); photo.className = 'pods-cover-photo'; photo.alt = ''; photo.loading = 'lazy'; photo.decoding = 'async';
      photo.src = portraits[key] || data.poster;
      visual.append(photo);
      const play = document.createElement('span'); play.className = 'pods-cover-play'; play.setAttribute('aria-hidden','true');
      play.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3l15 9L7 21z"/></svg>';
      const duration = document.createElement('span'); duration.className = 'pods-cover-duration'; duration.textContent = placements[key].runtime;
      cover.append(copy, visual, play, duration);
      caption.textContent = (key === 'uj' ? 'Udbhav' : 'Nirvaan') + ' · ' + placements[key].runtime;
      video.hidden = true;
      cover.addEventListener('click', () => {
        cover.hidden = true; video.hidden = false;
        video.focus({preventScroll:true});
        const request = video.play(); if (request) request.catch(() => {});
      });
      stage.append(cover,video); slot.append(stage,caption);
    } else {
      if (homeMedia) {
        const title = document.createElement('span');
        title.textContent = caption.textContent;
        const sound = document.createElement('button');
        sound.type = 'button'; sound.className = 'home-video-sound';
        const syncSound = () => {
          sound.textContent = video.muted || video.volume === 0 ? 'Sound on' : 'Sound off';
          sound.setAttribute('aria-label', (video.muted || video.volume === 0 ? 'Turn sound on: ' : 'Mute: ') + placements[key].title);
        };
        sound.addEventListener('click', () => {
          if (video.muted || video.volume === 0) { video.muted = false; if (video.volume === 0) video.volume = 1; }
          else video.muted = true;
          syncSound();
        });
        video.addEventListener('volumechange', syncSound); syncSound();
        caption.replaceChildren(title, sound);
      }
      slot.append(kicker, video, caption);
    }
    slot.hidden = false;
    podsVideos.push(video);
    if (!startViewport) video.addEventListener('play', () => {
      podsVideos.forEach(other => { if (other !== video && !other.paused) other.pause(); });
    });
  });
  document.querySelectorAll('[data-pods-video-showcase]').forEach(showcase => {
    if (showcase.querySelector('figure:not([hidden])')) showcase.hidden = false;
  });
  if (startViewport && podsVideos.length) {
    startPlayback = installStartViewportPlayback(podsVideos, {doc:document, motion:playbackMotion, Observer:IntersectionObserver, dialog:document.getElementById('book'), MutationObserver:window.MutationObserver});
  } else if (podsVideos.length && 'IntersectionObserver' in window) {
    const pauseOffscreen = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.intersectionRatio < 0.2 && !entry.target.paused) entry.target.pause();
      });
    }, {threshold:[0,0.2,0.5,1]});
    podsVideos.forEach(video => pauseOffscreen.observe(video));
  }
  if (!startViewport) document.addEventListener('visibilitychange', () => {
    if (document.hidden) podsVideos.forEach(video => { if (!video.paused) video.pause(); });
  });

})();
