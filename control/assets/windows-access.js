(() => {
  'use strict';

  const access = document.querySelector('#windows-access');
  if (!access) return;

  // The form is the one the custom pet pack posts to; the page name tells the two apart.
  // The download address is set when the package file exists. While a value still starts
  // with SET_, the form stays hidden for visitors and nothing can be submitted.
  const WINDOWS_ACCESS_FORM_ID = 'c5439911-36e3-4063-ae21-0e0ab792f7a3';
  const WINDOWS_TEST_BUILD_URL = 'https://github.com/ukaoma/cos-starter/releases/download/windows-test-2026-12-22/glasses-server-7.0.198-dev-52ca16557e60.tgz';
  const WINDOWS_GUIDE_URL = '/control/windows/';
  // The same Node.js installer the guide names in its first step.
  const WINDOWS_NODE_URL = 'https://nodejs.org/dist/v22.24.0/node-v22.24.0-x64.msi';

  const ready = [WINDOWS_ACCESS_FORM_ID, WINDOWS_TEST_BUILD_URL, WINDOWS_GUIDE_URL]
    .every(value => !value.startsWith('SET_'));
  // On a local address the form never posts. ?preview=windows-gate shows it,
  // ?preview=windows-gate-fail shows what a visitor sees when HubSpot does not accept.
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const flag = local ? new URLSearchParams(location.search).get('preview') : null;
  const preview = flag === 'windows-gate' || flag === 'windows-gate-fail';
  if (local ? !preview : !ready) return;

  const gate = access.querySelector('[data-windows-gate]');
  const email = gate.elements.email;
  const unlock = gate.querySelector('[type="submit"]');
  const links = access.querySelector('[data-windows-links]');
  const download = access.querySelector('[data-windows-download]');
  const guide = access.querySelector('[data-windows-guide]');
  const node = access.querySelector('[data-windows-node]');
  const status = access.querySelector('[data-windows-status]');

  // Same request as the custom pet pack gate in pet-builder.js.
  async function submitLead(address) {
    if (preview) {
      if (flag === 'windows-gate-fail') throw new Error('Preview of a refused email.');
      return;
    }
    const page = new URL('https://www.gotcos.com/control/#windows-access');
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

  gate.addEventListener('submit', async event => {
    event.preventDefault();
    if (unlock.disabled) return;
    const address = email.value.trim();
    email.disabled = unlock.disabled = true;
    status.textContent = 'Submitting email…';
    try {
      await submitLead(address);
    } catch {
      email.disabled = unlock.disabled = false;
      status.textContent = 'We couldn’t confirm your email. Check the address and try again.';
      return;
    }
    email.value = '';
    // The page links to the files only now. Anyone who reads this script can see the addresses.
    download.href = preview ? '#windows-access' : WINDOWS_TEST_BUILD_URL;
    guide.href = WINDOWS_GUIDE_URL;
    node.href = WINDOWS_NODE_URL;
    gate.hidden = true;
    links.hidden = false;
    status.textContent = preview
      ? 'Local preview. Nothing was sent, and the download goes nowhere.'
      : 'Your download is ready. Do the three steps in order.';
    if (!preview) window.gtag?.('event', 'windows_access_lead');
    node.focus({ preventScroll: true });
  });
  if (!preview) download.addEventListener('click', () => { window.gtag?.('event', 'windows_test_build_download'); });

  // Open the fold-out and bring the email field to the middle of the screen, lit up.
  // The fold-out is taller than a screen, so scrolling to its own middle would miss the field.
  // After the email, the three steps take the field's place.
  // Pictures and scripts above the form keep arriving after the jump and push it down the page.
  // Hold it in the middle until the visitor moves the page themselves, or for 8 seconds.
  const MOVES = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
  let letGo = null;
  function hold(target) {
    letGo?.();
    if (typeof ResizeObserver !== 'function') return;
    const watch = new ResizeObserver(() => target.scrollIntoView({ block: 'center', behavior: 'instant' }));
    const timer = setTimeout(() => letGo?.(), 8000);
    letGo = () => {
      watch.disconnect();
      clearTimeout(timer);
      for (const kind of MOVES) window.removeEventListener(kind, letGo);
      letGo = null;
    };
    for (const kind of MOVES) window.addEventListener(kind, letGo, { passive: true });
    watch.observe(document.body);
  }

  function reveal(byClick) {
    access.open = true;
    // The card grid draws itself in when first seen. Tell it to stand still: the visitor came for the form.
    document.dispatchEvent(new Event('cos:windows-access-shown'));
    // The page sets scroll-behavior: smooth, so 'auto' would glide. The form is some 14,000 px down on a phone:
    // a glide that long lands late and beside the field when pictures above it are still arriving. So it jumps.
    const target = gate.hidden ? links : gate;
    target.scrollIntoView({ block: 'center', behavior: 'instant' });
    hold(target);
    if (gate.hidden) return;
    email.classList.remove('win-flash');
    void email.offsetWidth; // start the pulse again on a second click
    email.classList.add('win-flash');
    // Only a click puts the cursor in the field. A phone that arrives by link keeps its keyboard down.
    if (byClick) email.focus({ preventScroll: true });
  }
  // A link to #windows-access opens the disclosure, the way #unstuck does.
  function open() {
    if (location.hash === '#windows-access') reveal(false);
  }
  // The buttons at the top of the page and in the card. They stay hidden until the sign-up can be used.
  for (const jump of document.querySelectorAll('[data-windows-jump]')) {
    jump.hidden = false;
    jump.addEventListener('click', event => {
      event.preventDefault();
      if (location.hash !== '#windows-access') history.replaceState(null, '', '#windows-access');
      reveal(true);
      if (!preview) window.gtag?.('event', 'windows_access_jump');
    });
  }
  access.hidden = false;
  open();
  window.addEventListener('load', open);
  window.addEventListener('hashchange', open);
})();
