/* ACE SPADERS — the 2027 waitlist gate.

   Every page loads this in <head>. A visitor who has not yet joined sees
   nothing of the site until they give an email address; once they have, this
   file does nothing on any page, ever again (on that browser).

   HOW IT WORKS
   - It runs before the page paints, so the site never flashes up behind it.
   - The email is POSTed to a Google Apps Script web app that appends a row to
     the waitlist sheet, and the gate only opens once that app confirms the save (see tools/waitlist-apps-script.gs for the script and
     the three-minute setup). Paste that web app's URL into WAITLIST_URL below.
   - "Already joined" is remembered in localStorage, with a cookie as a backup
     for browsers that block storage, so it holds across every page.

   NOT SET UP YET (WAITLIST_URL is empty)
   - Nothing is saved anywhere, so nobody is let through for good: the gate
     opens for the rest of the browser session only, and a note goes to the
     console. That keeps the page testable without ever losing a real signup
     into the void.

   A NOTE ON WHAT THIS IS: it is a front-door prompt, not a lock. The site's
   files are still public to anyone who views source, and a wall over every
   page can make search engines treat the site as an ad-style interstitial. */
(function () {
  'use strict';

  var WAITLIST_URL = 'https://script.google.com/macros/s/AKfycbxLDxLCfDY3NeYdsp-DXAWdik_911ZMB-vp_sA5pD1gFhh1vdZGbaZLdYy_IxUKZxdM/exec';                 // <-- the Apps Script web app URL (ends in /exec)
  var KEY = 'ace-waitlist-v1';           // bump to ask everyone again (a new list, a new year)
  var COOKIE = 'ace_waitlist_v1';

  function joined() {
    try { if (localStorage.getItem(KEY)) return true; } catch (e) {}
    try { if (sessionStorage.getItem(KEY + '-session')) return true; } catch (e) {}
    return document.cookie.indexOf(COOKIE + '=1') !== -1;
  }
  function remember(permanent) {
    if (!permanent) { try { sessionStorage.setItem(KEY + '-session', '1'); } catch (e) {} return; }
    try { localStorage.setItem(KEY, String(Date.now())); } catch (e) {}
    try { document.cookie = COOKIE + '=1; max-age=' + 60 * 60 * 24 * 365 * 2 + '; path=/; SameSite=Lax'; } catch (e) {}
  }

  if (joined()) return;

  var root = document.documentElement;
  root.classList.add('gate-locked');

  /* Styles go in first, from the head, so the lock is in force before the
     body exists. Everything in the page is hidden except the gate itself. */
  var css = document.createElement('style');
  css.textContent =
    'html.gate-locked,html.gate-locked body{overflow:hidden!important}' +
    'html.gate-locked body>*:not(#ace-gate){visibility:hidden!important}' +
    '#ace-gate{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;' +
      'padding:max(1.25rem,env(safe-area-inset-top)) max(1.25rem,env(safe-area-inset-right)) max(1.25rem,env(safe-area-inset-bottom)) max(1.25rem,env(safe-area-inset-left));' +
      'overflow:auto;visibility:visible;color:#F1EDE6;font-family:"Instrument Sans",system-ui,-apple-system,"Segoe UI",sans-serif;' +
      'background:radial-gradient(78% 86% at 74% 4%,#2A2219,#0C0B0A 58%,#060505 100%);}' +
    '#ace-gate .gate__card{width:min(34rem,100%);text-align:center;display:flex;flex-direction:column;align-items:center;gap:1.4rem;}' +
    '#ace-gate .gate__mark{width:46px;height:46px;border:1px solid rgba(217,164,65,.5);display:grid;place-items:center;}' +
    '#ace-gate .gate__mark svg{width:22px;height:22px;fill:#D9A441}' +
    '#ace-gate .gate__h{margin:0;font-family:"Archivo Black","Archivo",system-ui,sans-serif;font-weight:400;' +
      'font-size:clamp(1.7rem,5.6vw,2.7rem);line-height:1.12;letter-spacing:-.01em;}' +
    '#ace-gate .gate__h span{display:block}' +
    '#ace-gate .gate__h .gate__ask{margin-top:.55em;color:#D9A441}' +
    '#ace-gate form{width:100%;display:grid;gap:.8rem;margin:0}' +
    '#ace-gate .gate__row{display:flex;gap:.6rem;flex-wrap:wrap}' +
    '#ace-gate input[type=email]{flex:1 1 15rem;min-width:0;padding:.95rem 1rem;font-size:1.05rem;background:rgba(255,255,255,.06);' +
      'color:#F1EDE6;border:1px solid rgba(241,237,230,.34);border-radius:0;outline:none}' +
    '#ace-gate input[type=email]::placeholder{color:#A29C93}' +
    '#ace-gate input[type=email]:focus{border-color:#D9A441}' +
    '#ace-gate input[aria-invalid=true]{border-color:#E8836B}' +
    '#ace-gate button{flex:0 0 auto;padding:.95rem 1.4rem;font:600 .95rem "Archivo",system-ui,sans-serif;letter-spacing:.06em;' +
      'text-transform:uppercase;cursor:pointer;color:#100E0B;background:#D9A441;border:1px solid #D9A441;border-radius:0}' +
    '#ace-gate button:hover,#ace-gate button:focus-visible{background:#EEBE63;border-color:#EEBE63}' +
    '#ace-gate button[disabled]{opacity:.6;cursor:progress}' +
    '#ace-gate .gate__msg{min-height:1.3em;margin:0;font-size:.9rem;color:#E8836B}' +
    '#ace-gate .gate__hp{position:absolute;left:-9999px;width:1px;height:1px;overflow:hidden}' +
    '@media (max-width:520px){#ace-gate button{flex:1 1 100%}}' +
    '@media (prefers-reduced-motion:no-preference){#ace-gate{transition:opacity .35s ease}#ace-gate.gate--out{opacity:0}}';
  (document.head || root).appendChild(css);

  function build() {
    var g = document.createElement('div');
    g.id = 'ace-gate';
    g.setAttribute('role', 'dialog');
    g.setAttribute('aria-modal', 'true');
    g.setAttribute('aria-labelledby', 'ace-gate-h');
    g.innerHTML =
      '<div class="gate__card">' +
        '<span class="gate__mark" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 2.2c-.45 1.7-3.05 4.1-5.25 6C4.85 9.85 3.55 11.5 3.55 13.5c0 2.6 1.9 4.35 4.3 4.35 1.3 0 2.4-.5 3.1-1.5-.12 2.35-.9 4.05-2 5.05h6.1c-1.1-1-1.88-2.7-2-5.05.7 1 1.8 1.5 3.1 1.5 2.4 0 4.3-1.75 4.3-4.35 0-2-1.3-3.65-3.2-5.3-2.2-1.9-4.8-4.3-5.25-6Z"/></svg></span>' +
        '<h2 class="gate__h" id="ace-gate-h">' +
          '<span>2026 is wrapping up</span>' +
          '<span>Time to get ready for the new year</span>' +
          '<span class="gate__ask">Get on the waitlist for 2027</span>' +
        '</h2>' +
        '<form novalidate>' +
          '<div class="gate__row">' +
            '<input type="email" name="email" placeholder="Your email address" autocomplete="email" inputmode="email" aria-label="Email address" aria-describedby="ace-gate-msg" required>' +
            '<button type="submit">Join the waitlist</button>' +
          '</div>' +
          '<div class="gate__hp" aria-hidden="true"><label>Leave this empty<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>' +
          '<p class="gate__msg" id="ace-gate-msg" role="status" aria-live="polite"></p>' +
        '</form>' +
      '</div>';
    return g;
  }

  var gate, inertObserver;

  function lockOthers() {
    var kids = document.body.children;
    for (var i = 0; i < kids.length; i++) if (kids[i] !== gate) kids[i].setAttribute('inert', '');
  }
  function unlock() {
    if (inertObserver) inertObserver.disconnect();
    var kids = document.body.children;
    for (var i = 0; i < kids.length; i++) kids[i].removeAttribute('inert');
    root.classList.remove('gate-locked');
    var done = function () { if (gate && gate.parentNode) gate.parentNode.removeChild(gate); };
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else { gate.classList.add('gate--out'); setTimeout(done, 400); }
  }

  function init() {
    gate = build();
    document.body.appendChild(gate);
    lockOthers();
    // Little Ace and friends add themselves to <body> after load: keep them out of reach while locked.
    if ('MutationObserver' in window) {
      inertObserver = new MutationObserver(function (list) {
        list.forEach(function (m) {
          [].forEach.call(m.addedNodes, function (n) { if (n.nodeType === 1 && n !== gate) n.setAttribute('inert', ''); });
        });
      });
      inertObserver.observe(document.body, { childList: true });
    }

    var form = gate.querySelector('form');
    var input = form.elements.email;
    var hp = form.elements.website;
    var msg = gate.querySelector('.gate__msg');
    var btn = form.querySelector('button');
    var busy = false;

    function say(t) {
      msg.textContent = t || '';
      input.setAttribute('aria-invalid', t ? 'true' : 'false');
    }
    input.addEventListener('input', function () { if (msg.textContent) say(''); });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (busy) return;
      var email = (input.value || '').trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
        say('Use a full email address, like name@company.com.');
        input.focus();
        return;
      }
      // a person never fills the hidden field; a bot usually does. Look like success, send nothing.
      if (hp.value) { remember(true); unlock(); return; }

      if (!WAITLIST_URL) {
        if (window.console) console.warn('[gate] WAITLIST_URL is empty: the email was NOT saved anywhere. Opening for this browser session only.');
        remember(false);
        unlock();
        return;
      }

      busy = true; btn.disabled = true; btn.textContent = 'Sending…'; say('');
      var body = JSON.stringify({
        email: email,
        page: location.pathname.split('/').pop() || 'index.html',
        referrer: document.referrer || '',
        time: new Date().toISOString()
      });
      // text/plain keeps this a "simple" request (no preflight), and Apps Script answers it with CORS headers, so
      // the reply can be READ. The visitor is let in only when the sheet itself says it saved the address; a 403,
      // an outage or a bad deployment shows the error instead of quietly losing the email.
      fetch(WAITLIST_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: body })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (j) {
          if (!j || j.ok !== true) throw new Error('not saved');
          remember(true); unlock();
        })
        .catch(function () {
          busy = false; btn.disabled = false; btn.textContent = 'Join the waitlist';
          say('That did not go through. Please try again in a moment.');
        });
    });

    setTimeout(function () { try { input.focus({ preventScroll: true }); } catch (e) {} }, 60);

    // keep the keyboard inside the dialog
    gate.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      var f = gate.querySelectorAll('input:not([tabindex="-1"]),button:not([disabled])');
      if (!f.length) return;
      var first = f[0], lastEl = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
    });
  }

  if (document.body) init();
  else document.addEventListener('DOMContentLoaded', init);
})();
