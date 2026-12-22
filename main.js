/* ═══════════════════════════════════════════════════════════════
   ACE SPADERS — behaviour
   Three motion systems, then chrome. Nothing decorative.
     1. heroChoreography()  pinned, scroll-position-driven hero
        heroSpotlight()     the hero's cursor-trailing light, part of the same idea
     2. flagshipReveal()    ordered stagger on the core four
     3. (CSS) hover lift on secondary services
   ═══════════════════════════════════════════════════════════════ */
(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var seg = function (p, a, b) { return clamp((p - a) / (b - a), 0, 1); };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };

  /* ── FLASHLIGHT SWITCH ─────────────────────────────────────────
     Turns the page-wide spade light (pageSpade() below) off and on. Only
     that: the hero's Cybertruck spotlight has its own logic and is not
     touched. The flashlight buttons live in companion.js (beside the Ask
     Little Ace button, and in the chat's footer) and drive this. The choice
     is remembered between visits. Where there is no cursor light to switch
     (touch, reduced motion) `available` is false and no button is made. */
  var flash = (function () {
    var off = false, subs = [];
    try { off = localStorage.getItem('ace-flashlight') === 'off'; } catch (e) {}
    var api = {
      available: !reduce.matches && window.matchMedia('(hover: hover)').matches,
      isOn: function () { return !off; },
      toggle: function () {
        off = !off;
        try { localStorage.setItem('ace-flashlight', off ? 'off' : 'on'); } catch (e) {}
        subs.forEach(function (f) { f(!off); });
      },
      subscribe: function (f) { subs.push(f); f(!off); }
    };
    window.AceFlashlight = api;
    return api;
  })();

  /* ── 1. HERO CHOREOGRAPHY ──────────────────────────────────────
     Not input hijacking — the page scrolls normally. The stage pins
     and the panels are driven off scroll position, so the reader
     keeps full control of pace and direction.                     */
  var HERO_DROP = 0;        // the block rests at the foot of the screen; no extra offset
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

      // The headline, subtitle and buttons used to be composed here, one
      // scroll beat at a time. heroIntro() now builds the whole frame on load,
      // so scroll only carries the block up and deepens the scrim.

      // the block rides low while it is still half-empty, then rises
      // 265, not 320: the eyebrow and lede added to the landing frame pushed
      // the gold half of the headline past the fold before any scrolling.
      // Both headline lines have to be readable on arrival.
      s.setProperty('--cy', ((1 - easeOut(seg(p, 0.05, 0.66))) * HERO_DROP).toFixed(1) + 'px');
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
      ['--scrim', '--cue', '--cy'].forEach(function (k) { stage.style.removeProperty(k); });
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
  var VIDEO_SPEED = 1;      // real time; the clip is a ~12s there-and-back

  /* Small screens: no cursor, so the hero clip simply plays (muted, inline),
     looping, and only while it is on screen and the tab is visible. The
     matching CSS lives under (max-width:900px) next to .hero__plate. */
  function heroVideoSmall() {
    if (reduce.matches || !window.matchMedia('(max-width: 900px), (min-width: 901px) and (hover: none)').matches) return;   // phones, and tablets held sideways
    var video = document.querySelector('[data-hero-video]');
    if (!video) return;
    video.muted = true; video.loop = true; video.setAttribute('playsinline', '');
    video.preload = 'auto';
    var inView = true;
    function sync() {
      if (inView && !document.hidden) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
      else video.pause();
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; sync(); }, { threshold: 0.1 }).observe(video);
    }
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  /* ── FLOATING LIGHT (touch) ────────────────────────────────────
     Phones and tablets have no cursor to carry the spade light, so it
     drifts on its own: two slow, unrelated sine waves per axis, so the
     path never visibly repeats. The 2027 sticker drifts behind it under
     the same mask and is only seen when the light passes over it; it only
     takes a tap while it is lit. Stops when the hero is off screen or the
     tab is hidden. Reduced motion keeps the still layout (no light, sticker
     shown). */
  function heroFloatLight() {
    if (reduce.matches) return;
    if (!window.matchMedia('(max-width: 900px), (hover: none)').matches) return;
    var stage = document.querySelector('.hero__stage');
    if (!stage) return;
    var layer = stage.querySelector('.ad-light');
    var seal = stage.querySelector('.ad-area .ad-sticker');
    var head = document.querySelector('.site-head');
    var title = stage.querySelector('.hero__h1');
    stage.classList.add('is-float');
    /* The band the light and the sticker keep to: from under the header to
       just above the headline, so neither ever sits on the words. Measured,
       not guessed, and measured again on resize and every couple of seconds
       (fonts and the intro can move the headline after load). */
    var band = { top: 72, h: 300 }, measured = 0;
    function measure() {
      var g = stage.getBoundingClientRect();
      var top = (head ? head.getBoundingClientRect().height : 64) + 8;
      var bottom = title ? title.getBoundingClientRect().top - g.top - 12 : g.height * 0.55;
      band.top = top; band.h = Math.max(160, bottom - top);
      stage.style.setProperty('--band-top', band.top.toFixed(0) + 'px');
      stage.style.setProperty('--band-h', band.h.toFixed(0) + 'px');
    }
    window.addEventListener('resize', measure, { passive: true });
    var t0 = performance.now(), raf = 0, inView = true;
    function frame(now) {
      raf = 0;
      if (now - measured > 2000) { measure(); measured = now; }
      var t = (now - t0) / 1000;
      var w = stage.clientWidth;
      var r = Math.min(220, Math.max(120, w * 0.3));       // the same clamp as --r in styles.css
      /* Keep the whole visible spade in the band, not just its centre, so
         it never slides under the header or over the headline. */
      /* ...but in a short band (phones held sideways) that left the light
         no room to move up and down at all, so there it may spill a
         little past the band and always keeps half the band to roam. */
      var pad = Math.min(r * 0.62, band.h * 0.25), lo = band.top + pad, hi = band.top + band.h - pad;
      if (hi < lo) lo = hi = band.top + band.h / 2;
      var nx = 0.5 + 0.30 * Math.sin(t * 0.23) + 0.12 * Math.sin(t * 0.61 + 1.3);
      var ny = 0.5 + 0.34 * Math.sin(t * 0.31 + 0.7) + 0.12 * Math.sin(t * 0.83 + 2.1);
      var x = nx * w, y = lo + ny * (hi - lo);
      stage.style.setProperty('--mx', x.toFixed(1) + 'px');
      stage.style.setProperty('--my', y.toFixed(1) + 'px');
      if (layer && seal) {
        var s = seal.getBoundingClientRect(), g = stage.getBoundingClientRect();
        var cx = s.left + s.width / 2 - g.left, cy = s.top + s.height / 2 - g.top;
        layer.classList.toggle('is-lit', Math.hypot(cx - x, cy - y) < r * 0.55);
      }
      if (inView && !document.hidden) raf = requestAnimationFrame(frame);
    }
    function go() { if (!raf && inView && !document.hidden) raf = requestAnimationFrame(frame); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) { inView = es[0].isIntersecting; go(); }, { threshold: 0 }).observe(stage);
    }
    document.addEventListener('visibilitychange', go);
    measure();
    go();
  }

  function heroSpotlight() {
    if (reduce.matches || !window.matchMedia('(hover: hover)').matches) return;
    if (window.matchMedia('(max-width: 900px)').matches) return;   // phones: heroVideoSmall() instead
    var stages = [].slice.call(document.querySelectorAll('.hero__stage'));
    if (!stages.length) return;

    stages.forEach(function (stage) {
      var raw = { x: -999, y: -999 };
      var smooth = { x: -999, y: -999 };
      var running = false;

      var video = stage.querySelector('[data-hero-video]');
      var vOn = false;

      /* Native `loop`. timeline-1.mp4 is already a palindrome — it plays
         forward and then back within the file, so its last frame matches its
         first and the wrap is seamless. The old clip needed a scripted reverse
         leg (seeking currentTime every frame); on this one, with a keyframe
         only every ~2s, each backward seek decoded up to two seconds of video
         and the picture stuttered at the turn. */
      if (video) video.loop = true;
      function forward() {
        video.playbackRate = VIDEO_SPEED;
        var p = video.play();
        if (p && p.catch) p.catch(function () {});   // autoplay refusal is fine
      }
      /* halt() stops the picture without forgetting that the pointer is still
         over the stage; videoStop() is the real exit. Keeping those separate
         matters for the tab-switch case below: pausing on hide and clearing
         vOn at the same time left the clip dead on return, because nothing
         restarts it until the pointer moves again — and a pointer already
         parked on the hero never fires another move. */
      function halt() {
        if (!video) return;
        video.pause();
      }
      function resume() {
        if (!video) return;
        forward();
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

  /* ── NAV: mark the section you're reading ──────────────────── */
  function navState() {
    var links = [].slice.call(document.querySelectorAll('[data-nav] a'));
    if (!links.length || !('IntersectionObserver' in window)) return;
    var map = {};
    var sections = links.map(function (a) {
      var href = a.getAttribute('href');
      /* Only same-page section links; "#" alone (Little Ace triggers) isn't a selector. */
      var el = /^#[\w-]+$/.test(href) ? document.querySelector(href) : null;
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
      var sr = btn.querySelector('.sr-only');
      if (sr) sr.textContent = state ? 'Close menu' : 'Open menu';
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
     Validates in place. A form with data-google="key" then posts its
     answers to that Google Form (GOOGLE_FORMS below), so the visitor
     never leaves the page. Without it (or if sending fails) it composes
     a pre-filled email with the mail chooser instead.                 */
  function applicationForm() {
    var form = document.querySelector('[data-form]');
    if (!form) return;
    var status = form.querySelector('[data-status]');
    var TO = 'info@acespaders.com';   // matches the address shown on the page

    /* Where each form's answers go. url is the form's own response address;
       entries maps an input's name to the Google question; options holds the
       exact option text Google expects for the choice questions (a value it
       does not know is rejected silently, so nothing else is ever sent). */
    var GOOGLE_FORMS = {
      "contact": {
        "url": "https://docs.google.com/forms/d/e/1FAIpQLScKb4OcT-icQy5Rmav2xRrlmDDfYHfk6_KmvkzAJAiTr8RuxA/formResponse",
        "email": "email",
        "other": { "door": "Other" },   // Google's own "Other:" choice with a write-in box
        "entries": {
          "name": "entry.1613211296",
          "email": "entry.1983546655",
          "org": "entry.1566203370",
          "door": "entry.102142914",
          "what": "entry.1464915581",
          "when": "entry.260596087"
        },
        "options": {
          "door": [
            "Ongoing Private Advisory",
            "2027 Exclusive Opportunity",
            "Professional Representation",
            "The invested Aces Mastermind",
            "Premium Pickup & Transport",
            "Private Working Session",
            "On-Site Assignments",
            "Public Speaking",
            "Clawed Club"
          ],
          "when": [
            "I needed to start yesterday",
            "At Ace's earliest convenience",
            "I'm not too worried about it",
            "As soon as possible",
            "This week",
            "This Month",
            "This Quarter",
            "Next Quarter"
          ]
        }
      },
      "mastermind": {
        "url": "https://docs.google.com/forms/d/e/1FAIpQLSdHO41R5l7VvBnRCOKe0URgxDB19LQ34Y6dgW72kfAe6YP_JQ/formResponse",
        "email": "Email",
        "entries": {
          "Full name": "entry.429463266",
          "Email": "entry.373343280",
          "Phone": "entry.1906244267",
          "City / Area": "entry.689467368",
          "Which membership tier are you applying for?": "entry.1682897317",
          "How did you find this?": "entry.1733584582",
          "What are you currently building, running, or working on?": "entry.1397657718",
          "What barriers are you facing, if any?": "entry.1636393798",
          "How strong are your roots?": "entry.1076883960",
          "(Optional) What kind of person are you in a room of capable people?": "entry.315020466",
          "(Optional) Anything Ace should know before the meeting?": "entry.852441220"
        },
        "options": {
          "Which membership tier are you applying for?": [
            "$1,000 / month",
            "$2,000 / month",
            "$4,000 / month",
            "Not sure yet, I want to meet first."
          ]
        }
      },
      "speaking": {
        "url": "https://docs.google.com/forms/d/e/1FAIpQLScU2eIH_enE8eBXn0y8qedO4BI_teo_jLhlFdUb4uJOdcbpGA/formResponse",
        "email": "Email",
        "entries": {
          "Full name": "entry.1747198883",
          "Email": "entry.1672742046",
          "Phone": "entry.1862153372",
          "(Optional) Company/ Organization": "entry.1985303359",
          "What date(s) would you need Ace?": "entry.218649573",
          "What topic do you want Ace to cover?": "entry.33808164",
          "Where is the event, and what is the occasion?": "entry.688440035",
          "Talk or full-day workshop, and roughly how long?": "entry.793284959",
          "What do you want people to leave with?": "entry.2121528045",
          "Who will be in the room?": "entry.2124838469",
          "Number of attendees?": "entry.1194658324"
        },
        "options": {
          "Number of attendees?": [
            "5-20",
            "20-50",
            "50-200",
            "200-500",
            "500-2000",
            "2000+"
          ]
        }
      },
      "bid": {
        "url": "https://docs.google.com/forms/d/e/1FAIpQLSfOzgw5jpVRaITQkL4hKfgaAKVIr0-sX-izUQ2VYhKXPs_fWg/formResponse",
        "email": "Email",
        "entries": {
          "Company name": "entry.1931910184",
          "Primary contact name and title": "entry.592962101",
          "Email": "entry.465926384",
          "Phone": "entry.989059608",
          "Monthly bid amount ($ + tax)": "entry.1448960129",
          "Optional note (fit, priorities, or questions)": "entry.1008240032",
          "Wrap cost acknowledgment 1 of 3": "entry.186531094",
          "Wrap cost acknowledgment 2 of 3": "entry.1484379814",
          "Wrap cost acknowledgment 3 of 3": "entry.633917820",
          "Acknowledgment 1 of 7": "entry.2071411650",
          "Acknowledgment 2 of 7": "entry.1179147977",
          "Acknowledgment 3 of 7": "entry.2088752456",
          "Acknowledgment 4 of 7": "entry.1623473205",
          "Acknowledgment 5 of 7": "entry.621913073",
          "Acknowledgment 6 of 7": "entry.746889389",
          "Acknowledgment 7 of 7": "entry.1042772282",
          "Submitted by (name)": "entry.110387671"
        },
        "options": {
          "Wrap cost acknowledgment 1 of 3": [
            "Confirmed"
          ],
          "Wrap cost acknowledgment 2 of 3": [
            "Confirmed"
          ],
          "Wrap cost acknowledgment 3 of 3": [
            "Confirmed"
          ],
          "Acknowledgment 1 of 7": [
            "Confirmed"
          ],
          "Acknowledgment 2 of 7": [
            "Confirmed"
          ],
          "Acknowledgment 3 of 7": [
            "Confirmed"
          ],
          "Acknowledgment 4 of 7": [
            "Confirmed"
          ],
          "Acknowledgment 5 of 7": [
            "Confirmed"
          ],
          "Acknowledgment 6 of 7": [
            "Confirmed"
          ],
          "Acknowledgment 7 of 7": [
            "Confirmed"
          ]
        }
      }
    };
    var sending = false;

    /* Quiet bot checks, nothing a person ever sees. A spam bot that fills in
       the page fills every box it finds, including this one, which is
       off-screen and skipped by the keyboard and screen readers; and it sends
       within a second or two of the page loading, which no real person does.
       Either way the form looks sent, but nothing goes to Google. */
    var openedAt = Date.now();
    var trap = document.createElement('div');
    trap.setAttribute('aria-hidden', 'true');
    trap.style.cssText = 'position:absolute;left:-10000px;top:auto;width:1px;height:1px;overflow:hidden';
    trap.innerHTML = '<label>Website <input type="text" name="website_url" tabindex="-1" autocomplete="off"></label>';
    form.appendChild(trap);
    var trapInput = trap.querySelector('input');
    function looksLikeBot() {
      return !!trapInput.value || Date.now() - openedAt < 3000;
    }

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
      var f = fieldOf(input), lab = f && f.querySelector('label');
      var label = ((lab && lab.textContent) || 'This field').trim();
      if (input.required && !v) {
        setError(input, input.getAttribute('data-msg') || label + ' is required.');
        return false;
      }
      if (input.type === 'email' && v && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) {
        setError(input, 'Use a full email address, like name@company.com.');
        return false;
      }
      if (input.hasAttribute('data-min') && v) {
        var n = parseFloat(((v.match(/\d[\d, ]*(\.\d+)?/) || [''])[0]).replace(/[, ]/g, ''));
        if (!(n >= +input.getAttribute('data-min'))) {
          setError(input, input.getAttribute('data-min-msg') || 'Enter a higher amount.');
          return false;
        }
      }
      setError(input, '');
      return true;
    }

    /* A required tick box (the bid's acknowledgments) has to be ticked itself;
       its fieldset shows one message while any of them is still empty. */
    function validateTick(input) {
      var set = input.closest('.checks'), e = set && set.querySelector('[data-err]');
      var left = set ? set.querySelectorAll('input[required]:not(:checked)').length : 0;
      input.setAttribute('aria-invalid', input.checked ? 'false' : 'true');
      if (set) set.classList.toggle('is-bad', left > 0);
      if (e) e.textContent = left ? (set.getAttribute('data-msg') || 'Tick every box.') : '';
      return input.checked;
    }

    /* "Regarding" is a checkbox group: valid when at least one box is ticked.
       No individual input can express that, and validate() above would mark
       every unticked box as a failed required field, so the group is checked
       as a unit and its inputs are skipped by the per-field wiring. */
    var group = form.querySelector('[data-checkgroup]');
    var boxes = group ? [].slice.call(group.querySelectorAll('input[type="checkbox"], input[type="radio"]')) : [];

    function validateGroup() {
      if (!group) return true;
      var any = boxes.some(function (b) { return b.checked; });
      var e = group.querySelector('[data-err]');
      group.classList.toggle('is-bad', !any);
      if (e) e.textContent = any ? '' : (group.getAttribute('data-msg') || 'Pick at least one.');
      boxes.forEach(function (b) { b.setAttribute('aria-invalid', any ? 'false' : 'true'); });
      return any;
    }

    var fields = [].slice.call(form.querySelectorAll('input, select, textarea')).filter(function (f) { return f !== trapInput; });
    fields.forEach(function (f) {
      if (f.type === 'checkbox' && f.required) {
        f.addEventListener('change', function () {
          if (f.closest('.checks.is-bad')) validateTick(f);
        });
        return;
      }
      if (f.type === 'checkbox' || f.type === 'radio') {
        // only ever clears an error already showing — never scolds mid-choice
        f.addEventListener('change', function () {
          if (group && group.classList.contains('is-bad')) validateGroup();
        });
        return;
      }
      f.addEventListener('blur', function () { validate(f); });
      f.addEventListener('input', function () {
        var box = fieldOf(f);
        if (box && box.classList.contains('is-bad')) validate(f);
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true, first = null, groupChecked = false;
      // walked in DOM order, so focus lands on the first problem down the page
      fields.forEach(function (f) {
        var good;
        if (f.type === 'checkbox' && f.required) {
          good = validateTick(f);
        } else if (f.type === 'checkbox' || f.type === 'radio') {
          if (groupChecked) return;              // the whole group counts once
          groupChecked = true;
          good = validateGroup();
        } else {
          good = validate(f);
        }
        if (!good) { ok = false; if (!first) first = f; }
      });
      if (!ok) {
        if (status) status.textContent = 'Fix the highlighted fields and send again.';
        if (first) first.focus();
        return;
      }

      var d = new FormData(form);
      /* Any other form (the Mastermind application) sends every answer
         under its own question, in page order. */
      var generic = form.getAttribute('data-subject');
      if (generic) {
        var seen = {}, lines = [];
        fields.forEach(function (f) {
          if (!f.name || seen[f.name]) return;
          seen[f.name] = 1;
          lines.push(f.name, d.getAll(f.name).join(', ') || '—', '');
        });
        deliver(generic + ' — ' + d.get(form.getAttribute('data-subject-field') || 'Full name'), lines.join('\n'));
        return;
      }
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
      deliver(subject, body);
    });

    function normal(s) {
      return String(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    }

    /* Sends the answers to the Google Form, or hands over to the mail chooser. */
    function deliver(subject, body) {
      var cfg = GOOGLE_FORMS[form.getAttribute('data-google')];
      if (!cfg) { offerMail(subject, body); return; }
      if (sending) return;
      if (looksLikeBot()) {
        form.reset();
        if (status) status.textContent = form.getAttribute('data-sent') || 'Your application is sent.';
        return;
      }

      var d = new FormData(form), out = new URLSearchParams(), known = true;
      Object.keys(cfg.entries).forEach(function (name) {
        var list = cfg.options && cfg.options[name];
        d.getAll(name).forEach(function (v) {
          v = String(v).trim();
          if (!v) return;
          if (list) {
            var hit = list.filter(function (o) { return normal(o) === normal(v); })[0];
            if (!hit && cfg.other && cfg.other[name] && normal(cfg.other[name]) === normal(v)) {
              /* Google's "Other:" choice: the box is ticked as __other_option__ and
                 the words go in the write-in box beside it. */
              out.append(cfg.entries[name], '__other_option__');
              out.append(cfg.entries[name] + '.other_option_response', v);
              return;
            }
            if (!hit) { known = false; return; }
            v = hit;
          }
          out.append(cfg.entries[name], v);
        });
      });
      out.append('emailAddress', String(d.get(cfg.email) || '').trim());
      out.append('fvv', '1');
      out.append('pageHistory', '0');

      var btn = form.querySelector('button[type="submit"]'), label = btn && btn.textContent;
      function again() { sending = false; if (btn) { btn.disabled = false; btn.textContent = label; } }
      function failed() {
        again();
        offerMail(subject, body);
        if (status) status.textContent = 'That did not go through. You can send it by email instead.';
      }
      if (!known || !window.fetch) { failed(); return; }

      sending = true;
      if (btn) { btn.disabled = true; btn.textContent = 'Sending\u2026'; }
      if (status) status.textContent = '';
      var old = form.querySelector('[data-mailpick]');
      if (old) old.remove();
      /* no-cors: Google sends no CORS headers, so the answer is opaque. A network
         failure still rejects, which is what the fallback listens for. */
      fetch(cfg.url, { method: 'POST', mode: 'no-cors', credentials: 'omit', body: out }).then(function () {
        again();
        form.reset();
        [].forEach.call(form.querySelectorAll('.is-bad'), function (n) { n.classList.remove('is-bad'); });
        [].forEach.call(form.querySelectorAll('[data-err]'), function (n) { n.textContent = ''; });
        [].forEach.call(fields, function (f) { f.removeAttribute('aria-invalid'); });
        if (status) status.textContent = form.getAttribute('data-sent') || 'Your application is sent.';
      }, failed);
    }

    function offerMail(subject, body) {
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

      (form.querySelector('.form__foot') || form).appendChild(pick);
      if (status) status.textContent = form.getAttribute('data-ready') || 'Your application is ready.';
      // move focus so a keyboard or screen-reader user lands on the choices
      row.firstChild.focus();
    }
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
      reveal();
      if (Math.abs(raw.x - smooth.x) < 0.5 && Math.abs(raw.y - smooth.y) < 0.5) {
        running = false;
        return;
      }
      requestAnimationFrame(frame);
    }

    /* Backdrops for bare text. Cards, trays and buttons have a 70% fill,
       so the spades only show faintly through them; copy sitting straight
       on the page ground had none, and full-strength gold behind it made
       it hard to read. Each such text block now carries a borderless,
       feathered backdrop of that same 70% fill (a shape on .aop-veil, below),
       hidden until the spade reaches the outermost faded pixels of it.

       The backdrops are not painted on the text elements themselves. Two
       neighbouring paragraphs' feathered edges overlap, and two 70% layers
       stacked read as a dark band between them. Instead each is a solid
       shape on one shared layer (.aop-veil) that is itself 70% opaque —
       overlapping solids merge, and the transparency is applied once. The
       layer is positioned in page coordinates, so it scrolls with the text
       rather than chasing it a frame behind.

       The spade is tested as its own bounding box, derived from the mask:
       the glyph spans 16.9 x 19.6 of its 24-unit viewBox, drawn inside a
       32-unit mask tile sized to 2 x --gr, so it reaches 0.53 --gr either
       side of the cursor and 0.61 --gr above and below. FEATHER is how far
       past the text box the backdrop's fade runs (its shadow spread plus
       blur), so the reveal starts right at its faintest edge. */
    var TEXT = 'p,h1,h2,h3,h4,h5,h6,li,dt,dd,blockquote,figcaption,label,legend,.eyebrow';
    var FEATHER = 36;
    function hasFill(el) {
      var bg = getComputedStyle(el).backgroundColor;
      return !(bg === 'transparent' || /rgba\(.*,\s*0\)$/.test(bg));
    }
    function bare(el) {
      // innermost blocks only: a blockquote's <p> gets the backdrop, not both
      if (el.querySelector(TEXT)) return false;
      if (!el.textContent.trim()) return false;
      // inside a filled surface already, or the opaque hero/footer where the
      // spade never shows — that fill does the job
      for (var p = el; p && p !== document.body; p = p.parentElement) {
        if (hasFill(p)) return false;
      }
      return true;
    }
    var texts = [].slice.call(document.querySelectorAll(TEXT)).filter(bare);
    var veil = document.createElement('div');
    veil.className = 'aop-veil';
    veil.setAttribute('aria-hidden', 'true');
    layer.after(veil);                 // above the gold, below the content
    var shapes = new Map();
    function shapeFor(el) {
      var s = shapes.get(el);
      if (!s) { s = document.createElement('i'); veil.appendChild(s); shapes.set(el, s); }
      return s;
    }

    var shown = texts;
    if ('IntersectionObserver' in window) {
      shown = [];
      var tio = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var i = shown.indexOf(e.target);
          if (e.isIntersecting && i < 0) shown.push(e.target);
          else if (!e.isIntersecting && i >= 0) {
            shown.splice(i, 1);
            var s = shapes.get(e.target);
            if (s) s.classList.remove('is-lit');
          }
        });
        /* The observer reports after the scroll frame that brought these
           blocks in, so that frame's reveal never saw them. Without this,
           text scrolled under a parked spade stayed bare until the mouse
           moved. */
        queueReveal();
      }, { rootMargin: '60px 0px' });
      texts.forEach(function (t) { tio.observe(t); });
    }

    // 75% of the size the light started at (kept in step with --gr in styles.css)
    function spadeR() { return Math.min(Math.max(130, window.innerWidth * 0.15), 235) * 0.75; }
    var gr = spadeR();
    var range = document.createRange();
    function textBox(el) {
      var box = { left: Infinity, top: Infinity, right: -Infinity, bottom: -Infinity };
      var walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (var n = walk.nextNode(); n; n = walk.nextNode()) {
        if (!n.nodeValue.trim()) continue;
        range.selectNodeContents(n);
        var r = range.getBoundingClientRect();
        if (!r.width) continue;
        if (r.left < box.left) box.left = r.left;
        if (r.top < box.top) box.top = r.top;
        if (r.right > box.right) box.right = r.right;
        if (r.bottom > box.bottom) box.bottom = r.bottom;
      }
      if (box.left === Infinity) return { left: 0, top: -1e5, right: 0, bottom: -1e5, width: 0, height: 0 };
      box.width = box.right - box.left;
      box.height = box.bottom - box.top;
      return box;
    }
    window.addEventListener('resize', function () { gr = spadeR(); });

    function reveal() {
      var hx = 0.53 * gr, hy = 0.61 * gr;
      var l = smooth.x - hx, r = smooth.x + hx, t = smooth.y - hy, b = smooth.y + hy;
      /* The text's own extent, not the block's box — a heading's box runs
         the full column width even when its words stop halfway, and the
         backdrop would too. Measured per text node and unioned: a Range
         over the whole block would count any block-level child's box (the
         page titles' .hero__line spans), which is full width again. Every
         rect is read first, then written, so layout is computed once. */
      var rects = shown.map(textBox);
      var sx = window.scrollX, sy = window.scrollY;
      shown.forEach(function (el, n) {
        var q = rects[n];
        var hit = on && q.right + FEATHER > l && q.left - FEATHER < r &&
                  q.bottom + FEATHER > t && q.top - FEATHER < b;
        var s = hit ? shapeFor(el) : shapes.get(el);
        if (!s) return;
        // keep a fading-out shape where its text is, too
        if (hit || s.classList.contains('is-lit')) {
          s.style.left = (q.left + sx).toFixed(1) + 'px';
          s.style.top = (q.top + sy).toFixed(1) + 'px';
          s.style.width = q.width.toFixed(1) + 'px';
          s.style.height = q.height.toFixed(1) + 'px';
        }
        s.classList.toggle('is-lit', hit);
      });
    }
    var revealQueued = false;
    function queueReveal() {
      if (revealQueued) return;
      revealQueued = true;
      requestAnimationFrame(function () { revealQueued = false; reveal(); });
    }
    // scrolling moves the page under a still spade
    window.addEventListener('scroll', queueReveal, { passive: true });

    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      if (!flash.isOn()) return;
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

    // the flashlight switch: off puts the light and every text backdrop away
    flash.subscribe(function (isOn) {
      if (isOn) return;
      on = false;
      layer.classList.remove('is-on');
      queueReveal();
    });

    // fade out when the cursor leaves the window entirely
    document.addEventListener('mouseleave', function () {
      on = false;
      layer.classList.remove('is-on');
      queueReveal();
    });
  }

  /* ── PRESELECT A DOOR FROM THE URL ─────────────────────────────
     Little Ace links to contact.html?interest=Ongoing%20advisory and
     the like. Without this the parameter is decoration: the visitor
     arrives having said what they want and is asked again. Matching is
     loose because his labels are phrases ("On-site assignment") and the
     checkbox values are the site's own nouns ("On-Site Assignments").  */
  function preselectDoor() {
    var wanted = new URLSearchParams(location.search).get('interest');
    if (!wanted) return;
    var boxes = [].slice.call(document.querySelectorAll('input[name="door"]'));
    if (!boxes.length) return;

    /* Significant words only, singular, so casing and plurals stop
       mattering. "aces" is dropped because it prefixes half the options
       and would match everything equally. */
    function words(s) {
      return s.toLowerCase().replace(/[^a-z ]/g, ' ').split(/\s+/)
        .filter(function (w) { return w.length > 3 && w !== 'aces'; })
        .map(function (w) { return w.replace(/s$/, ''); });
    }
    /* Where his vocabulary and the form's share no word at all. A working
       session is what the form calls a Meeting. */
    var aliases = {};

    var want = words(wanted).map(function (w) { return aliases[w] || w; });
    if (!want.length) return;

    var best = null, bestScore = 0;
    for (var i = 0; i < boxes.length; i++) {
      var have = words(boxes[i].value), score = 0;
      for (var j = 0; j < want.length; j++) {
        if (have.indexOf(want[j]) > -1) score++;
      }
      if (score > bestScore) { bestScore = score; best = boxes[i]; }
    }
    if (best) best.checked = true;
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

  /* ── STEEL HEADINGS ────────────────────────────────────────────
     Every white heading takes the nav's burning steel. Chosen by computed
     colour, so headings on the cream cards (dark ink) and the gold ones
     (.ll) are left alone. The words go in an inline span so the band sits
     on the text rather than across the full width of the block, and they
     join navGlass's loop so they warm as the pointer comes near. */
  function steelHeads() {
    var heads = [].slice.call(document.querySelectorAll('h1,h2,h3,h4'));
    var out = [];
    heads.forEach(function (h) {
      if (h.closest('.site-head,.mnav,.foot,#ace-chat,.ll,.steel,[data-ll-test]')) return;
      if (h.querySelector('.steel,.hero__meet')) return;           // the hero forges its own
      if (!h.textContent.trim()) return;
      var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(getComputedStyle(h).color);
      if (!m) return;
      var r = +m[1], g = +m[2], b = +m[3];
      if (Math.min(r, g, b) < 200 || Math.max(r, g, b) - Math.min(r, g, b) > 40) return;
      // A heading built from block lines (the subpage titles' .hero__line)
      // is wrapped line by line: an inline span's background can't paint
      // text inside block children, so wrapping the heading whole leaves
      // those lines transparent and invisible.
      /* A heading with molten words in it ("Known as Ace") is steel around
         them: each run of the other nodes gets its own span, and the molten
         word is left as it is. */
      if (h.querySelector(':scope > .ll')) {
        var runs = [], run = [];
        [].slice.call(h.childNodes).forEach(function (n) {
          if (n.nodeType === 1 && n.classList.contains('ll')) { if (run.length) runs.push(run); run = []; }
          else run.push(n);
        });
        if (run.length) runs.push(run);
        runs.forEach(function (nodes) {
          if (!nodes.some(function (n) { return n.textContent.trim(); })) return;
          var span = document.createElement('span');
          span.className = 'steel steel--head';
          nodes[0].parentNode.insertBefore(span, nodes[0]);
          nodes.forEach(function (n) { span.appendChild(n); });
          out.push(span);
        });
        return;
      }
      var blocks = [].filter.call(h.children, function (c) {
        return /^(block|flex|grid|list-item)$/.test(getComputedStyle(c).display);
      });
      (blocks.length ? blocks : [h]).forEach(function (box) {
        if (!box.textContent.trim()) return;
        var span = document.createElement('span');
        span.className = 'steel steel--head';
        while (box.firstChild) span.appendChild(box.firstChild);
        box.appendChild(span);
        out.push(span);
      });
    });
    // steel written straight into the markup (the quote's attribution)
    [].forEach.call(document.querySelectorAll('.steel--head'), function (el) {
      if (out.indexOf(el) < 0) out.push(el);
    });
    if (!out.length) return;
    if (steelAdd) steelAdd(out);
    else out.forEach(function (el) { el.style.setProperty('--near', '0'); });
  }

  /* ── HOME HERO INTRO ───────────────────────────────────────────
     The load sequence described under "HOME HERO INTRO" in styles.css.
     index.html's head decides whether it plays (html.intro); either way the
     headline's steel is set up here, so the finished hero looks the same
     whether it was forged in front of you or not.

     Timeline, in ms from the start:
        0  dark hold
      600  the dark lifts; "Meet Your" squeezes in from wide and blurred
     1250  ASSET, one letter every 150ms, each landing at full heat and
           cooling over 1.2s
     2300  "Ace Spaders" pours in, then its surge drains off
     3500  Little Ace hops onto ASSET and points; ASSET reheats to 0.6
     then  subtitle, buttons, scroll cue, and the scroll lock lets go
     A click or any key skips straight to the end. */
  /* 'ace:intro-done' (and data-intro-done on <html>) tells the waitlist gate (gate.js) to close: sent the moment
     Little Ace lands back on his button after pointing at ASSET, or when the intro ends if he did not go. */
  function introDone() {
    var root = document.documentElement;
    if (root.hasAttribute('data-intro-done')) return;
    root.setAttribute('data-intro-done', '');
    try { document.dispatchEvent(new Event('ace:intro-done')); } catch (e) {}
  }

  function heroIntro() {
    var hero = document.querySelector('[data-hero]');
    var root = document.documentElement;
    if (!hero) { root.classList.remove('intro', 'intro-lock'); introDone(); return; }
    var meet = hero.querySelector('.hero__meet');
    var asset = hero.querySelector('.hero__asset');
    var gold = hero.querySelector('.hero__line--gold');
    var sub = hero.querySelector('.hero__h3');
    var cta = hero.querySelector('.hero__cta');
    var cue = hero.querySelector('.hero__cue');
    var overlay = document.querySelector('.hero-intro');
    if (!meet || !asset) { root.classList.remove('intro', 'intro-lock'); introDone(); return; }

    // Steel, as in the nav: "Meet Your" as one word, ASSET a letter at a time
    // so each can be forged on its own.
    var meetSteel = document.createElement('span');
    meetSteel.className = 'steel hero__steel';
    meetSteel.textContent = meet.textContent;
    meet.textContent = '';
    meet.appendChild(meetSteel);
    var word = asset.textContent;
    var letters = word.split('').map(function (ch) {
      var l = document.createElement('span');
      l.className = 'steel hero__steel hero__forge';
      l.setAttribute('aria-hidden', 'true');
      l.textContent = ch;
      return l;
    });
    asset.setAttribute('aria-label', word);
    asset.textContent = '';
    letters.forEach(function (l) { asset.appendChild(l); });
    var steel = [meetSteel].concat(letters);

    function handOver() {
      steel.forEach(function (el) { el.removeAttribute('data-heat-lock'); });
      if (steelAdd) steelAdd(steel);
      else steel.forEach(function (el) { el.style.setProperty('--near', '0'); });
    }

    /* The intro plays on load for everyone. A first-time visitor watches it with the waitlist gates (gate.js)
       standing open at the screen edges; the gates swing shut once it has finished. Someone already on the list
       comes in through the gates instead (html.gate-entry): it plays once they have swung open. */
    if (root.classList.contains('gate-entry')) {
      var entered = false;
      var enter = function () {
        if (entered) return;
        entered = true;
        document.removeEventListener('ace:gate-open', enter);
        play();
      };
      document.addEventListener('ace:gate-open', enter);
      setTimeout(enter, 9000);                       // never hold it for long
    } else play();

    function play() {
    if (!root.classList.contains('intro')) { handOver(); introDone(); return; }
    window.scrollTo(0, 0);

    steel.forEach(function (el) { el.setAttribute('data-heat-lock', ''); });
    if (gold) gold.setAttribute('data-heat-lock', '');

    var anims = [], timers = [], raf = 0, done = false;
    var t0 = performance.now();
    function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
    function anim(el, frames, opts) {
      if (!el) return null;
      opts.fill = 'forwards';
      var a = el.animate(frames, opts);
      anims.push(a);
      return a;
    }
    var EASE = 'cubic-bezier(.22,.61,.36,1)';

    // Heat, per steel element: when it lands and how long it takes to cool,
    // plus one shared reheat for ASSET while Little Ace points at it.
    var heat = steel.map(function () { return { land: -1, cool: 1200, sx0: 20 }; });
    var reheat = -1, REHEAT = 1100, REHEAT_PEAK = 0.6;
    function heatFrame(now) {
      var t = now - t0;
      steel.forEach(function (el, i) {
        var h = heat[i], n = 0, sx = 50;
        if (h.land >= 0 && t >= h.land) {
          var k = Math.min(1, (t - h.land) / h.cool);
          n = Math.pow(1 - k, 2);                             // cools fast, then settles
          sx = h.sx0 + k * 55;                                // the temper band slides as it cools
        }
        if (i > 0 && reheat >= 0 && t >= reheat) {
          var r = Math.min(1, (t - reheat) / REHEAT);
          var bump = Math.sin(r * Math.PI) * REHEAT_PEAK;
          if (bump > n) { n = bump; sx = 30 + r * 40; }
        }
        el.style.setProperty('--near', n.toFixed(3));
        el.style.setProperty('--sx', sx.toFixed(1) + '%');
      });
      if (!done) raf = requestAnimationFrame(heatFrame);
    }
    raf = requestAnimationFrame(heatFrame);

    // 0 → the dark hold, then it lifts
    at(600, function () {
      anim(overlay, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, easing: 'ease-out' });
    });

    // 1 → "Meet Your": wide and soft, squeezing in to sharp
    at(600, function () {
      // ends on the headline's own (tight) spacing, or it snaps when the
      // animation is released
      var ls = getComputedStyle(meet).letterSpacing;
      // Held at its finished width while it squeezes in, so the wide start spills sideways instead of pushing
      // ASSET onto a new line: that reflow grew the headline, and the centred hero jumped up then dropped back.
      // (Only when it is on one line; where it already wraps, as on a narrow phone, it is left alone.)
      var mr = meet.getBoundingClientRect(), lh = parseFloat(getComputedStyle(meet).lineHeight) || mr.height;
      if (mr.height < lh * 1.5) { meet.style.width = mr.width + 'px'; meet.style.whiteSpace = 'nowrap'; }
      var squeeze = anim(meet, [
        { opacity: 0, letterSpacing: '.45em', filter: 'blur(14px)' },
        { opacity: 1, letterSpacing: ls === 'normal' ? '0px' : ls, filter: 'blur(0px)' }
      ], { duration: 950, easing: EASE });
      var unhold = function () { meet.style.width = ''; meet.style.whiteSpace = ''; };
      if (squeeze) squeeze.finished.then(unhold, unhold); else unhold();
    });

    // 2 → ASSET, forged a letter at a time
    letters.forEach(function (l) { l.style.opacity = '0'; });
    anim(asset, [{ opacity: 1 }, { opacity: 1 }], { duration: 1 });
    letters.forEach(function (l, i) {
      at(1250 + i * 150, function () {
        heat[i + 1].land = performance.now() - t0 + 140;
        heat[i + 1].sx0 = 15 + Math.random() * 10;
        anim(l, [
          { opacity: 0, transform: 'translateY(-.32em) scale(1.25)' },
          { opacity: 1, transform: 'translateY(.03em) scale(.98)', offset: .7 },
          { opacity: 1, transform: 'none' }
        ], { duration: 260, easing: 'cubic-bezier(.3,0,.2,1)' });
      });
    });

    // 3 → "Ace Spaders" poured in. The reveal is locked to .ll's own lit
    //     band (--h), so the band's bright rim is the leading edge; then the
    //     surge drains off and it settles into its usual gold.
    if (gold) at(2300, function () {
      gold.style.setProperty('--dir', '90deg');
      gold.style.clipPath = 'inset(-20% calc(100% - (var(--h) * 140% - 8%)) -20% -4px)';
      anim(gold, [{ opacity: 1 }, { opacity: 1 }], { duration: 1 });
      anim(gold, [{ '--t': 0 }, { '--t': 0 }], { duration: 1 });
      anim(gold, [{ '--h': 0 }, { '--h': 1 }], { duration: 1150, easing: 'cubic-bezier(.45,.05,.4,1)' });
      at(1150, function () {
        gold.style.clipPath = '';
        anim(gold, [{ '--t': 0 }, { '--t': 1 }], { duration: 1100, easing: 'cubic-bezier(.45,0,.35,1)' });
      });
    });

    // 4 → Little Ace hops onto ASSET and points; ASSET reheats once.
    //     companion.js may not be ready, parked, or mid-chat — then the
    //     reheat and the rest go ahead without him.
    var restStarted = false;
    function rest() {
      if (restStarted) return;
      restStarted = true;
      anim(sub, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
        { duration: 700, easing: EASE });
      anim(cta, [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }],
        { duration: 700, delay: 260, easing: EASE });
      anim(cue, [{ opacity: 0 }, { opacity: 1 }], { duration: 700, delay: 560, easing: 'ease-out' });
      at(1300, finish);
    }
    function startReheat() { reheat = performance.now() - t0; }
    var aceBack = Promise.resolve();                 // settles when Little Ace is back on his button
    at(3500, function () {
      var ace = window.AceCompanion;
      if (ace && ace.visit) {
        // the line under "Ace Spaders" and the buttons arrive while he points (rest() runs once; onLeave is a backstop)
        aceBack = ace.visit(asset, { onPoint: function () { startReheat(); rest(); }, onLeave: rest }).then(function (went) {
          if (!went) { startReheat(); at(REHEAT, rest); }
          else introDone();                          // he has landed back on his button: the gates close now
        });
      } else {
        startReheat();
        at(REHEAT, rest);
      }
    });
    at(7000, rest);                                  // never wait on him for long (a slow phone runs him slow)

    function finish() {
      if (done) return;
      done = true;
      timers.forEach(clearTimeout);
      cancelAnimationFrame(raf);
      removeEventListener('click', skip, true);
      removeEventListener('keydown', skip, true);
      removeEventListener('wheel', skip, { passive: true });
      removeEventListener('touchmove', skip, { passive: true });
      root.classList.remove('intro', 'intro-lock');
      anims.forEach(function (a) { a.cancel(); });
      [].slice.call(asset.querySelectorAll('.hero__forge')).forEach(function (l) { l.style.opacity = ''; l.removeAttribute('data-heat-lock'); });   // every letter, including any a translation added (lang.js forgeWord): a letter cloned during the intro carries the lock and is not in the list above
      if (gold) {
        gold.style.clipPath = '';
        gold.style.removeProperty('--dir');
        gold.removeAttribute('data-heat-lock');
      }
      handOver();
      // If he did not go (parked, mid-chat) the signal goes now; if he is still on his way back, his landing
      // sends it (above), and a slow phone gets 6s at most.
      setTimeout(introDone, 6000);
      aceBack.then(function (went) { if (went === false || went === undefined) introDone(); }, introDone);
    }
    function skip(e) {
      if (e.type === 'keydown' && (e.ctrlKey || e.metaKey || e.altKey)) return;
      finish();
    }
    // Scrolling is never locked: a wheel or touch scroll just skips the intro, like a click or key.
    addEventListener('click', skip, true);
    addEventListener('keydown', skip, true);
    addEventListener('wheel', skip, { passive: true });
    addEventListener('touchmove', skip, { passive: true });
    }
  }

  /* ── HERO SHINE ─────────────────────────────────────────────
     When the waitlist gates open (gate.js fires 'ace:gate-open'), the headline catches the light for a moment:
     a heat band sweeps across the steel words, letter by letter, and the gold line flares. The intro itself is
     not replayed; the visitor already watched it before the gates closed. */
  function heroShine(e) {
    var hero = document.querySelector('[data-hero]');
    if (!hero || reduce.matches) return;
    if (e && e.detail && e.detail.entry) return;      // an entrance: the intro plays instead (heroIntro)
    var steel = [].slice.call(hero.querySelectorAll('.hero__steel'));
    var gold = hero.querySelector('.hero__line--gold');
    if (!steel.length && !gold) return;
    steel.forEach(function (el) { el.setAttribute('data-heat-lock', ''); });
    if (gold) gold.classList.add('is-hot');
    var t0 = performance.now(), D = 1500;
    function f(now) {
      var p = Math.min(1, (now - t0) / D);
      steel.forEach(function (el, i) {
        var k = Math.max(0, Math.min(1, p * 1.7 - i * 0.07));
        el.style.setProperty('--near', (Math.sin(k * Math.PI) * 0.9).toFixed(3));
        el.style.setProperty('--sx', (10 + k * 85).toFixed(1) + '%');
      });
      if (p < 1) requestAnimationFrame(f);
      else {
        steel.forEach(function (el) { el.removeAttribute('data-heat-lock'); });
        setTimeout(function () { if (gold) gold.classList.remove('is-hot'); }, 500);
      }
    }
    requestAnimationFrame(f);
  }
  document.addEventListener('ace:gate-open', heroShine);

  /* ── boot ──────────────────────────────────────────────────── */
  /* ── THE ABOUT PHOTO: 3D TILT ──────────────────────────────────
     Leans toward the pointer and lifts. The pointer is measured against the
     photo's own resting place, not its tilted outline, so it never flickers
     at the edges. Mouse only; reduced motion leaves it flat. */
  function portraitTilt() {
    var p = document.querySelector('.about__grid .portrait');
    if (!p || !window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    var MAX = 9, x = -1, y = -1, queued = false;       // degrees at the edges
    function place() {
      queued = false;
      var g = p.offsetParent.getBoundingClientRect();
      var u = (x - g.left - p.offsetLeft) / p.offsetWidth, v = (y - g.top - p.offsetTop) / p.offsetHeight;
      var on = !reduce.matches && x >= 0 && u >= 0 && u <= 1 && v >= 0 && v <= 1;
      p.classList.toggle('is-up', on);
      if (!on) return;
      p.style.setProperty('--ry', ((u - .5) * 2 * MAX).toFixed(2) + 'deg');
      p.style.setProperty('--rx', ((.5 - v) * 2 * MAX).toFixed(2) + 'deg');
      p.style.setProperty('--mx', (u * 100).toFixed(1) + '%');
      p.style.setProperty('--my', (v * 100).toFixed(1) + '%');
    }
    function ask() { if (!queued) { queued = true; requestAnimationFrame(place); } }
    if (!reduce.matches) p.classList.add('can-tilt');
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      x = e.clientX; y = e.clientY; ask();
    }, { passive: true });
    window.addEventListener('scroll', ask, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () { x = y = -1; ask(); });
  }

  /* ── THE FOOTER'S "SEE ACE COMMANDS" ───────────────────────────
     Opens a list of Little Ace's Shift codes under the footer line. Keep it
     in step with the keydown handler in companion.js (search SHIFT CODES).
     Phones have no Shift key, so touch screens get his tap codes instead. */
  function aceCommands() {
    var btn = document.querySelector('[data-ace-cmds]');
    var base = btn && btn.closest('.foot__base');
    if (!base) return;
    var touch = window.matchMedia('(hover: none) and (pointer: coarse)').matches;
    var list = touch ? [
      ['Tap 2 times', 'Powers up in gold and fires a beam across the page.'],
      ['Tap 3 times', 'Powers up and floats into the air.'],
      ['Tap 4 times', 'Calls in a shield and hammer, with lightning.'],
      ['Tap 5 times', 'Pulls a sword from the ground and becomes a hero.']
    ] : [
      ['Shift + ACE', 'Powers up in gold and fires a beam across the page.'],
      ['Shift + FLY', 'Powers up and floats into the air.'],
      ['Shift + THOR', 'Calls in a shield and hammer, with lightning.'],
      ['Shift + NAVI', 'Pulls a sword from the ground and becomes a hero.'],
      ['Shift + SANTA', 'Flies across the page in a sleigh.'],
      ['Shift + JOY', 'Leaps up laughing and turns white.'],
      ['Shift + LAPTOP', 'Sits on a ledge and gets some work done.'],
      ['Shift + SLIP', 'Slips and lands in the snow. Christmas mode only.']
    ];
    var box = document.createElement('div');
    box.className = 'foot__cmds';
    box.id = 'ace-cmds';
    box.hidden = true;
    var lead = document.createElement('p');
    lead.className = 'foot__cmds-lead';
    lead.textContent = touch ? 'Tap Little Ace quickly.' : 'Hold Shift and type the word. Little Ace does the rest.';
    box.appendChild(lead);
    var dl = document.createElement('dl');
    list.forEach(function (c) {
      var row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = c[0]; dd.textContent = c[1];
      row.appendChild(dt); row.appendChild(dd); dl.appendChild(row);
    });
    box.appendChild(dl);
    base.after(box);
    btn.addEventListener('click', function () {
      box.hidden = !box.hidden;
      btn.setAttribute('aria-expanded', String(!box.hidden));
      if (!box.hidden) box.scrollIntoView({ block: 'nearest', behavior: reduce.matches ? 'auto' : 'smooth' });
    });
  }

  function init() {
    var y = document.querySelector('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
    heroChoreography();
    heroSpotlight();
    heroVideoSmall();
    heroFloatLight();
    pageSpade();
    flagshipReveal();
    navState();
    mobileMenu();
    applicationForm();
    preselectDoor();
    copyEmail();
    aceCommands();
    portraitTilt();
    edgeLight();
    footLight();         // first: navGlass's steel loop must see its ACE
    navGlass();          // before liquidLight: both tag elements for it
    liquidLight();
    steelHeads();        // after navGlass, whose loop it joins
    heroIntro();         // last: it borrows navGlass's loop and liquidLight's gold
  }

  /* ── NAV — BURNING STEEL ───────────────────────────────────────
     Sets up and drives the header type (see "NAV — BURNING STEEL" in
     styles.css):
       - the logo splits: ACE becomes steel, SPADERS gentle molten gold
       - every nav link, dropdown item and phone-menu row becomes .steel
       - each frame, every visible steel word gets --near (how close the
         pointer is) and --sx (where its heat band sits). The band drifts
         on its own clock, faster and wider as --near rises, and leans
         toward the pointer. The current section's link keeps a floor of
         heat so it still reads as "you are here" without the gold colour.
       - one aura per list glides to the hovered or focused item.
     Far away the loop drops to every fourth frame; nothing up there is
     moving fast enough to need more. Touch gets the drift with no pointer;
     reduced motion gets the steel standing still. */
  var STEEL_REACH = 350;     // px at which a word stops answering the pointer
  var steelAdd = null;       // set by navGlass(); adds words to its loop
  function navGlass() {
    // liquid-light-test.html builds its own headers while versions are compared
    if (document.body.hasAttribute('data-ll-test')) return;
    var head = document.querySelector('.site-head');
    if (!head) return;

    var word = head.querySelector('.brand__word');
    if (word) {
      var first = word.firstChild;
      if (first && first.nodeType === 3 && first.nodeValue.trim()) {
        var ace = document.createElement('span');
        ace.className = 'brand__ace steel';
        ace.textContent = first.nodeValue.trim();
        word.replaceChild(ace, first);
      }
      var b = word.querySelector('.brand__word-b');
      if (b) b.classList.add('ll', 'll--gentle');
    }

    var words = [].slice.call(document.querySelectorAll(
      '.brand__ace, .nav__list a, .mnav a:not(.mnav__cta), .mnav__toggle'));
    words.forEach(function (w) { w.classList.add('steel'); });
    var hover = window.matchMedia('(hover: hover)').matches;
    var still = reduce.matches;
    var state = words.map(function (el) {
      return { el: el, near: -1, phase: Math.random() * 6.28 };
    });
    // heroIntro() forges its own steel, then hands it over to this loop
    steelAdd = function (els) {
      els.forEach(function (el) { state.push({ el: el, near: -1, phase: Math.random() * 6.28 }); });
    };

    var px = -1e4, py = -1e4, last = performance.now(), tick = 0;
    function frame(now) {
      requestAnimationFrame(frame);
      var dt = Math.min((now - last) / 1000, 0.1);
      var idle = state.every(function (s) { return s.near < 0.01; });
      if (idle && (tick++ % 4)) return;
      last = now;
      state.forEach(function (s) {
        if (s.el.hasAttribute('data-heat-lock')) return;   // driven elsewhere for now
        var r = s.el.getBoundingClientRect();
        if (!r.width) return;                              // closed dropdown / menu
        var dx = Math.max(r.left - px, 0, px - r.right);
        var dy = Math.max(r.top - py, 0, py - r.bottom);
        var t = hover ? Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / STEEL_REACH) : 0;
        t *= t;
        if (s.el.classList.contains('is-current')) t = Math.max(t, 0.45);
        if (hover && s.el.matches(':hover')) t = 1;
        s.near = s.near < 0 ? t : s.near + (t - s.near) * Math.min(1, dt * 6);
        var n = s.near;
        s.phase += dt * (0.12 + n * 1.3);
        var lean = hover ? Math.max(-1, Math.min(1, (px - (r.left + r.width / 2)) / (r.width / 2 + 60))) : 0;
        var sx = 50 + Math.sin(s.phase) * (5 + n * 32) - lean * n * 22;
        s.el.style.setProperty('--near', n.toFixed(3));
        s.el.style.setProperty('--sx', sx.toFixed(1) + '%');
      });
    }
    if (still) {
      state.forEach(function (s) {
        s.el.style.setProperty('--near', s.el.classList.contains('is-current') ? '0.45' : '0');
      });
    } else {
      requestAnimationFrame(frame);
    }
    if (!hover) return;
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      px = e.clientX; py = e.clientY;
    }, { passive: true });
    document.addEventListener('mouseleave', function () { px = py = -1e4; });

    function aura(list, items) {
      var a = document.createElement('span');
      a.className = 'aura';
      a.setAttribute('aria-hidden', 'true');
      a.appendChild(document.createElement('i'));
      list.appendChild(a);
      function to(el) {
        var u = list.getBoundingClientRect(), r = el.getBoundingClientRect();
        var w = r.width + 64, h = r.height + 38;
        var place = 'translate(' + (r.left - u.left - 32) + 'px,' + (r.top - u.top - 19) + 'px)';
        if (!a.classList.contains('is-on')) {             // appear in place, no fly-in
          a.style.transition = 'none';
          a.style.transform = place;
          a.style.width = w + 'px'; a.style.height = h + 'px';
          a.offsetWidth;
          a.style.transition = '';
        }
        a.style.transform = place;
        a.style.width = w + 'px'; a.style.height = h + 'px';
        a.classList.add('is-on');
      }
      items.forEach(function (el) {
        el.addEventListener('pointerenter', function () { to(el); });
        el.addEventListener('focus', function () { to(el); });
      });
      list.addEventListener('pointerleave', function () { a.classList.remove('is-on'); });
      list.addEventListener('focusout', function (e) {
        if (!list.contains(e.relatedTarget)) a.classList.remove('is-on');
      });
      return a;
    }
    var row = head.querySelector('.nav__list');
    if (!row) return;
    var top = aura(row, [].slice.call(row.querySelectorAll(':scope > li > a')));
    [].forEach.call(row.querySelectorAll('.nav__sub'), function (ul) {
      aura(ul, [].slice.call(ul.querySelectorAll('a')));
      ul.addEventListener('pointerenter', function () { top.classList.add('is-faint'); });
      ul.addEventListener('pointerleave', function () { top.classList.remove('is-faint'); });
    });
  }

  /* ── FOOTER LIGHT ─────────────────────────────────────────────
     Gives the footer the header's treatment: the wordmark splits the same
     way (ACE steel, SPADERS gentle molten gold), the gold column headings
     and the address note take the molten light, and the link lists stay
     muted until the pointer lights them (.ll--link). Tagging happens here;
     liquidLight() below drives every .ll on the page. */
  function footLight() {
    var foot = document.querySelector('.foot');
    if (!foot) return;

    var word = foot.querySelector('.foot__word');
    if (word) {
      var t = word.firstChild;
      if (t && t.nodeType === 3 && /\S/.test(t.nodeValue)) {
        // "ACE SPADERS" is one text node here, unlike the header's two spans
        var parts = t.nodeValue.trim().split(/\s+/);
        var tail = parts.slice(1).join(' ');
        var ace = document.createElement('span');
        ace.className = 'brand__ace steel';
        ace.textContent = parts[0];
        word.replaceChild(ace, t);
        if (tail) {
          var rest = document.createElement('span');
          rest.className = 'brand__word-b ll ll--gentle';
          rest.textContent = tail;
          word.appendChild(rest);
        }
      }
    }
    [].forEach.call(foot.querySelectorAll('.foot__h,.foot__addr-note'), function (el) {
      el.classList.add('ll');
    });
    [].forEach.call(foot.querySelectorAll('.foot__grid a'), function (el) {
      el.classList.add('ll', 'll--link');
    });
  }

  /* ── LIQUID LIGHT ──────────────────────────────────────────────
     Drives the .ll type (see "LIQUID LIGHT" in styles.css):
       - the surge: light pours in from the edge the pointer entered by
         and drains out the edge it left by. --h is the leading edge, --t
         the trailing one, both animated as registered numbers.
       - the pool: a white-hot spot that follows the pointer inside any
         lit word within POOL_REACH of it.
       - each word starts its drift at a different point, so they don't
         pulse in unison, and pauses while off screen.
     Reduced motion keeps the fill and drops the movement. */
  var POOL_REACH = 160;
  function liquidLight() {
    var items = [].slice.call(document.querySelectorAll('.ll'));
    if (!items.length) return;
    var still = reduce.matches;

    items.forEach(function (el) {
      var d = function () { return -(Math.random() * 19).toFixed(1) + 's'; };
      el.style.animationDelay = [d(), d(), d(), d()].join(',');
    });

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (es) {
        es.forEach(function (e) { e.target.classList.toggle('is-off', !e.isIntersecting); });
      });
      items.forEach(function (el) { io.observe(el); });
    }
    if (still || !window.matchMedia('(hover: hover)').matches) return;

    /* Unhurried on purpose: the light should gather and ebb rather than
       track the pointer. Matched to the glow's own fade in styles.css. */
    var FILL = { duration: 1900, easing: 'cubic-bezier(.34,1.08,.5,1)', fill: 'forwards' };
    var DRAIN = { duration: 1700, easing: 'cubic-bezier(.45,0,.35,1)', fill: 'forwards' };
    var ANGLE = { left: 90, right: 270, top: 180, bottom: 0 };   // runs from that side

    function edge(el, x, y) {
      var r = el.getBoundingClientRect();
      var d = { left: x - r.left, right: r.right - x, top: y - r.top, bottom: r.bottom - y };
      // weight top/bottom by the box's aspect, or a wide word would almost
      // always read as entered from above or below
      var k = r.width / r.height / 2.5;
      d.top *= k; d.bottom *= k;
      return Object.keys(d).reduce(function (a, b) { return d[a] <= d[b] ? a : b; });
    }
    function run(el, prop, from, to, opts) {
      if (el['_ll' + prop]) el['_ll' + prop].cancel();
      var a = {}, b = {}; a[prop] = from; b[prop] = to;
      el['_ll' + prop] = el.animate([a, b], opts);
    }
    function enter(el, side) {
      if (el.hasAttribute('data-heat-lock')) return;
      el.classList.add('is-hot');
      el.style.setProperty('--dir', ANGLE[side] + 'deg');
      run(el, '--t', 0, 0, { duration: 1, fill: 'forwards' });
      run(el, '--h', 0, 1, FILL);
    }
    function leave(el, side) {
      if (el.hasAttribute('data-heat-lock')) return;
      el.classList.remove('is-hot');
      var h = Math.min(parseFloat(getComputedStyle(el).getPropertyValue('--h')) || 0, 1);
      // re-anchor the lit band on the exit side at the same size, then let
      // the trailing edge run out through it
      el.style.setProperty('--dir', ((ANGLE[side] + 180) % 360) + 'deg');
      run(el, '--h', 1, 1, { duration: 1, fill: 'forwards' });
      run(el, '--t', 1 - h, 1, DRAIN);
    }
    items.forEach(function (el) {
      var host = el.closest('a') || el;
      host.addEventListener('pointerenter', function (e) { enter(el, edge(el, e.clientX, e.clientY)); });
      host.addEventListener('pointerleave', function (e) { leave(el, edge(el, e.clientX, e.clientY)); });
      if (host !== el) {
        host.addEventListener('focus', function () { enter(el, 'left'); });
        host.addEventListener('blur', function () { leave(el, 'right'); });
      }
    });

    var px = -1e4, py = -1e4, queued = false;
    function pools() {
      queued = false;
      var settling = false;
      var rects = items.map(function (el) { return el.getBoundingClientRect(); });
      items.forEach(function (el, i) {
        var r = rects[i];
        if (r.bottom < 0 || r.top > window.innerHeight) return;
        var dx = Math.max(r.left - px, 0, px - r.right);
        var dy = Math.max(r.top - py, 0, py - r.bottom);
        var near = Math.max(0, 1 - Math.sqrt(dx * dx + dy * dy) / POOL_REACH);
        // eased toward the pointer rather than set outright, so the pool
        // swells and fades instead of tracking every movement exactly
        var prev = parseFloat(el.style.getPropertyValue('--near')) || 0;
        var want = near;
        near = prev + (near - prev) * 0.12;
        if (near < 0.002) near = 0;
        if (Math.abs(want - near) > 0.002) settling = true;
        el.style.setProperty('--near', near.toFixed(3));
        if (near) {
          el.style.setProperty('--cx', ((px - r.left) / r.width * 100).toFixed(1) + '%');
          el.style.setProperty('--cy', ((py - r.top) / r.height * 100).toFixed(1) + '%');
        }
      });
      // keep going until every pool has caught up with the pointer, or a
      // word the pointer has left would freeze part-lit
      if (settling) queue();
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(pools); } }
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      px = e.clientX; py = e.clientY;
      queue();
    }, { passive: true });
    window.addEventListener('scroll', queue, { passive: true });
    document.addEventListener('mouseleave', function () { px = py = -1e4; queue(); });
  }

  /* ── CURSOR-LIT EDGES ──────────────────────────────────────────
     Points each box's edge arc at the cursor (see "CURSOR-LIT EDGE GLOW"
     in styles.css). --light-a is the angle from the box's centre to the
     light, clockwise from straight up, which is how conic-gradient counts;
     --light-i brightens the edge as the light gets closer.

     Only boxes on screen are touched (an IntersectionObserver keeps that
     set), and the loop runs only while the light is still travelling, so
     a parked cursor costs nothing. The light itself is eased toward the
     pointer, which also keeps the arcs from snapping when it jumps.

     No cursor (touch, or before the first move): the source sits above
     the middle of the viewport, so scrolling alone sweeps the light
     around each box as it passes. Reduced motion gets that same fixed
     source and nothing more. */
  var LIT = '.btn,.tier,.quote,.tiers,.quotes,.form,.cta__copy,.cta__shot,' +
            '.tiernotes,.alsotile,.portrait,.circle__band,' +
            '.brand__mark,.four__node,.burger,.toast,.lit';
  var LIGHT_REACH = 700;     // px from a box at which its edge is dimmest

  function edgeLight() {
    // small screens: the rings race around on a CSS timer instead (see styles.css)
    if (!reduce.matches && window.matchMedia('(max-width: 900px)').matches) {
      /* The rings race round on a CSS timer here, and animating a custom property is repainted on the main thread
         every frame, for every ring on a page that can be 20,000px tall. Only the ones on (or just off) screen
         run; the rest wait paused, which is most of what made phones feel laggy. */
      if ('IntersectionObserver' in window) {
        var rio = new IntersectionObserver(function (es) {
          es.forEach(function (e) { e.target.classList.toggle('ring-off', !e.isIntersecting); });
        }, { rootMargin: '160px 0px' });
        [].slice.call(document.querySelectorAll(LIT)).forEach(function (el) { rio.observe(el); });
      }
      return;
    }
    var boxes = [].slice.call(document.querySelectorAll(LIT));
    if (!boxes.length) return;

    var visible = boxes;
    if ('IntersectionObserver' in window) {
      var seen = [];
      visible = seen;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var i = seen.indexOf(e.target);
          if (e.isIntersecting && i < 0) seen.push(e.target);
          else if (!e.isIntersecting && i >= 0) seen.splice(i, 1);
        });
        queue();
      }, { rootMargin: '80px 0px' });
      boxes.forEach(function (b) { io.observe(b); });
    }

    function fixedSource() { return { x: window.innerWidth / 2, y: -window.innerHeight * 0.25 }; }
    var target = fixedSource();
    var light = { x: target.x, y: target.y };
    var hasPointer = false, running = false;

    function paint() {
      // read every rect first, then write, so layout is computed once
      var rects = visible.map(function (b) { return b.getBoundingClientRect(); });
      visible.forEach(function (b, n) {
        var r = rects[n];
        if (!r.width && !r.height) return;            // display:none (closed dropdown)
        var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        var ang = Math.atan2(light.x - cx, cy - light.y) * 180 / Math.PI;
        // distance to the box's nearest edge, 0 when the light is inside it
        var dx = Math.max(r.left - light.x, 0, light.x - r.right);
        var dy = Math.max(r.top - light.y, 0, light.y - r.bottom);
        var near = 1 - Math.min(Math.sqrt(dx * dx + dy * dy) / LIGHT_REACH, 1);
        b.style.setProperty('--light-a', ang.toFixed(1) + 'deg');
        b.style.setProperty('--light-i', (hasPointer ? 0.3 + 0.7 * near : 0.7).toFixed(2));
      });
    }
    function frame() {
      if (!hasPointer) target = fixedSource();
      var ease = reduce.matches ? 1 : 0.2;
      light.x += (target.x - light.x) * ease;
      light.y += (target.y - light.y) * ease;
      paint();
      if (Math.abs(target.x - light.x) > 0.5 || Math.abs(target.y - light.y) > 0.5) {
        requestAnimationFrame(frame);
      } else {
        running = false;
      }
    }
    function queue() {
      if (!running) { running = true; requestAnimationFrame(frame); }
    }

    if (!reduce.matches) {
      window.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        if (!hasPointer) { hasPointer = true; light.x = e.clientX; light.y = e.clientY; }
        target = { x: e.clientX, y: e.clientY };
        queue();
      }, { passive: true });
    }
    // boxes move under a still light when the page scrolls or reflows
    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    // dropdowns open on hover/focus and need their angle before they show
    document.addEventListener('focusin', queue);
    queue();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else { init(); }
})();
