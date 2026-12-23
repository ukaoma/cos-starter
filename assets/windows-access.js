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
  // What the HubSpot form can take. It takes the email only today. Once it has the other three fields, write
  // 'email,firstname,windows_pc_owner,windows_claude_plan' here: the panel then asks the first name, sends the two answers
  // and says so. Until then the answers stay in the browser.
  const WINDOWS_FORM_FIELDS = 'email';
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

  // A panel from the right that asks one thing at a time. On a phone it takes the whole screen.
  // Rules inside it carry two classes, so a page's own rules for h2, p, a or li do not reach in.
  // Only .wx-body scrolls, so the title, the close button and the foot stay in reach. On a
  // very low screen the whole panel scrolls under its title.
  const CSS = `
html.wx-on{scrollbar-gutter:stable}
html.wx-on body{overflow:hidden}
.wx-scrim{position:fixed;inset:0;z-index:9000;background:rgba(18,8,4,.42);opacity:0;pointer-events:none;touch-action:none;transition:opacity .22s ease}
.wx-on .wx-scrim{opacity:1;pointer-events:auto}
.wx-sheet,.wx-sheet *{box-sizing:border-box}
.wx-sheet{position:fixed;top:0;right:0;bottom:0;z-index:9001;width:min(470px,100%);height:100vh;height:100dvh;margin:0;display:flex;flex-direction:column;--wx-pad:28px;color-scheme:dark;background:#2a1109;color:#fbeedd;border-left:1px solid rgba(242,154,69,.24);box-shadow:-30px 0 80px rgba(10,4,2,.55);font-family:'DM Sans',system-ui,sans-serif;font-size:1rem;line-height:1.5;text-align:left;transform:translateX(104%);visibility:hidden;transition:transform .32s cubic-bezier(.2,.8,.2,1),visibility 0s .32s}
.wx-on .wx-sheet{transform:none;visibility:visible;transition:transform .32s cubic-bezier(.2,.8,.2,1)}
.wx-sheet [hidden]{display:none!important}
.wx-sheet h2,.wx-sheet h3,.wx-sheet h4,.wx-sheet p,.wx-sheet ol,.wx-sheet ul{margin:0;padding:0}
.wx-sheet h2,.wx-sheet h3{font-family:'Fraunces',Georgia,serif;font-weight:500;letter-spacing:-.01em;text-wrap:balance;color:#fbeedd}
.wx-sheet h2{font-size:1.5rem;line-height:1.2;margin:2px 60px 14px 0}
.wx-sheet h3{font-size:clamp(1.7rem,5vw,2.1rem);line-height:1.12;margin-bottom:10px;outline:none}
.wx-sheet h4{font-family:inherit;font-size:1rem;font-weight:600;color:#fbeedd;margin-bottom:4px}
.wx-sheet a{color:inherit}
.wx-sheet button{font:inherit;cursor:pointer}
.wx-sheet :focus-visible{outline:2px solid #f29a45;outline-offset:2px}
.wx-sheet h3:focus-visible{outline:none}
.wx-sheet .wx-top{flex:none;position:relative;padding:26px var(--wx-pad) 0}
.wx-sheet .wx-count{color:rgba(251,238,221,.72);font-size:.9rem;margin-bottom:4px}
.wx-sheet .wx-track{height:3px;background:rgba(251,238,221,.14);border-radius:2px;overflow:hidden}
.wx-sheet .wx-fill{height:100%;width:25%;background:#f29a45;transition:width .3s ease}
.wx-sheet .wx-x{position:absolute;top:14px;right:14px;width:44px;height:44px;padding:0;border-radius:50%;border:1px solid rgba(251,238,221,.4);background:#2a1109;color:#fbeedd;display:grid;place-items:center}
.wx-sheet .wx-x:hover{border-color:#fbeedd}
.wx-sheet .wx-x svg{width:16px;height:16px}
.wx-sheet .wx-body{flex:1;min-height:0;overflow:auto;overscroll-behavior:contain;padding:30px var(--wx-pad) 28px}
.wx-sheet .wx-lede{color:rgba(251,238,221,.78);max-width:40ch;margin-bottom:22px}
.wx-sheet .wx-pick{display:grid;gap:10px}
.wx-sheet .wx-pick button{display:flex;justify-content:space-between;align-items:center;gap:14px;text-align:left;min-height:60px;padding:12px 18px;border-radius:12px;border:1px solid rgba(251,238,221,.3);background:rgba(251,238,221,.04);color:inherit;font-size:1.04rem;font-weight:500}
.wx-sheet .wx-pick button:hover,.wx-sheet .wx-pick button[aria-pressed=true]{border-color:#f29a45;background:rgba(242,154,69,.1)}
.wx-sheet .wx-pick small{font-size:.86rem;font-weight:400;color:rgba(251,238,221,.72)}
.wx-sheet .wx-note{margin-top:18px;padding:14px 16px;border-radius:12px;background:rgba(242,154,69,.12);border:1px solid rgba(242,154,69,.34);font-size:.95rem}
.wx-sheet .wx-note p+p{margin-top:9px}
.wx-sheet .wx-note .wx-btn{margin-top:12px}
.wx-sheet .wx-note code{font-family:'JetBrains Mono','SF Mono',monospace;font-size:.84em;overflow-wrap:anywhere}
.wx-sheet .wx-btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;min-height:48px;padding:0 20px;border-radius:10px;border:1px solid transparent;font-weight:600;font-size:1rem;text-decoration:none;white-space:nowrap}
.wx-sheet .wx-go{background:#f29a45;color:#2a1206}
.wx-sheet .wx-go:hover{background:#f6b46e}
.wx-sheet .wx-line{border-color:rgba(251,238,221,.55);background:transparent;color:#fbeedd}
.wx-sheet .wx-line:hover{border-color:#fbeedd}
.wx-sheet .wx-btn:disabled{opacity:.6;cursor:default}
.wx-sheet .wx-form .wx-btn{width:100%;margin-top:18px}
.wx-sheet .wx-field{display:block}
.wx-sheet .wx-field+.wx-field{margin-top:14px}
.wx-sheet .wx-field span{display:block;font-size:.88rem;font-weight:600;margin-bottom:6px}
.wx-sheet .wx-field input{width:100%;min-height:48px;padding:0 14px;border-radius:10px;border:1.5px solid rgba(251,238,221,.42);background:#1c0b05;color:#fbeedd;font:inherit;font-size:1rem}
.wx-sheet .wx-field input::placeholder{color:rgba(251,238,221,.6);opacity:1}
.wx-sheet .wx-field input[aria-invalid=true]{border-color:#ff9a6b}
.wx-sheet .wx-say{color:#ffb48f;margin-top:12px}
.wx-sheet .wx-say:empty{margin:0}
.wx-sheet .wx-small{color:rgba(251,238,221,.72);font-size:.92rem;margin-top:12px}
.wx-sheet .wx-small a{text-decoration:underline;text-underline-offset:3px}
.wx-sheet .wx-back{background:none;border:0;color:rgba(251,238,221,.8);padding:10px 0;min-height:44px;min-width:44px;text-align:left;text-decoration:underline;text-underline-offset:3px;margin-top:14px}
.wx-sheet .wx-steps{list-style:none;margin-top:22px;counter-reset:wx}
.wx-sheet .wx-steps li{counter-increment:wx;display:grid;grid-template-columns:34px minmax(0,1fr);gap:4px 12px;padding:16px 0;border-top:1px solid rgba(251,238,221,.16)}
.wx-sheet .wx-steps li::before{content:counter(wx);font-family:'Fraunces',Georgia,serif;font-size:1.5rem;line-height:1;color:#f29a45;grid-row:span 3}
.wx-sheet .wx-steps b{font-weight:600}
.wx-sheet .wx-steps p{color:rgba(251,238,221,.76);font-size:.95rem}
.wx-sheet .wx-steps .wx-btn{justify-self:start;margin-top:8px}
.wx-sheet .wx-foot{flex:none;max-height:46%;overflow:auto;overscroll-behavior:contain;padding:14px var(--wx-pad) 16px;border-top:1px solid rgba(251,238,221,.14);font-size:.92rem;color:rgba(251,238,221,.76)}
.wx-sheet .wx-foot summary{cursor:pointer;min-height:44px;display:flex;align-items:center;text-decoration:underline;text-underline-offset:3px;color:#fbeedd;list-style:none}
.wx-sheet .wx-foot summary::-webkit-details-marker{display:none}
.wx-sheet .wx-foot h4{margin-top:12px}
.wx-sheet .wx-note h4{margin-top:0}
.wx-sheet .wx-foot ul{list-style:none;columns:2;column-gap:18px}
.wx-sheet .wx-foot li{padding:3px 0;break-inside:avoid}
.wx-open{display:inline-flex;align-items:center;gap:9px;height:44px;padding:0 18px;border-radius:10px;border:1px solid rgba(255,240,224,.55);color:#fff2e2;font:600 15px 'DM Sans',sans-serif;text-decoration:none;background:transparent;cursor:pointer}
.wx-open:hover{border-color:#fff2e2}
.wx-win{width:15px;height:15px;flex:none}
@media (max-width:760px){
.wx-sheet{--wx-pad:20px;border-left:0}
.wx-sheet .wx-top{padding-top:18px}
.wx-sheet .wx-x{top:10px;right:10px}
.wx-sheet .wx-body{padding-top:24px}
}
@media (max-height:560px){
.wx-sheet{overflow:auto}
.wx-sheet .wx-top{position:sticky;top:0;z-index:2;background:#2a1109}
.wx-sheet .wx-body,.wx-sheet .wx-foot{flex:none;max-height:none;overflow:visible}
}
@media (prefers-reduced-motion:reduce){.wx-sheet,.wx-scrim,.wx-sheet .wx-fill{transition:none!important}}
`;

  const HTML = `
<div class="wx-scrim" data-wx-scrim></div>
<div class="wx-sheet" role="dialog" aria-modal="true" aria-labelledby="wx-title" tabindex="-1" data-wx-sheet>
  <div class="wx-top">
    <h2 id="wx-title">COS for Windows</h2>
    <button class="wx-x" type="button" aria-label="Close" data-wx-x><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>
    <p class="wx-count" data-wx-count>Question 1 of 3</p>
    <div class="wx-track"><div class="wx-fill" data-wx-fill></div></div>
  </div>
  <div class="wx-body" data-wx-body>
    <div data-wx-q="1">
      <p class="wx-lede">This is an early test build of COS for Windows 11 on an Intel or AMD PC. You get a package file and a step-by-step guide, not an installer.</p>
      <h3 tabindex="-1">Whose PC is this?</h3>
      <p class="wx-lede">COS reads files on the PC it runs on, so it matters who owns them.</p>
      <div class="wx-pick">
        <button type="button" data-wx-owner="mine">It is mine <small>Home or personal</small></button>
        <button type="button" data-wx-owner="work">My employer's <small>A work laptop</small></button>
      </div>
      <div class="wx-note" data-wx-work hidden>
        <p>Ask IT before you install anything. In this build Claude can read files and search the web, and a page it reads could try to make it send a file somewhere.</p>
        <button class="wx-btn wx-line" type="button" data-wx-ok>I have the OK, go on</button>
      </div>
    </div>
    <div data-wx-q="2" hidden>
      <h3 tabindex="-1">Do you have a paid Claude plan?</h3>
      <p class="wx-lede">This build answers through Claude on your own PC. It does not come with a plan.</p>
      <div class="wx-pick">
        <button type="button" data-wx-plan="yes">Yes <small>Pro, Max, Team or Enterprise</small></button>
        <button type="button" data-wx-plan="no">Not yet <small>You can still get the file</small></button>
      </div>
      <button class="wx-back" type="button" data-wx-back>Back</button>
    </div>
    <div data-wx-q="3" hidden>
      <h3 tabindex="-1">Where should we send new builds?</h3>
      <p class="wx-lede">It is early. We will write when a better Windows build is out.</p>
      <form class="wx-form" novalidate data-wx-form>
        <label class="wx-field" data-wx-named hidden><span>First name</span><input type="text" name="firstname" autocomplete="given-name" maxlength="80" data-wx-first></label>
        <label class="wx-field"><span>Email address</span><input type="email" name="email" autocomplete="email" maxlength="254" required placeholder="you@example.com" aria-describedby="wx-say wx-small" data-wx-email></label>
        <button class="wx-btn wx-go" type="submit" data-wx-submit>Unlock the download</button>
      </form>
      <div role="status"><p class="wx-say" id="wx-say" data-wx-say></p></div>
      <p class="wx-small" id="wx-small"><span data-wx-record>We record your email to unlock the download and to write to you about new Windows builds. Your answers stay in your browser.</span> <a href="/privacy/">Privacy policy</a></p>
      <button class="wx-back" type="button" data-wx-back>Back</button>
    </div>
    <div data-wx-q="4" hidden>
      <h3 tabindex="-1">Your download is ready.</h3>
      <p class="wx-lede">Three steps, in order. About 20 minutes in all.</p>
      <p class="wx-say" data-wx-local></p>
      <p class="wx-lede" data-wx-noplan hidden>COS cannot answer until you have a paid Claude plan. The free plan does not work.</p>
      <div data-wx-slot></div>
      <ol class="wx-steps">
        <li><b>Install Node.js</b><p>The free program COS runs on.</p><a class="wx-btn wx-line" rel="noopener" data-wx-node>Get the Node.js installer</a></li>
        <li><b>Download COS</b><p>One file, 9.4 MB.</p><a class="wx-btn wx-go" data-wx-download>Download COS for Windows</a></li>
        <li><b>Follow the guide</b><p>It gives you each line to paste into PowerShell.</p><a class="wx-btn wx-line" target="_blank" rel="noopener" data-wx-guide>Open the tester guide</a></li>
      </ol>
    </div>
  </div>
  <div class="wx-foot">
    <p>Today: COS chat in your browser. Meetings, voice, tasks and phone are still Mac only.</p>
    <details data-wx-more>
      <summary data-wx-summary>What works, what does not, and the risks</summary>
      <h4>What works today</h4>
      <p>You chat with COS in your browser, through Claude on your own PC. You need a paid Claude plan.</p>
      <h4>Does not work yet</h4>
      <ul><li>Your AI sessions</li><li>Tasks and routines</li><li>Meetings</li><li>Voice</li><li>Pictures, PDFs and videos</li><li>Phone access</li><li>Glasses</li><li>Notifications</li><li>Automatic updates</li></ul>
      <div class="wx-note" data-wx-care>
        <h4>Before you install</h4>
        <p>Expect faults. When we wrote this, it had not been tried with a real Claude account.</p>
        <p>In this build Claude may read files and search the web, and COS does not let it run commands or change files, unless you set <code>COS_CLAUDE_TRUST_MODE</code>.</p>
        <p>Something Claude reads on the web can carry hidden instructions that try to make it read a file and send it somewhere. Do not use this build on a PC with files you could not afford to leak.</p>
        <p>On a work laptop, ask IT before you install anything.</p>
      </div>
    </details>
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
  const node = part('node'), download = part('download'), guide = part('guide'), first = part('first');
  const UNLOCK = submit.textContent;

  const takes = name => WINDOWS_FORM_FIELDS.split(',').includes(name);
  const answers = { windows_pc_owner: '', windows_claude_plan: '' };
  part('named').hidden = !takes('firstname');
  if (Object.keys(answers).every(takes)) part('record').textContent = 'We record your answers and your email to unlock the download and to write to you about new Windows builds.';

  // One question at a time. 4 is the unlocked page with the three steps.
  const pages = [...overlay.querySelectorAll('[data-wx-q]')];
  let at = 1;
  const start = () => at === 3 ? (takes('firstname') ? first : email) : pages[at - 1].querySelector('h3');
  function turnTo(number) {
    at = number;
    pages.forEach((page, index) => { page.hidden = index !== at - 1; });
    part('count').textContent = at < 4 ? 'Question ' + at + ' of 3' : 'Unlocked';
    part('fill').style.width = at * 25 + '%';
    sheet.scrollTop = part('body').scrollTop = 0;
  }
  function go(number) {
    turnTo(number);
    start().focus({ preventScroll: true });
  }
  function choose(button, name, value) {
    answers[name] = value;
    for (const other of button.closest('.wx-pick').querySelectorAll('button')) other.setAttribute('aria-pressed', String(other === button));
  }
  for (const button of overlay.querySelectorAll('[data-wx-owner]')) button.addEventListener('click', () => {
    const work = button.getAttribute('data-wx-owner') === 'work';
    choose(button, 'windows_pc_owner', work ? 'work' : 'mine');
    part('work').hidden = !work;
    if (work) part('ok').focus();
    else go(2);
  });
  part('ok').addEventListener('click', () => go(2));
  for (const button of overlay.querySelectorAll('[data-wx-plan]')) button.addEventListener('click', () => {
    const plan = button.getAttribute('data-wx-plan');
    choose(button, 'windows_claude_plan', plan);
    part('noplan').hidden = plan !== 'no';
    go(3);
  });
  for (const button of overlay.querySelectorAll('[data-wx-back]')) button.addEventListener('click', () => { if (!submit.disabled) go(at - 1); });

  // Same request as the custom pet pack gate in pet-builder.js.
  async function submitLead(values) {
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
          fields: Object.entries(values).filter(([name, value]) => value && takes(name)).map(([name, value]) => ({ name, value })),
          context: { pageUri: page.href, pageName: 'gotcos.com · COS Control · Windows test build' },
        }),
      });
      if (!response.ok) throw new Error('Email submission failed.');
    } finally {
      clearTimeout(timer);
    }
  }

  // The last page, with the steps. A returning visitor starts here.
  function unlock() {
    // The panel links to the files only now. Anyone who reads this script can see the addresses.
    node.href = WINDOWS_NODE_URL;
    download.href = preview ? HASH : WINDOWS_TEST_BUILD_URL;
    guide.href = WINDOWS_GUIDE_URL;
    part('local').textContent = preview ? 'Local preview. Nothing was sent, and the download goes nowhere.' : '';
    // One copy of the warnings: in the foot for everybody, and above the install steps from here on.
    part('slot').append(part('care'));
    part('summary').textContent = 'What works and what does not';
    turnTo(4);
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
      await submitLead({ email: address, firstname: first.value.trim(), ...answers });
    } catch {
      sent = false;
    }
    email.readOnly = submit.disabled = false;
    submit.textContent = UNLOCK;
    if (sent) {
      email.value = first.value = '';
      remember();
      unlock();
      if (!preview) window.gtag?.('event', 'windows_access_lead');
    } else {
      say.textContent = 'That did not go through. Check the address and try again.';
    }
    // The visitor may have closed the panel while it was sending. Then the cursor stays where they put it.
    if (isOpen()) (sent ? start() : email).focus();
  });
  if (!preview) download.addEventListener('click', () => { window.gtag?.('event', 'windows_test_build_download'); });

  // Opening and closing. The address in the bar says #windows-access while the panel is open, so a reload or a
  // copied link opens it again. replaceState does not scroll the page.
  let opener = null;
  const isOpen = () => root.classList.contains('wx-on');
  function open(from) {
    if (isOpen()) return;
    opener = from;
    root.classList.add('wx-on');
    turnTo(at);
    if (location.hash !== HASH) history.replaceState(null, '', HASH);
    start().focus({ preventScroll: true });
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
    const stops = [...sheet.querySelectorAll('a[href], button, input, summary')].filter(el => !el.disabled && !el.closest('[hidden]'));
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
