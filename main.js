/* ═══════════════════════════════════════════════════════════════
   ACE SPADERS — behaviour
   Four motion systems, then chrome. Nothing decorative.
     1. heroChoreography()  pinned, scroll-position-driven hero
        heroSpotlight()     the hero's cursor-trailing light, part of the same idea
     2. flagshipReveal()    ordered stagger on the core four
     3. proofCounters()     one count-up, once
     4. (CSS) + alsoTileBloom()   hover lift, plus a cursor-trailing reveal
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  };

  /* ── 1. HERO CHOREOGRAPHY ──────────────────────────────────────
     Not input hijacking — the page scrolls normally. The stage pins
     and the panels are driven off scroll position, so the reader
     keeps full control of pace and direction.                     */
  function heroChoreography() {
    var hero = document.querySelector('[data-hero]');
    var stage = hero && hero.querySelector('[data-stage]');
    if (!hero || !stage) return;

    // Cinematic only where it can be done well.
    var cine = window.matchMedia(
      '(min-width: 901px) and (pointer: fine) and (prefers-reduced-motion: no-preference)'
    );
    var ticking = false;
    var bound = false;
    var rafId = 0;

    function setBeat(n, t) {
      var e = easeOut(t);
      stage.style.setProperty('--o' + n, e.toFixed(3));
      stage.style.setProperty('--y' + n, ((1 - e) * 46).toFixed(2) + 'px');
    }

    function frame() {
      ticking = false;
      rafId = 0;
      /* A queued frame outlives the listener that scheduled it. Without this
         guard, a resize across the 901px line lands reset() first and then
         this callback rewrites every property from the narrow layout — where
         travel is a couple of dozen pixels, so p slams straight to 1 and the
         static hero inherits an end-state it should never have animated to. */
      if (!cine.matches) return;
      var top = hero.getBoundingClientRect().top;
      var travel = hero.offsetHeight - window.innerHeight;
      var p = travel > 0 ? clamp(-top / travel, 0, 1) : 0;
      var s = stage.style;

      s.setProperty('--scrim', (0.40 + 0.32 * seg(p, 0.14, 0.80)).toFixed(3));

      // Beat 1 is the landing frame — it is never animated in, so the page
      // never opens on an empty screen. Scroll composes beats 2–4 beneath it.
      // Each beat needs roughly a couple of wheel notches to read as an event;
      // at ~60px it fires faster than the input that drives it and the whole
      // reveal collapses into a single flick. Sized against the 200vh hero.
      setBeat(2, seg(p, 0.08, 0.28));   // headline, line two
      setBeat(3, seg(p, 0.30, 0.50));   // identity paragraph
      setBeat(4, seg(p, 0.48, 0.68));   // calls to action

      // the block rides low while it is still half-empty, then rises
      s.setProperty('--cy', ((1 - easeOut(seg(p, 0.05, 0.66))) * 320).toFixed(1) + 'px');
      s.setProperty('--cue', (1 - seg(p, 0, 0.05)).toFixed(3));

      // Composed from 0.68 to the release, and it stays that way. There is
      // deliberately no fade-out: the copy holds at full strength until the
      // pin lets go and the section scrolls off under the next one.
    }

    function onScroll() {
      if (!ticking) { ticking = true; rafId = requestAnimationFrame(frame); }
    }

    function reset() {
      // drop any frame already in flight, or it will repopulate what we clear
      if (rafId) { cancelAnimationFrame(rafId); rafId = 0; }
      ticking = false;
      // hand every custom property back to its settled CSS default
      ['--o2', '--o3', '--o4', '--y2', '--y3', '--y4',
        '--scrim', '--cue', '--cy'].forEach(function (k) { stage.style.removeProperty(k); });
    }

    function sync() {
      if (cine.matches && !bound) {
        bound = true;
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll, { passive: true });
        frame();
      } else if (!cine.matches && bound) {
        bound = false;
        window.removeEventListener('scroll', onScroll);
        window.removeEventListener('resize', onScroll);
        reset();
      }
    }

    sync();
    if (cine.addEventListener) cine.addEventListener('change', sync);
    else if (cine.addListener) cine.addListener(sync);
  }

  /* ── 1b. HERO SPOTLIGHT ─────────────────────────────────────────
     A cursor-trailing mask opens onto the hero clip, with a soft warm
     bloom bleeding past it. --mx/--my/--r are set on .hero__stage and
     inherit down to the two CSS layers that draw it — see styles.css.

     This also owns the video's playback, because the two share a trigger:
     the plate is invisible until the pointer is over the stage, so there
     is no reason to decode a frame before then. */
  var VIDEO_SPEED = 1;      // real time; the clip is ~12s, so a full there-
                            // and-back cycle is ~24s

  function heroSpotlight() {
    if (reduce.matches || !window.matchMedia('(hover: hover)').matches) return;
    var stages = [].slice.call(document.querySelectorAll('.hero__stage'));
    if (!stages.length) return;

    stages.forEach(function (stage) {
      var raw = { x: -999, y: -999 };
      var smooth = { x: -999, y: -999 };
      var running = false;

      var video = stage.querySelector('[data-hero-video]');
      var dir = 1;            // 1 = playing forward, -1 = scrubbing back
      var vRaf = 0, vLast = 0, vOn = false;

      /* Ping-pong. The clip's first and last frames do not match, so plain
         `loop` snaps visibly at the wrap. Forward then backward hides that:
         the seam becomes a turn, and every frame on the way back is one the
         viewer saw a moment earlier.

         The forward leg is native playback, not a scrub. Driving both legs by
         writing currentTime every frame made the clip advance only as fast as
         requestAnimationFrame was served — so anything that starved rAF (a
         busy main thread, a throttled tab, a low-power display) stalled the
         picture, and the motion appeared tied to cursor movement rather than
         to time. play() is driven by the media clock instead and keeps going
         on its own.

         Only the return leg scrubs, because no browser honours a negative
         playbackRate. That is affordable here: the clip is encoded with a
         keyframe every 12 frames, which puts a backward seek at ~0.1ms. */
      function forward() {
        dir = 1;
        video.playbackRate = VIDEO_SPEED;
        var p = video.play();
        if (p && p.catch) p.catch(function () {});   // autoplay refusal is fine
      }
      function reverseStep(ts) {
        vRaf = requestAnimationFrame(reverseStep);
        if (!vLast) vLast = ts;
        var dt = (ts - vLast) / 1000;
        vLast = ts;
        if (dt > 0.25) dt = 0.25;                    // came back from a stall
        var t = video.currentTime - dt * VIDEO_SPEED;
        if (t <= 0) { video.currentTime = 0; reverseStop(); forward(); return; }
        video.currentTime = t;
      }
      function reverseStart() {
        if (vRaf) return;
        dir = -1; vLast = 0;
        video.pause();
        vRaf = requestAnimationFrame(reverseStep);
      }
      function reverseStop() {
        if (vRaf) { cancelAnimationFrame(vRaf); vRaf = 0; }
      }
      if (video) {
        // end of the forward leg — turn around rather than stop
        video.addEventListener('ended', function () {
          if (vOn) reverseStart();
        });
      }
      /* halt() stops the picture without forgetting that the pointer is still
         over the stage; videoStop() is the real exit. Keeping those separate
         matters for the tab-switch case below: pausing on hide and clearing
         vOn at the same time left the clip dead on return, because nothing
         restarts it until the pointer moves again — and a pointer already
         parked on the hero never fires another move. */
      function halt() {
        if (!video) return;
        reverseStop();
        video.pause();
      }
      function resume() {
        if (!video) return;
        if (dir === 1) forward(); else reverseStart();
      }
      function videoStart() {
        if (!video || vOn) return;
        vOn = true;
        resume();
      }
      function videoStop() {
        if (!video) return;
        vOn = false;
        halt();
      }

      function loop() {
        smooth.x += (raw.x - smooth.x) * 0.16;
        smooth.y += (raw.y - smooth.y) * 0.16;
        stage.style.setProperty('--mx', smooth.x.toFixed(1) + 'px');
        stage.style.setProperty('--my', smooth.y.toFixed(1) + 'px');
        if (Math.abs(raw.x - smooth.x) > 0.4 || Math.abs(raw.y - smooth.y) > 0.4) {
          requestAnimationFrame(loop);
        } else {
          running = false;
        }
      }
      function kick() {
        if (!running) { running = true; requestAnimationFrame(loop); }
      }

      stage.addEventListener('pointerenter', videoStart);
      stage.addEventListener('pointermove', function (e) {
        var r = stage.getBoundingClientRect();
        raw.x = e.clientX - r.left;
        raw.y = e.clientY - r.top;
        videoStart();          // pointerenter can be missed after a scroll
        kick();
      }, { passive: true });
      stage.addEventListener('pointerleave', function () {
        raw.x = -999; raw.y = -999;
        videoStop();
        kick();
      });
      // Never decode while the tab is hidden, but come back if the pointer
      // is still on the stage when it returns.
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) halt();
        else if (vOn) resume();
      });
    });
  }

  /* ── 2. FLAGSHIP ORDERED REVEAL ────────────────────────────────
     One trigger, then CSS walks the four in order via --i.
     Stagger (620ms) is close to the item duration (720ms) so they
     resolve one at a time rather than blooming together.          */
  function flagshipReveal() {
    var list = document.querySelector('[data-four]');
    if (!list) return;
    if (reduce.matches || !('IntersectionObserver' in window)) {
      list.classList.add('is-in');
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        io.unobserve(e.target);
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -10% 0px' });
    io.observe(list);
  }

  /* ── 4b. SECONDARY-SERVICE BLOOM ────────────────────────────────
     Still motion #4, not a fifth system — the hover lift already there
     (.alsotile:hover in styles.css) gains a second move: a hidden gold-
     spade pattern revealed through a small radial spotlight that trails
     the pointer, lerped in a rAF loop exactly like the hero's cursor-
     tracked bloom in heroSpotlight(), which came first — this is the same
     mechanic at card scale. Skipped entirely
     under (hover:none) or reduced motion — see the matching CSS guard. */
  function alsoTileBloom() {
    if (reduce.matches || !window.matchMedia('(hover: hover)').matches) return;
    var tiles = [].slice.call(document.querySelectorAll('.alsotile'));
    if (!tiles.length) return;

    tiles.forEach(function (tile) {
      var bloom = tile.querySelector('.alsotile__bloom');
      if (!bloom) return;
      var raw = { x: -999, y: -999 };
      var smooth = { x: -999, y: -999 };
      var running = false;

      function loop() {
        smooth.x += (raw.x - smooth.x) * 0.22;
        smooth.y += (raw.y - smooth.y) * 0.22;
        bloom.style.setProperty('--mx', smooth.x.toFixed(1) + 'px');
        bloom.style.setProperty('--my', smooth.y.toFixed(1) + 'px');
        if (Math.abs(raw.x - smooth.x) > 0.4 || Math.abs(raw.y - smooth.y) > 0.4) {
          requestAnimationFrame(loop);
        } else {
          running = false;
        }
      }
      function kick() {
        if (!running) { running = true; requestAnimationFrame(loop); }
      }

      tile.addEventListener('pointermove', function (e) {
        var r = tile.getBoundingClientRect();
        raw.x = e.clientX - r.left;
        raw.y = e.clientY - r.top;
        kick();
      }, { passive: true });
      tile.addEventListener('pointerleave', function () {
        raw.x = -999; raw.y = -999;
        kick();
      });
    });
  }

  /* ── 3. PROOF COUNTERS ─────────────────────────────────────────
     Fires once. Reduced motion gets the number, not the animation. */
  function proofCounters() {
    var strip = document.querySelector('[data-proof]');
    if (!strip) return;
    var nodes = [].slice.call(strip.querySelectorAll('[data-count]'));
    if (!nodes.length) return;

    var settle = function () {
      nodes.forEach(function (n) {
        n.textContent = Number(n.getAttribute('data-count')).toLocaleString();
      });
    };

    if (reduce.matches || !('IntersectionObserver' in window)) { settle(); return; }

    var run = function () {
      var dur = 1600, t0 = null;
      var targets = nodes.map(function (n) { return Number(n.getAttribute('data-count')) || 0; });
      (function step(ts) {
        if (t0 === null) t0 = ts;
        var t = clamp((ts - t0) / dur, 0, 1);
        var e = easeOut(t);
        nodes.forEach(function (n, i) {
          n.textContent = Math.round(targets[i] * e).toLocaleString();
        });
        if (t < 1) requestAnimationFrame(step); else settle();
      })(performance.now());
    };

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.disconnect();
        run();
      });
    }, { threshold: 0.4 });
    io.observe(strip);
  }

  /* ── HEADER: solid once you leave the hero ─────────────────── */
  function header() {
    var head = document.querySelector('[data-head]');
    if (!head) return;
    var ticking = false;
    function check() {
      ticking = false;
      head.classList.toggle('is-stuck', window.scrollY > 24);
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(check); }
    }, { passive: true });
    check();
  }

  /* ── NAV: mark the section you're reading ──────────────────── */
  function navState() {
    var links = [].slice.call(document.querySelectorAll('[data-nav] a'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    var sections = links.map(function (a) {
      var el = document.querySelector(a.getAttribute('href'));
      if (el) map[el.id] = a;
      return el;
    }).filter(Boolean);

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        var a = map[e.target.id];
        if (!a) return;
        if (e.isIntersecting) {
          links.forEach(function (l) { l.classList.remove('is-current'); });
          a.classList.add('is-current');
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    sections.forEach(function (s) { io.observe(s); });
  }

  /* ── MOBILE MENU ───────────────────────────────────────────── */
  function mobileMenu() {
    var btn = document.querySelector('[data-burger]');
    var panel = document.querySelector('[data-mnav]');
    if (!btn || !panel) return;

    function open(state) {
      btn.setAttribute('aria-expanded', String(state));
      panel.hidden = !state;
      document.body.style.overflow = state ? 'hidden' : '';
      btn.querySelector('.sr-only').textContent = state ? 'Close menu' : 'Open menu';
      if (state) { var f = panel.querySelector('a'); if (f) f.focus(); }
    }

    /* The groups inside the panel. Tapping a label opens its list rather
       than navigating — the parent page has its own row inside instead.
       Only one open at a time: the panel is a single scroll of large
       display type, and two expanded groups push the rest off-screen. */
    var toggles = [].slice.call(panel.querySelectorAll('[data-mtoggle]'));
    function openGroup(t, state) {
      t.setAttribute('aria-expanded', String(state));
      var sub = document.getElementById(t.getAttribute('aria-controls'));
      if (sub) sub.hidden = !state;
    }
    toggles.forEach(function (t) {
      t.addEventListener('click', function () {
        var next = t.getAttribute('aria-expanded') !== 'true';
        toggles.forEach(function (o) { openGroup(o, o === t && next); });
      });
    });
    function collapseGroups() {
      toggles.forEach(function (t) { openGroup(t, false); });
    }

    btn.addEventListener('click', function () {
      /* Reset on every open so the panel always starts from the same
         state rather than however it was left last time. */
      collapseGroups();
      open(btn.getAttribute('aria-expanded') !== 'true');
    });
    panel.addEventListener('click', function (e) {
      if (e.target.closest('a')) { open(false); btn.focus(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !panel.hidden) { open(false); btn.focus(); }
    });
    window.matchMedia('(min-width: 901px)').addEventListener('change', function (m) {
      if (m.matches && !panel.hidden) open(false);
    });
  }

  /* ── APPLICATION FORM ──────────────────────────────────────────
     Validates in place, then composes a pre-filled email so the form
     works with no backend. To post to a real endpoint instead, set
     the <form action> and delete the mailto branch below.          */
  function applicationForm() {
    var form = document.querySelector('[data-form]');
    if (!form) return;
    var status = form.querySelector('[data-status]');
    var TO = 'info@acespaders.com';   // matches the address shown on the page

    function fieldOf(input) { return input.closest('.field'); }
    function errOf(input) {
      var f = fieldOf(input);
      return f && f.querySelector('[data-err]');
    }
    function setError(input, msg) {
      var f = fieldOf(input), e = errOf(input);
      if (f) f.classList.toggle('is-bad', !!msg);
      if (e) e.textContent = msg || '';
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
    }
    function validate(input) {
      var v = (input.value || '').trim();
      var label = (fieldOf(input).querySelector('label').textContent || 'This field').trim();
      if (input.required && !v) {
        setError(input, input.getAttribute('data-msg') || label + ' is required.');
        return false;
      }
      if (input.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        setError(input, 'Use a full email address, like name@company.com.');
        return false;
      }
      setError(input, '');
      return true;
    }

    /* "Regarding" is a checkbox group: valid when at least one box is ticked.
       No individual input can express that, and validate() above would mark
       every unticked box as a failed required field, so the group is checked
       as a unit and its inputs are skipped by the per-field wiring. */
    var group = form.querySelector('[data-checkgroup]');
    var boxes = group ? [].slice.call(group.querySelectorAll('input[type="checkbox"]')) : [];

    function validateGroup() {
      if (!group) return true;
      var any = boxes.some(function (b) { return b.checked; });
      var e = group.querySelector('[data-err]');
      group.classList.toggle('is-bad', !any);
      if (e) e.textContent = any ? '' : (group.getAttribute('data-msg') || 'Pick at least one.');
      boxes.forEach(function (b) { b.setAttribute('aria-invalid', any ? 'false' : 'true'); });
      return any;
    }

    var fields = [].slice.call(form.querySelectorAll('input, select, textarea'));
    fields.forEach(function (f) {
      if (f.type === 'checkbox') {
        // only ever clears an error already showing — never scolds mid-choice
        f.addEventListener('change', function () {
          if (group && group.classList.contains('is-bad')) validateGroup();
        });
        return;
      }
      f.addEventListener('blur', function () { validate(f); });
      f.addEventListener('input', function () {
        if (fieldOf(f).classList.contains('is-bad')) validate(f);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true, first = null, groupChecked = false;
      // walked in DOM order, so focus lands on the first problem down the page
      fields.forEach(function (f) {
        var good;
        if (f.type === 'checkbox') {
          if (groupChecked) return;              // the whole group counts once
          groupChecked = true;
          good = validateGroup();
        } else {
          good = validate(f);
        }
        if (!good) { ok = false; if (!first) first = f; }
      });
      if (!ok) {
        status.textContent = 'Fix the highlighted fields and send again.';
        if (first) first.focus();
        return;
      }

      var d = new FormData(form);
      // getAll, not get — "door" is now multi-valued, and a single-value read
      // would silently drop every selection after the first.
      var doors = d.getAll('door').join(', ');
      var subject = 'Application — ' + (doors || 'Ace Spaders');
      var body = [
        'Name: ' + d.get('name'),
        'Email: ' + d.get('email'),
        'Organization: ' + (d.get('org') || '—'),
        'Door: ' + doors,
        'Timeline: ' + d.get('when'),
        '',
        "What's stuck:",
        d.get('what')
      ].join('\n');

      /* Offer the compose window rather than firing mailto: blind. A bare
         mailto only works for whoever has a desktop client registered — for
         a webmail user it opens nothing at all, or an app they never use,
         and the application is silently lost. These are real links the
         visitor clicks, which also keeps them clear of popup blocking:
         window.open() from inside a submit handler is frequently refused,
         a user-initiated click on an anchor is not. */
      var su = encodeURIComponent(subject), bd = encodeURIComponent(body);
      var targets = [
        { name: 'Gmail',   url: 'https://mail.google.com/mail/?view=cm&fs=1&to=' + TO + '&su=' + su + '&body=' + bd },
        { name: 'Outlook', url: 'https://outlook.live.com/mail/0/deeplink/compose?to=' + TO + '&subject=' + su + '&body=' + bd },
        { name: 'Yahoo',   url: 'https://compose.mail.yahoo.com/?to=' + TO + '&subject=' + su + '&body=' + bd },
        { name: 'Email app', url: 'mailto:' + TO + '?subject=' + su + '&body=' + bd }
      ];

      var old = form.querySelector('[data-mailpick]');
      if (old) old.remove();

      var pick = document.createElement('div');
      pick.className = 'mailpick';
      pick.setAttribute('data-mailpick', '');
      var lead = document.createElement('p');
      lead.className = 'mailpick__lead';
      lead.textContent = 'Open it in';
      pick.appendChild(lead);

      var row = document.createElement('div');
      row.className = 'mailpick__row';
      targets.forEach(function (t) {
        var a = document.createElement('a');
        a.className = 'btn btn--outline btn--sm';
        a.href = t.url;
        a.textContent = t.name;
        if (t.url.indexOf('mailto:') !== 0) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        }
        row.appendChild(a);
      });
      pick.appendChild(row);

      var note = document.createElement('p');
      note.className = 'mailpick__note';
      note.textContent = 'Nothing sends until you press send in your mail. '
        + 'If none of these open, email ' + TO + ' directly.';
      pick.appendChild(note);

      form.querySelector('.form__foot').appendChild(pick);
      status.textContent = 'Your application is ready.';
      // move focus so a keyboard or screen-reader user lands on the choices
      row.firstChild.focus();
    });
  }

  /* ── PAGE SPADE REVEAL ──────────────────────────────────────────
     The hero's spotlight, taken page-wide. One fixed layer of gold is
     appended to the body (rather than authored into each page's markup,
     so all five stay in step), and the spade-shaped mask tracks the
     cursor across the whole document.

     Same guards as the hero: no pointer to follow on touch, and reduced
     motion drops it entirely, so the layer is never even created. */
  function pageSpade() {
    if (reduce.matches || !window.matchMedia('(hover: hover)').matches) return;

    var layer = document.createElement('div');
    layer.className = 'aop';
    layer.setAttribute('aria-hidden', 'true');
    document.body.appendChild(layer);

    var raw = { x: -999, y: -999 };
    var smooth = { x: -999, y: -999 };
    var running = false, on = false;

    function frame() {
      smooth.x += (raw.x - smooth.x) * 0.18;
      smooth.y += (raw.y - smooth.y) * 0.18;
      layer.style.setProperty('--gx', smooth.x.toFixed(1) + 'px');
      layer.style.setProperty('--gy', smooth.y.toFixed(1) + 'px');
      if (Math.abs(raw.x - smooth.x) < 0.5 && Math.abs(raw.y - smooth.y) < 0.5) {
        running = false;
        return;
      }
      requestAnimationFrame(frame);
    }

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      raw.x = e.clientX;
      raw.y = e.clientY;
      /* Snap on the first move. Lerping from the off-canvas rest position
         would fly the spade in across the whole viewport. */
      if (!on) {
        on = true;
        smooth.x = raw.x;
        smooth.y = raw.y;
        layer.classList.add('is-on');
      }
      if (!running) { running = true; requestAnimationFrame(frame); }
    }, { passive: true });

    // fade out when the cursor leaves the window entirely
    document.addEventListener('mouseleave', function () {
      on = false;
      layer.classList.remove('is-on');
    });
  }

  /* ── COPY TO CLIPBOARD ─────────────────────────────────────────
     The direct address in the appointment tray. A button rather than
     a mailto: the point is to put the address on the clipboard, which
     handing off to a mail client does not do. The footer's mailto is
     still there on every page for people who want that instead.

     Bound off [data-copy] rather than a class so the address lives in
     the markup on both pages and this stays generic.                */
  function copyEmail() {
    var buttons = [].slice.call(document.querySelectorAll('[data-copy]'));
    if (!buttons.length) return;

    var toast = document.createElement('div');
    toast.className = 'toast';
    /* status/polite, not alert/assertive: this confirms something the
       reader just did on purpose, so it should wait its turn rather
       than interrupt whatever a screen reader is mid-sentence on. */
    toast.setAttribute('role', 'status');
    toast.setAttribute('aria-live', 'polite');
    document.body.appendChild(toast);

    var timer = 0;
    function say(msg, ok) {
      toast.textContent = msg;
      toast.classList.toggle('is-bad', !ok);
      toast.classList.add('is-on');
      clearTimeout(timer);
      timer = setTimeout(function () { toast.classList.remove('is-on'); }, 2000);
    }

    /* writeText() needs a secure context, which rules it out on file://
       and plain http — and the README tells people to open the folder
       both ways for local work. This is the pre-Clipboard-API path. */
    function legacyCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      /* Parked off-screen, not hidden: display:none and visibility:hidden
         are both unselectable, so the copy would quietly do nothing. */
      ta.style.cssText = 'position:fixed;top:0;left:-9999px';
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
      document.body.removeChild(ta);
      return ok;
    }

    function fallback(text) {
      var ok = legacyCopy(text);
      say(ok ? 'Copied' : 'Copy failed', ok);
    }

    buttons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var text = btn.getAttribute('data-copy');
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(
            function () { say('Copied', true); },
            /* Permission can still be refused on a secure origin, so the
               rejection path retries the old way before giving up. */
            function () { fallback(text); }
          );
        } else {
          fallback(text);
        }
      });
    });
  }

  /* ── CYBERTRUCK REEL (premium-pickup-transport.html only) ─────────
     Still at rest, on the clip's first frame. Plays at full speed only
     while the cursor is actually over it, and stops the instant it
     leaves — the reel is something the reader triggers, not ambient
     background motion running whether they're looking or not. */
  function cyberReel() {
    var el = document.querySelector('[data-cyberreel]');
    if (!el) return;
    var video = el.querySelector('video');
    if (!video) return;

    video.addEventListener('loadeddata', function () {
      video.classList.add('is-ready');
    }, { once: true });

    el.addEventListener('pointerenter', function () {
      var p = video.play();
      if (p && p.catch) p.catch(function () {});
    });
    el.addEventListener('pointerleave', function () {
      video.pause();
      video.currentTime = 0;   // rests on the same first frame every time, not wherever it happened to stop
    });
  }

  /* ── STAGE 3D VIEWER (public-speaking.html only) ──────────────────
     A small stage — riser, podium, backdrop, one spotlight — viewed
     from the audience side only. No auto-rotate: unlike the Cybertruck
     reel this isn't meant to showcase itself while idle, it's meant to
     sit still until the reader leans in. */
  function stage3D() {
    var el = document.querySelector('[data-stage3d]');
    if (!el) return;
    var hint = el.querySelector('[data-stage3d-hint]');

    import('https://unpkg.com/three@0.160.0/build/three.module.js').then(function (THREE) {
      var GOLD = 0xD9A441;

      /* Canvas-drawn materials rather than photo textures — no image file
         to source, license, or vet, and at this size and poly count a
         painted surface reads as intentional where a stretched photo
         would just look low-res. */
      function tex(w, h, draw) {
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        draw(c.getContext('2d'), w, h);
        var t = new THREE.CanvasTexture(c);
        t.colorSpace = THREE.SRGBColorSpace;
        return t;
      }

      var woodTex = tex(256, 256, function (ctx, w, h) {
        ctx.fillStyle = '#20160e'; ctx.fillRect(0, 0, w, h);
        for (var i = 0; i < 14; i++) {
          var y = (i / 14) * h;
          ctx.fillStyle = 'rgba(0,0,0,' + (0.08 + Math.random() * 0.1) + ')';
          ctx.fillRect(0, y, w, h / 14);
          ctx.strokeStyle = 'rgba(200,150,90,.05)';
          ctx.beginPath();
          for (var x = 0; x < w; x += 6) ctx.lineTo(x, y + Math.random() * 3);
          ctx.stroke();
        }
      });
      woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping;
      woodTex.repeat.set(3, 2);

      var fabricTex = tex(128, 128, function (ctx, w, h) {
        ctx.fillStyle = '#120e0a'; ctx.fillRect(0, 0, w, h);
        for (var x = 0; x < w; x += 5) {
          var shade = 0.03 + Math.random() * 0.05;
          ctx.fillStyle = 'rgba(255,255,255,' + shade + ')';
          ctx.fillRect(x, 0, 2, h);
        }
      });
      fabricTex.wrapS = fabricTex.wrapT = THREE.RepeatWrapping;
      fabricTex.repeat.set(10, 4);

      var floorTex = tex(256, 256, function (ctx, w, h) {
        /* Lighter than it was — the riser lost its edge trace (see
           below), so with the lights already dimmed for brightness it
           needs to read as a floor on its own rather than blend into
           the dark behind it. */
        ctx.fillStyle = '#2c261e'; ctx.fillRect(0, 0, w, h);
        var cell = 32;
        for (var y = 0; y < h; y += cell) {
          for (var x = 0; x < w; x += cell) {
            ctx.fillStyle = 'rgba(255,255,255,' + (Math.random() * 0.05) + ')';
            ctx.fillRect(x, y, cell - 1, cell - 1);
          }
        }
      });
      floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
      floorTex.repeat.set(8, 5);

      /* The sign board's face — the one place text and the brand mark
         actually belong in this scene, rather than painted flat onto
         every surface. Font draws once immediately (fine on the
         fallback face) and again once the real webfont is confirmed
         loaded, so it doesn't stay stuck on the fallback if that lands
         after this first paint. */
      function drawBoard(ctx, w, h) {
        ctx.fillStyle = '#EFE6D6'; ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#D9A441'; ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, w - 14, h - 14);
        ctx.fillStyle = '#D9A441';
        ctx.save();
        ctx.translate(w / 2, h * 0.4);
        ctx.beginPath();
        ctx.moveTo(0, -60);
        ctx.bezierCurveTo(-70, 40, -110, 90, -60, 130);
        ctx.bezierCurveTo(-30, 150, -10, 120, 0, 90);
        ctx.bezierCurveTo(10, 120, 30, 150, 60, 130);
        ctx.bezierCurveTo(110, 90, 70, 40, 0, -60);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = '#221b12';
        ctx.textAlign = 'center';
        ctx.font = '700 46px "Archivo Black", sans-serif';
        ctx.fillText('ACE SPADERS', w / 2, h * 0.72);
        ctx.font = '600 24px "Instrument Sans", sans-serif';
        ctx.fillStyle = '#6b5f4c';
        ctx.fillText('PUBLIC SPEAKING', w / 2, h * 0.8);
      }
      var boardCanvas = document.createElement('canvas');
      boardCanvas.width = 512; boardCanvas.height = 640;
      drawBoard(boardCanvas.getContext('2d'), 512, 640);
      var boardTex = new THREE.CanvasTexture(boardCanvas);
      boardTex.colorSpace = THREE.SRGBColorSpace;
      if (document.fonts && document.fonts.ready) {
        document.fonts.ready.then(function () {
          drawBoard(boardCanvas.getContext('2d'), 512, 640);
          boardTex.needsUpdate = true;
        });
      }

      var renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      el.appendChild(renderer.domElement);

      var scene = new THREE.Scene();
      var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 50);

      /* Dim ambient with everything else riding on one gold spot — a
         stage before the show starts, not a fully lit room. */
      scene.add(new THREE.HemisphereLight(0x554530, 0x0a0806, 0.4));

      /* Ground, wider than the riser so the stage doesn't sit in a void
         once the camera pulls back on zoom-out. */
      var ground = new THREE.Mesh(
        new THREE.PlaneGeometry(14, 10),
        new THREE.MeshStandardMaterial({ color: 0x080705, metalness: 0, roughness: 1 })
      );
      ground.rotation.x = -Math.PI / 2;
      ground.position.y = -0.251;
      scene.add(ground);

      /* Riser. */
      var riser = new THREE.Mesh(
        new THREE.BoxGeometry(5, 0.25, 3),
        new THREE.MeshStandardMaterial({ map: floorTex, color: 0xffffff, metalness: 0.1, roughness: 0.75, flatShading: true })
      );
      riser.position.y = -0.125;
      scene.add(riser);
      /* No edge trace here — at 5×3 units it's the biggest outline in the
         scene, and LineBasicMaterial ignores scene lighting entirely.
         Once the lights came down for brightness, the riser itself went
         dark enough to disappear while this stayed lit, and a glowing
         rectangle with no visible box under it read as a bug, not trim. */

      /* Backdrop panel, standing behind the podium. */
      var backdrop = new THREE.Mesh(
        new THREE.BoxGeometry(5.4, 2.6, 0.08),
        new THREE.MeshStandardMaterial({ map: fabricTex, color: 0xffffff, metalness: 0.05, roughness: 0.85, flatShading: true })
      );
      backdrop.position.set(0, 1.3, -1.34);
      scene.add(backdrop);
      scene.add(new THREE.LineSegments(
        new THREE.EdgesGeometry(backdrop.geometry),
        new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.12 })
      ));

      /* Podium: one extruded profile (height × depth), extruded along X
         for width — same technique as the Cybertruck body, a slanted
         front reading face rather than a plain box read as a lectern
         immediately at this scale. */
      var profile = new THREE.Shape();
      profile.moveTo(0, 0);
      profile.lineTo(0.15, 1.05);
      profile.lineTo(0.35, 1.15);
      profile.lineTo(0.35, 0);
      profile.closePath();
      var podiumGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.9, bevelEnabled: false, curveSegments: 1 });
      /* rotateY(90°) maps local x→z and z→-x, so the un-rotated profile's
         depth (x: 0…0.35) lands on z: -0.35…0, and the extrude's own
         width (z: 0…0.9) lands on x: 0…0.9 — neither centred, both
         still sitting off from the origin they were built against.
         Re-centre width on x and pull the front face out to a sensible
         distance from the backdrop on z, in one pass. */
      podiumGeo.rotateY(Math.PI / 2);
      podiumGeo.translate(-0.45, 0, 0.3);
      var podium = new THREE.Mesh(podiumGeo, new THREE.MeshStandardMaterial({
        map: woodTex, color: 0x8a6a4a, metalness: 0.15, roughness: 0.55, flatShading: true,
      }));

      /* Mic, angled up off the reading surface. */
      var mic = new THREE.Group();
      var micMat = new THREE.MeshStandardMaterial({ color: 0x0d0d0d, metalness: 0.5, roughness: 0.4 });
      var micStem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.42, 10), micMat);
      mic.add(micStem);
      var micHead = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), micMat);
      micHead.position.y = 0.23;
      mic.add(micHead);
      mic.rotation.z = -0.35;
      mic.position.set(0, 1.28, 0.12);   // just behind the reading surface's front edge (local z ≈0.15)

      /* Off-centre and turned in toward the audience, rather than square
         to the backdrop — one group so the podium, its mic, and its
         edge trace all move and turn together instead of needing their
         positions recomputed by hand for the new spot. */
      var podiumGroup = new THREE.Group();
      podiumGroup.add(podium, mic, new THREE.LineSegments(
        new THREE.EdgesGeometry(podiumGeo, 20),
        new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.2 })
      ));
      podiumGroup.position.set(1.3, 0, 0);
      podiumGroup.rotation.y = -0.4;
      scene.add(podiumGroup);

      /* Sign board on a stand, dead centre — the frame gets the same
         wood-ish colour as the podium, but the front face is a distinct
         material so the branded texture only has to cover that one
         BoxGeometry face rather than fight the extrude's UVs the way it
         would have on the podium. */
      var BOARD_Z = -0.5;
      var plainMat = new THREE.MeshStandardMaterial({ color: 0x1a140d, metalness: 0.1, roughness: 0.7, flatShading: true });
      var boardMat = new THREE.MeshStandardMaterial({ map: boardTex, roughness: 0.5, metalness: 0 });
      var board = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 1.2, 0.035),
        [plainMat, plainMat, plainMat, plainMat, boardMat, plainMat]   // box face order: +x -x +y -y +z -z
      );
      board.position.set(0, 1.35, BOARD_Z);
      scene.add(board);
      scene.add(new THREE.LineSegments(
        new THREE.EdgesGeometry(board.geometry),
        new THREE.LineBasicMaterial({ color: GOLD, transparent: true, opacity: 0.18 })
      ));

      var poleMat = new THREE.MeshStandardMaterial({ color: 0x18140f, metalness: 0.5, roughness: 0.45 });
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.75, 10), poleMat);
      pole.position.set(0, 0.375, BOARD_Z);
      scene.add(pole);
      var base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.04, 16), poleMat);
      base.position.set(0, 0.02, BOARD_Z);
      scene.add(base);

      /* Three soft top lights — left, centre, right — rather than one
         saturated key. Kept far enough apart (targets at the same x as
         their own fixture, not pulled in toward centre) and the cone
         narrow enough that each stays a distinct soft pool instead of
         all three overlapping into one indistinguishable wash — the
         earlier pass spread them too little and too wide to read as
         three of anything. No visible cone geometry: real soft wash
         light isn't a visible shaft to begin with, only its falloff on
         what it's hitting. */
      var TOP_LIGHT = 0xFFF6EA;
      [-1.6, 0, 1.6].forEach(function (x) {
        var spotPos = new THREE.Vector3(x, 3.0, BOARD_Z + 2.2);
        var litPos = new THREE.Vector3(x, 0.85, BOARD_Z - 0.05);
        var soft = new THREE.SpotLight(TOP_LIGHT, 42, 9, 0.4, 0.8, 1.3);
        soft.position.copy(spotPos);
        soft.target.position.copy(litPos);
        scene.add(soft, soft.target);
      });

      /* Contact shadows — same soft radial-gradient disc as the
         Cybertruck reel, for the same reason: a real shadow map costs
         far more than this scene needs for the effect. One under the
         lit board-and-stand, a fainter one under the podium so it
         doesn't read as floating just because it's outside the spot. */
      function shadowDisc(radius, opacity, x, z) {
        var c = document.createElement('canvas');
        c.width = c.height = 128;
        var sctx = c.getContext('2d');
        var grad = sctx.createRadialGradient(64, 64, 0, 64, 64, 64);
        grad.addColorStop(0, 'rgba(0,0,0,' + opacity + ')');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        sctx.fillStyle = grad;
        sctx.fillRect(0, 0, 128, 128);
        var disc = new THREE.Mesh(
          new THREE.CircleGeometry(radius, 32),
          new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })
        );
        disc.rotation.x = -Math.PI / 2;
        disc.position.set(x, 0.002, z);
        scene.add(disc);
      }
      shadowDisc(0.85, 0.6, 0, BOARD_Z);
      shadowDisc(0.95, 0.4, 1.3, 0);

      /* Orbit, constrained to the audience side only — there is nothing
         behind the backdrop worth seeing, so theta never gets far
         enough round to find it. Zoom is a separate radius lerp driven
         by wheel or pinch, eased the same way the reel's speed was. */
      var target = new THREE.Vector3(0.5, 1.05, -0.15);   // between the centre board and the podium off to its right
      var spherical = new THREE.Spherical(5.2, 1.3, 0);
      var MIN_PHI = 1.05, MAX_PHI = 1.48, MIN_THETA = -0.6, MAX_THETA = 0.6;
      var MIN_R = 1.9, MAX_R = 7;
      var zoomTarget = spherical.radius;
      var dragging = false, lastX = 0, lastY = 0;
      var pinchDist = 0;

      function apply() {
        spherical.phi = Math.max(MIN_PHI, Math.min(MAX_PHI, spherical.phi));
        spherical.theta = Math.max(MIN_THETA, Math.min(MAX_THETA, spherical.theta));
        spherical.radius += (zoomTarget - spherical.radius) * 0.12;
        camera.position.setFromSpherical(spherical).add(target);
        camera.lookAt(target);
      }
      apply();

      var dom = renderer.domElement;
      function pointerDist(a, b) {
        return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      }
      var active = [];
      dom.addEventListener('pointerdown', function (e) {
        active.push(e);
        dom.setPointerCapture(e.pointerId);
        el.classList.add('is-interacted');
        if (active.length === 1) { dragging = true; lastX = e.clientX; lastY = e.clientY; }
        else if (active.length === 2) { dragging = false; pinchDist = pointerDist(active[0], active[1]); }
      });
      dom.addEventListener('pointermove', function (e) {
        var i = active.findIndex(function (p) { return p.pointerId === e.pointerId; });
        if (i === -1) return;
        active[i] = e;
        if (active.length === 2) {
          var d = pointerDist(active[0], active[1]);
          zoomTarget = Math.max(MIN_R, Math.min(MAX_R, zoomTarget - (d - pinchDist) * 0.015));
          pinchDist = d;
          return;
        }
        if (!dragging) return;
        spherical.theta -= (e.clientX - lastX) * 0.006;
        spherical.phi -= (e.clientY - lastY) * 0.006;
        lastX = e.clientX; lastY = e.clientY;
      });
      function release(e) {
        active = active.filter(function (p) { return p.pointerId !== e.pointerId; });
        dragging = active.length === 1;
        if (dragging) { lastX = active[0].clientX; lastY = active[0].clientY; }
      }
      dom.addEventListener('pointerup', release);
      dom.addEventListener('pointercancel', release);
      dom.addEventListener('wheel', function (e) {
        e.preventDefault();
        zoomTarget = Math.max(MIN_R, Math.min(MAX_R, zoomTarget + e.deltaY * 0.006));
      }, { passive: false });

      function size() {
        var w = el.clientWidth, h = el.clientHeight;
        if (!w || !h) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
      size();
      if ('ResizeObserver' in window) new ResizeObserver(size).observe(el);
      else window.addEventListener('resize', size);

      renderer.setAnimationLoop(function () {
        apply();
        renderer.render(scene, camera);
      });

      el.classList.add('is-ready');
      if (hint) hint.textContent = 'Drag · scroll to zoom';
    }).catch(function (err) {
      console.warn('Stage viewer unavailable:', err);
      el.style.display = 'none';
    });
  }

  /* ── boot ──────────────────────────────────────────────────── */
  function init() {
    var y = document.querySelector('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
    heroChoreography();
    heroSpotlight();
    pageSpade();
    flagshipReveal();
    alsoTileBloom();
    proofCounters();
    header();
    navState();
    mobileMenu();
    applicationForm();
    copyEmail();
    cyberReel();
    stage3D();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
