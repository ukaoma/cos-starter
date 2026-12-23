(() => {
  'use strict';

  // The sign-up for the Windows test build, on every page that loads this file (the homepage and /control/).
  // It makes its own dialog and its own styles, so no page carries a copy. Every class and id it adds starts with wx-.

  // The form is the one the custom pet pack posts to; the page name tells the two apart.
  // While a value still starts with SET_, visitors see no button and nothing can be submitted.
  const WINDOWS_ACCESS_FORM_ID = 'c5439911-36e3-4063-ae21-0e0ab792f7a3';
  const WINDOWS_TEST_BUILD_URL = 'https://github.com/ukaoma/cos-starter/releases/download/windows-test-2026-12-22/glasses-server-7.0.198-dev-52ca16557e60.tgz';
  const WINDOWS_GUIDE_URL = '/control/windows/';
  // The same Node.js installer the guide names in its first step.
  const WINDOWS_NODE_URL = 'https://nodejs.org/dist/v22.24.0/node-v22.24.0-x64.msi';
  const HASH = '#windows-access';
  const UNLOCKED_KEY = 'cos_windows_access';

  const ready = [WINDOWS_ACCESS_FORM_ID, WINDOWS_TEST_BUILD_URL, WINDOWS_GUIDE_URL]
    .every(value => !value.startsWith('SET_'));
  // On a local address the form never posts. ?preview=windows-gate shows it,
  // ?preview=windows-gate-fail shows what a visitor sees when HubSpot does not accept.
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const flag = local ? new URLSearchParams(location.search).get('preview') : null;
  const preview = flag === 'windows-gate' || flag === 'windows-gate-fail';
  if (local ? !preview : !ready) return;

  // Rules inside the sheet carry two classes, so a page's own rules for h2, p, a or li do not reach in.
  // The close button stays in reach while the sheet scrolls: .wx-bar is the sheet's top space, it sticks, and the button
  // hangs in it. The sheet has no top padding of its own, so every browser sticks the bar at the same place.
  const CSS = `
html.wx-on{scrollbar-gutter:stable}
html.wx-on body{overflow:hidden}
.wx-scrim{position:fixed;inset:0;z-index:9000;background:rgba(18,8,4,.62);opacity:0;pointer-events:none;touch-action:none;transition:opacity .22s ease}
.wx-on .wx-scrim{opacity:1;pointer-events:auto}
.wx-sheet,.wx-sheet *{box-sizing:border-box}
.wx-sheet{position:fixed;left:50%;bottom:0;z-index:9001;width:min(1060px,100%);max-width:none;max-height:92vh;max-height:92dvh;overflow:auto;overscroll-behavior:contain;margin:0;--wx-pad:clamp(22px,5vw,60px);--wx-top:44px;padding:0 var(--wx-pad) 40px;color-scheme:light;background:#f3ede1;color:#281b11;border-radius:22px 22px 0 0;box-shadow:0 -24px 80px rgba(10,4,2,.5);font-family:'DM Sans',-apple-system,sans-serif;font-size:16px;line-height:1.5;-webkit-font-smoothing:antialiased;visibility:hidden;transform:translate(-50%,104%);transition:transform .34s cubic-bezier(.2,.8,.2,1),visibility 0s .34s}
.wx-on .wx-sheet{transform:translate(-50%,0);visibility:visible;transition:transform .34s cubic-bezier(.2,.8,.2,1)}
.wx-sheet [hidden]{display:none!important}
.wx-sheet h2,.wx-sheet h3,.wx-sheet p,.wx-sheet ol,.wx-sheet ul{margin:0;padding:0}
.wx-sheet h2,.wx-sheet h3{font-family:'Fraunces',Georgia,serif;font-weight:500;letter-spacing:-.01em;text-wrap:balance;color:#281b11}
.wx-sheet h2{font-size:clamp(1.9rem,3.6vw,2.7rem);line-height:1.08;max-width:15ch;margin-bottom:10px}
.wx-sheet a{color:inherit}
.wx-sheet button{font:inherit;cursor:pointer}
.wx-sheet :focus-visible{outline:2px solid #f29a45;outline-offset:2px}
.wx-sheet .wx-bar{position:sticky;top:0;height:var(--wx-top);z-index:2;pointer-events:none}
.wx-sheet .wx-x{position:absolute;top:14px;right:calc(14px - var(--wx-pad));pointer-events:auto;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid rgba(40,27,17,.3);background:#f3ede1;color:rgba(40,27,17,.78);display:grid;place-items:center}
.wx-sheet .wx-x:hover,.wx-sheet .wx-x:focus-visible{color:#281b11;border-color:rgba(40,27,17,.6)}
.wx-sheet .wx-x svg{width:16px;height:16px}
.wx-sheet .wx-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:0 20px;border-radius:10px;border:1px solid transparent;font-weight:600;font-size:1rem;text-decoration:none;white-space:nowrap}
.wx-sheet .wx-go{background:#f29a45;color:#2a1206}
.wx-sheet .wx-go:hover{background:#f6b46e}
.wx-sheet .wx-line{border-color:currentColor;background:transparent}
.wx-sheet .wx-btn:disabled{opacity:.6;cursor:default}
.wx-sheet .wx-grid{display:grid;grid-template-columns:minmax(0,1.5fr) minmax(0,1fr);gap:clamp(28px,5vw,64px);align-items:start}
.wx-sheet .wx-lede{color:rgba(40,27,17,.74);max-width:46ch;margin-bottom:26px}
.wx-sheet .wx-rows{list-style:none;position:relative}
.wx-sheet .wx-rows::before{content:"";position:absolute;left:67px;top:10px;bottom:22px;width:1px;background:rgba(40,27,17,.2)}
.wx-sheet .wx-rows li{display:grid;grid-template-columns:52px 31px minmax(0,1fr);align-items:start;padding:0 0 22px;position:relative}
.wx-sheet .wx-rows li:last-child{padding-bottom:0}
.wx-sheet .wx-min{font-variant-numeric:tabular-nums;font-size:.86rem;color:rgba(40,27,17,.62);padding-top:3px;text-align:right}
.wx-sheet .wx-dot{width:11px;height:11px;border-radius:50%;background:#f3ede1;border:1.5px solid rgba(40,27,17,.45);margin:6px auto 0;position:relative;z-index:1}
.wx-sheet .wx-now .wx-dot{background:#f29a45;border-color:#b8631d;box-shadow:0 0 0 5px rgba(242,154,69,.22)}
.wx-sheet .wx-done .wx-dot{background:#281b11;border-color:#281b11}
.wx-sheet .wx-later .wx-step{opacity:.62}
.wx-sheet .wx-step b{display:block;font-weight:600;font-size:1.04rem}
.wx-sheet .wx-step p{color:rgba(40,27,17,.72);font-size:.95rem;margin-top:2px;max-width:44ch}
.wx-sheet .wx-step .wx-say{color:#8f3d14;margin-top:10px}
.wx-sheet .wx-step .wx-say:empty{margin:0}
.wx-sheet .wx-step .wx-small{color:rgba(40,27,17,.66);margin-top:10px}
.wx-sheet .wx-small a{text-decoration:underline;text-underline-offset:3px}
.wx-sheet .wx-form{display:flex;flex-wrap:wrap;gap:10px;margin-top:12px;align-items:flex-end}
.wx-sheet .wx-form .wx-btn{min-width:12em}
.wx-sheet .wx-field{display:block;flex:1 1 240px}
.wx-sheet .wx-field span{display:block;font-size:.86rem;font-weight:600;margin-bottom:6px}
.wx-sheet .wx-field input{width:100%;min-height:48px;padding:0 14px;border-radius:10px;border:1.5px solid rgba(40,27,17,.34);background:#fffaf2;color:#281b11;font:inherit;font-size:1rem}
.wx-sheet .wx-field input::placeholder{color:rgba(40,27,17,.62);opacity:1}
.wx-sheet .wx-field input[aria-invalid=true]{border-color:#c2410c}
.wx-sheet .wx-act{margin-top:10px}
.wx-sheet .wx-side{border-left:1px solid rgba(40,27,17,.16);padding-left:clamp(20px,3vw,36px);padding-top:6px}
.wx-sheet .wx-side h3{font-size:1.2rem;margin-bottom:8px}
.wx-sheet .wx-side p,.wx-sheet .wx-side ul{font-size:.95rem;color:rgba(40,27,17,.78)}
.wx-sheet .wx-side p+p{margin-top:8px}
.wx-sheet .wx-side p+h3,.wx-sheet .wx-side ul+h3{margin-top:24px}
.wx-sheet .wx-side code{font-family:'JetBrains Mono','SF Mono',monospace;font-size:.84em;overflow-wrap:anywhere}
.wx-sheet .wx-side ul{list-style:none;columns:2;column-gap:18px}
.wx-sheet .wx-side li{padding:3px 0;break-inside:avoid}
.wx-sheet .wx-care{margin-top:24px;padding-top:18px;border-top:1px solid rgba(40,27,17,.16)}
.wx-open{display:inline-flex;align-items:center;gap:9px;height:44px;padding:0 18px;border-radius:10px;border:1px solid rgba(255,240,224,.55);color:#fff2e2;font:600 15px 'DM Sans',sans-serif;text-decoration:none;background:transparent;cursor:pointer}
.wx-open:hover{border-color:#fff2e2}
.wx-win{width:15px;height:15px;flex:none}
@media (max-width:760px){
.wx-sheet{max-height:94vh;max-height:94dvh;--wx-pad:20px;--wx-top:54px;padding-bottom:28px;border-radius:18px 18px 0 0}
.wx-sheet .wx-grid{grid-template-columns:1fr}
.wx-sheet .wx-side{border-left:0;padding-left:0;border-top:1px solid rgba(40,27,17,.16);padding-top:22px}
.wx-sheet .wx-rows li{grid-template-columns:44px 27px minmax(0,1fr)}
.wx-sheet .wx-rows::before{left:57px}
}
@media (prefers-reduced-motion:reduce){.wx-sheet,.wx-scrim{transition:none!important}}
`;

  const HTML = `
<div class="wx-scrim" data-wx-scrim></div>
<div class="wx-sheet" role="dialog" aria-modal="true" aria-labelledby="wx-title" tabindex="-1" data-wx-sheet>
  <div class="wx-bar"><button class="wx-x" type="button" aria-label="Close" data-wx-x><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button></div>
  <div class="wx-grid">
    <div>
      <h2 id="wx-title">COS for Windows, in about twenty minutes.</h2>
      <p class="wx-lede">This is an early test build of COS for Windows 11 on an Intel or AMD PC. You get a package file and a step-by-step guide, not an installer. The guide shows each line to copy into PowerShell.</p>
      <ol class="wx-rows">
        <li class="wx-now" data-wx-row>
          <span class="wx-min">Now</span><span class="wx-dot"></span>
          <div class="wx-step">
            <b data-wx-pre>Leave your email</b><b data-wx-post hidden>Your download is ready</b>
            <form class="wx-form" novalidate data-wx-form data-wx-pre>
              <label class="wx-field"><span>Email address</span><input type="email" name="email" autocomplete="email" maxlength="254" required placeholder="you@example.com" aria-describedby="wx-say wx-small" data-wx-email></label>
              <button class="wx-btn wx-go" type="submit" data-wx-submit>Unlock the download</button>
            </form>
            <div role="status"><p data-wx-post hidden>Do the next three in order.</p><p class="wx-say" id="wx-say" data-wx-say></p></div>
            <p class="wx-small" id="wx-small" data-wx-pre>We record your email to unlock the download. <a href="/privacy/">Privacy policy</a></p>
          </div>
        </li>
        <li class="wx-later" data-wx-row>
          <span class="wx-min">5 min</span><span class="wx-dot"></span>
          <div class="wx-step"><b>Install Node.js</b><p>The free program COS runs on. One installer, default choices.</p>
            <div class="wx-act" data-wx-post hidden><a class="wx-btn wx-line" rel="noopener" data-wx-node>Get the Node.js installer</a></div></div>
        </li>
        <li class="wx-later" data-wx-row>
          <span class="wx-min">1 min</span><span class="wx-dot"></span>
          <div class="wx-step"><b>Download COS</b><p>One file, 9.4 MB.</p>
            <div class="wx-act" data-wx-post hidden><a class="wx-btn wx-go" data-wx-download>Download COS for Windows</a></div></div>
        </li>
        <li class="wx-later" data-wx-row>
          <span class="wx-min">12 min</span><span class="wx-dot"></span>
          <div class="wx-step"><b>Follow the guide</b><p>Open PowerShell and paste the lines the guide gives you, one at a time.</p>
            <div class="wx-act" data-wx-post hidden><a class="wx-btn wx-line" target="_blank" rel="noopener" data-wx-guide>Open the tester guide</a></div></div>
        </li>
        <li class="wx-later" data-wx-row>
          <span class="wx-min">Then</span><span class="wx-dot"></span>
          <div class="wx-step"><b>Ask COS your first question</b><p>In your browser, on your own PC.</p></div>
        </li>
      </ol>
    </div>
    <div class="wx-side">
      <h3>What works today</h3>
      <p>You chat with COS in your browser, through Claude on your own PC. You need a paid Claude plan.</p>
      <p>Expect faults. When we wrote this, it had not been tried with a real Claude account.</p>
      <h3>Does not work yet</h3>
      <ul><li>Your AI sessions</li><li>Tasks and routines</li><li>Meetings</li><li>Voice</li><li>Pictures, PDFs and videos</li><li>Phone access</li><li>Glasses</li><li>Notifications</li><li>Automatic updates</li></ul>
      <div class="wx-care">
        <h3>Before you install</h3>
        <p>In this build Claude may read files and search the web, and COS does not let it run commands or change files, unless you set <code>COS_CLAUDE_TRUST_MODE</code>.</p>
        <p>Something Claude reads on the web can carry hidden instructions that try to make it read a file and send it somewhere. Do not use this build on a PC with files you could not afford to leak.</p>
        <p>On a work laptop, ask IT before you install anything.</p>
      </div>
    </div>
  </div>
</div>
`;

  const root = document.documentElement;
  const style = document.createElement('style');
  style.textContent = CSS;
  document.head.append(style);
  const overlay = document.createElement('div');
  overlay.innerHTML = HTML;
  document.body.append(overlay);

  const part = name => overlay.querySelector('[data-wx-' + name + ']');
  const sheet = part('sheet'), form = part('form'), email = part('email'), submit = part('submit'), say = part('say');
  const node = part('node'), download = part('download'), guide = part('guide');
  const UNLOCK = submit.textContent;

  // Same request as the custom pet pack gate in pet-builder.js.
  async function submitLead(address) {
    if (preview) {
      if (flag === 'windows-gate-fail') throw new Error('Preview of a refused email.');
      return;
    }
    // The page the visitor signed up on, so the homepage and /control/ can be told apart in HubSpot. Path only, never the query.
    const page = new URL('https://www.gotcos.com' + (location.pathname === '/' ? '/' : '/control/') + '#windows-access');
    const query = new URLSearchParams(location.search);
    for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']) {
      const value = query.get(key);
      if (value) page.searchParams.set(key, value);
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const response = await fetch('https://api.hsforms.com/submissions/v3/integration/submit/2474026/' + WINDOWS_ACCESS_FORM_ID, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          fields: [{ name: 'email', value: address }],
          context: { pageUri: page.href, pageName: 'gotcos.com · COS Control · Windows test build' },
        }),
      });
      if (!response.ok) throw new Error('Email submission failed.');
    } finally {
      clearTimeout(timer);
    }
  }

  // The steps take the form's place, and the second row lights up. A returning visitor starts here.
  let unlocked = false;
  function unlock() {
    unlocked = true;
    // The sheet links to the files only now. Anyone who reads this script can see the addresses.
    node.href = WINDOWS_NODE_URL;
    download.href = preview ? HASH : WINDOWS_TEST_BUILD_URL;
    guide.href = WINDOWS_GUIDE_URL;
    for (const el of overlay.querySelectorAll('[data-wx-pre]')) el.hidden = true;
    for (const el of overlay.querySelectorAll('[data-wx-post]')) el.hidden = false;
    overlay.querySelectorAll('[data-wx-row]').forEach((row, i) => { row.className = ['wx-done', 'wx-now', '', '', 'wx-later'][i]; });
    say.textContent = preview ? 'Local preview. Nothing was sent, and the download goes nowhere.' : '';
  }
  // A browser may refuse storage. Then the visitor gives the email again next time.
  function remember() {
    try { localStorage.setItem(UNLOCKED_KEY, '1'); } catch { /* not kept */ }
  }
  function remembered() {
    try { return localStorage.getItem(UNLOCKED_KEY) === '1'; } catch { return false; }
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (submit.disabled) return;
    const address = email.value.trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(address)) {
      email.setAttribute('aria-invalid', 'true');
      say.textContent = 'That does not look like an email address. Check it and try again.';
      email.focus();
      return;
    }
    email.removeAttribute('aria-invalid');
    say.textContent = '';
    email.readOnly = submit.disabled = true;
    submit.textContent = 'Sending';
    let sent = true;
    try {
      await submitLead(address);
    } catch {
      sent = false;
    }
    email.readOnly = submit.disabled = false;
    submit.textContent = UNLOCK;
    if (sent) {
      email.value = '';
      remember();
      unlock();
      if (!preview) window.gtag?.('event', 'windows_access_lead');
    } else {
      say.textContent = 'That did not go through. Check the address and try again.';
    }
    // The visitor may have closed the sheet while it was sending. Then the cursor stays where they put it.
    if (isOpen()) (sent ? node : email).focus();
  });
  if (!preview) download.addEventListener('click', () => { window.gtag?.('event', 'windows_test_build_download'); });

  // Opening and closing. The address in the bar says #windows-access while the sheet is open, so a reload or a
  // copied link opens it again. replaceState does not scroll the page.
  let opener = null;
  const isOpen = () => root.classList.contains('wx-on');
  function open(from) {
    if (isOpen()) return;
    opener = from;
    root.classList.add('wx-on');
    sheet.scrollTop = 0;
    if (location.hash !== HASH) history.replaceState(null, '', HASH);
    (unlocked ? node : email).focus({ preventScroll: true });
  }
  function close() {
    root.classList.remove('wx-on');
    if (location.hash === HASH) history.replaceState(null, '', location.pathname + location.search);
    if (opener) opener.focus({ preventScroll: true });
    else document.activeElement?.blur();
  }
  part('x').addEventListener('click', close);
  // The second click of a double click on a button lands on the dimmed page. It is not a wish to close.
  part('scrim').addEventListener('click', event => { if (event.detail < 2) close(); });

  document.addEventListener('keydown', event => {
    if (!isOpen()) return;
    if (event.key === 'Escape') close();
    if (event.key !== 'Tab') return;
    const stops = [...sheet.querySelectorAll('a[href], button, input')].filter(el => !el.disabled && !el.closest('[hidden]'));
    const at = stops.indexOf(document.activeElement);
    if (event.shiftKey ? at > 0 : at >= 0 && at < stops.length - 1) return;
    event.preventDefault();
    stops[event.shiftKey ? stops.length - 1 : 0].focus();
  });

  // Any button marked data-windows-jump and any link to #windows-access, on this page or on /control/.
  document.addEventListener('click', event => {
    if (event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const link = event.target.closest?.('[data-windows-jump], a[href$="' + HASH + '"]');
    if (!link) return;
    event.preventDefault();
    if (isOpen()) return; // the preview's download button, which goes nowhere
    open(link);
    if (!preview) window.gtag?.('event', 'windows_access_jump');
  });
  // The buttons stay hidden until the sign-up can be used.
  for (const jump of document.querySelectorAll('[data-windows-jump]')) jump.hidden = false;

  if (flag !== 'windows-gate-fail' && remembered()) unlock();
  function arrive() {
    if (location.hash === HASH) open(null);
  }
  arrive();
  window.addEventListener('hashchange', arrive);
})();
