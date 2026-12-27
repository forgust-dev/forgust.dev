// Runs in the page of the app before the app does (scripts/gen-app-demo.sh puts it in its index.html):
// the app then shows a recording. It asks its API as on an instance, and gets the answers recorded
// from one; it starts on the page named after the `#` of its address, and keeps its pages to itself
// (vite.config.mjs gives it a router in memory): the address of the frame stays this file's, which a
// reload or the Back button finds again.
(() => {
  const base = '/app-demo/';
  const api = '/api/v1/';

  // where the app's router starts
  window.__recordingStart = decodeURIComponent(location.hash.slice(1)) || '/';

  // the page alone, without the bars around it: its top bar and its sidebar lead to what was not
  // recorded. What sticks under the top bar sticks to the top, and the page takes the frame: all its
  // width, and no more height than its content
  const bare = document.createElement('style');
  bare.textContent =
    ':root{--topbar-h:0px!important}.topbar,.sidebar,.scrim,.app::before{display:none!important}.main{margin-left:0!important}.page{max-width:none!important;padding-bottom:24px!important}' +
    // the commits: another branch and a search are the instance's to answer
    '.commits-toolbar>:is(.ref-picker,.search-field),.commits-toolbar>:first-child{display:none!important}';
  document.head.appendChild(bare);

  // light or dark as the page around the frame, now and when it changes
  const follow = () => {
    try {
      const theme = parent.document.documentElement.classList.contains('dark') ? 'dark' : 'light';
      localStorage.setItem('forgust.theme', theme);
      document.documentElement.dataset.theme = theme;
    } catch {
      // opened on its own, or storage refused: the app's own choice
    }
  };
  if (parent !== window) {
    follow();
    try {
      new MutationObserver(follow).observe(parent.document.documentElement, { attributeFilter: ['class'] });
    } catch {
      // as above
    }
  }

  // the clock of the recording (vite.config.mjs puts `__recorded` before this): it goes on from when it was
  // made, at the same time of the day here, so that what was done today still is. What the instance said
  // is moved with it, by as much as this time zone is from the recording's
  const { clock, kept } = window.__recorded;
  const moved = (clock.offset + new Date().getTimezoneOffset()) * 60_000;
  const behind = Date.now() - (clock.at + moved);
  const RealDate = Date;
  window.Date = new Proxy(RealDate, {
    construct: (target, args, as) =>
      Reflect.construct(target, args.length ? args : [RealDate.now() - behind], as === window.Date ? target : as),
    apply: () => new RealDate(RealDate.now() - behind).toString(),
    get: (target, key) => (key === 'now' ? () => RealDate.now() - behind : Reflect.get(target, key)),
  });
  const move = (body) =>
    moved === 0
      ? body
      : body
          .replace(/"(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?(?:Z|[+-]\d\d:\d\d))"/g, (_, at) =>
            JSON.stringify(new RealDate(RealDate.parse(at) + moved).toISOString()),
          )
          .replace(/"time":(\d{10})\b/g, (_, at) => `"time":${Number(at) + moved / 1000}`);
  // and what the browser that recorded kept: when it was there last
  try {
    for (const [key, value] of Object.entries(kept))
      localStorage.setItem(
        key,
        value.replace(/"at":(\d{13})/g, (_, at) => `"at":${Number(at) + moved}`),
      );
  } catch {
    // storage refused: a first visit
  }

  const real = window.fetch.bind(window);
  const recording = real(`${base}recording.json`).then((response) => response.json());
  const json = (status, error, message) =>
    new Response(JSON.stringify({ error, message }), { status, headers: { 'content-type': 'application/json' } });

  window.fetch = async (input, init) => {
    const request = typeof input === 'string' || input instanceof URL ? null : input;
    const url = new URL(request ? request.url : input, location.href);
    if (url.origin !== location.origin || !url.pathname.startsWith(api)) return real(input, init);
    const method = (init?.method ?? request?.method ?? 'GET').toUpperCase();
    if (method !== 'GET') return json(403, 'forbidden', 'This is a recording: nothing changes here.');
    const answer = (await recording).answers[`GET ${url.pathname}${url.search}`];
    if (!answer) {
      console.warn(`[recording] no answer for GET ${url.pathname}${url.search}`);
      return json(404, 'not_found', 'This is not in the recording.');
    }

    return new Response(move(answer.body), { status: answer.status, headers: { 'content-type': answer.type } });
  };

  // no live events in a recording
  window.EventSource = class {
    readyState = 0;
    close() {}
    addEventListener() {}
    removeEventListener() {}
  };

  // a link to a page that was not recorded says so, in place of the app's "not found"
  let note;
  let hide;
  const say = (text) => {
    if (!note) {
      note = document.createElement('div');
      note.setAttribute('role', 'status');
      note.style.cssText =
        'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;padding:8px 14px;border-radius:999px;background:#1c1915;color:#fff;font:500 13px/1.4 Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);transition:opacity .2s;pointer-events:none';
      document.body.appendChild(note);
    }
    note.textContent = text;
    note.style.opacity = '1';
    clearTimeout(hide);
    hide = setTimeout(() => {
      note.style.opacity = '0';
    }, 2200);
  };
  // the app's own way back is in the bars that are hidden: from another page, this leads to the first one
  const first = new URL(window.__recordingStart, location.href).pathname;
  let back;
  const wayBack = (shown) => {
    if (!back) {
      back = document.createElement('button');
      back.type = 'button';
      back.textContent = '← Back to where you were';
      back.style.cssText =
        'position:fixed;left:16px;bottom:16px;z-index:9998;padding:8px 14px;border:0;border-radius:999px;background:#ff6500;color:#0d0e12;font:600 13px/1.4 Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);cursor:pointer';
      back.addEventListener('click', () => location.reload());
      document.body.appendChild(back);
    }
    back.hidden = !shown;
  };
  recording.then(({ pages }) => {
    const recorded = new Set(pages);
    document.addEventListener(
      'click',
      (event) => {
        const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
        if (!link) return;
        const to = new URL(link.href, location.href);
        if (to.origin !== location.origin) {
          // out of the frame, not inside it
          link.target = '_blank';
          link.rel = 'noreferrer';
        } else if (!recorded.has(to.pathname + to.search)) {
          event.preventDefault();
          event.stopPropagation();
          say('This page is not in the recording');
        } else wayBack(to.pathname !== first);
      },
      true,
    );
  });
})();
