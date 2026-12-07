// Dr.Witnesser X Clips: the name check, the live sign, the player and chat, the next-stream
// countdown, the clips board and the verse of the day.
(function () {
  // Defaults keep the page working even if config.js fails to load.
  const C = Object.assign({
    twitch: 'drwitnesserx', twitchId: '', expect: 'awake',
    clipsYouTube: 'https://www.youtube.com/@DrWitnesserXClips', clipsInstagram: '',
    schedule: { days: [1, 2, 3, 4, 5], hour: 9, minute: 0, tz: 'America/New_York', label: 'Mon to Fri, 9 AM ET' },
    clipsFeed: 'clips.json'
  }, window.DOC || {});
  // Twitch embeds only run on https pages.
  if (location.protocol === 'http:' && location.hostname !== 'localhost' && !/^127\./.test(location.hostname)) {
    location.replace('https://' + location.host + location.pathname + location.search + location.hash); return;
  }
  const $ = s => document.querySelector(s);
  const $$ = s => document.querySelectorAll(s);
  const host = location.hostname || 'localhost';
  let live = null; // null until Twitch has answered, then true or false
  let liveFor = ''; // how long the stream has been running, as Twitch words it, without the seconds
  let asleep = false; // true while his channel is not using this site's name
  let liveTimer = 0; // the live sign's repeat, stopped while the page sleeps

  /* ---------- Is his channel still using this name? ----------
     Twitch does not forward a name that is no longer in use, and a freed name can be taken by someone
     else. The account number stays the same, so ask decapi.me whether the name in config.js still
     belongs to it. The lookup can take several seconds, so the page opens the way config.js expects
     (`expect`) and switches over by itself when the answer says otherwise: see sleep() and wake().
     The answer is null when the lookup could not run, and the page then stays as it opened. */
  function nameIsHis() {
    if (!C.twitchId) return Promise.resolve(true);
    return fetch('https://decapi.me/twitch/id/' + encodeURIComponent(C.twitch))
      .then(r => r.status === 400 ? '' : r.ok ? r.text() : Promise.reject())
      .then(t => t.trim() === String(C.twitchId))
      .catch(() => null);
  }
  // Every Twitch link is built from config.js; data-twitch holds an optional sub-page.
  function pointTwitchLinks() {
    $$('a[data-twitch]').forEach(a => {
      a.href = 'https://www.twitch.tv/' + C.twitch + (a.dataset.twitch ? '/' + a.dataset.twitch : '');
    });
  }
  // The quiet state: the clips stay, everything that points at the channel or at his own accounts goes.
  // No link may be left pointing at a name that is not his.
  const QUIET = [
    ['#doc-state', 'is out'], ['#status span', 'Off air'],
    ['#lede', 'No streams under this name right now. The clips are still here.'],
    ['#follow-title', 'Find the clips'], ['#follow-sub', 'Where these clips go.'], ['.skip', 'Skip to the clips']
  ];
  let before = null; // the wording and skip target sleep() replaced, for wake()
  function sleep() {
    if (asleep) return;
    asleep = true;
    clearInterval(liveTimer);
    live = null; liveFor = '';
    $$('#player iframe, #chat iframe').forEach(f => f.remove());
    document.body.classList.remove('is-live');
    document.body.classList.add('is-asleep', 'is-out');
    $$('a[data-twitch]').forEach(a => a.removeAttribute('href'));
    $$('[data-awake]').forEach(el => { el.hidden = true; });
    before = { text: QUIET.map(([sel]) => $(sel).textContent), skip: $('.skip').getAttribute('href') };
    QUIET.forEach(([sel, text]) => { $(sel).textContent = text; });
    $('.skip').setAttribute('href', '#clips');
  }
  // The live state: Twitch links, the player and chat, the live sign and the countdown.
  function wake() {
    if (asleep) {
      asleep = false;
      document.body.classList.remove('is-asleep', 'is-out');
      QUIET.forEach(([sel], i) => { $(sel).textContent = before.text[i]; });
      $('.skip').setAttribute('href', before.skip);
      $$('[data-awake]').forEach(el => { el.hidden = false; });
      pointOtherLinks(); // hides again whatever has no address
    }
    pointTwitchLinks();
    mountStage();
    liveStatus();
    clearInterval(liveTimer);
    liveTimer = setInterval(liveStatus, 120000);
    tick();
  }
  // Other links come from config.js; an empty value hides the button or tile.
  function pointOtherLinks() {
    $$('a[data-link]').forEach(a => {
      const url = C[a.dataset.link];
      a.hidden = !url || (asleep && a.hasAttribute('data-awake'));
      if (url) a.href = url;
    });
    $('#yt-link').href = C.clipsYouTube;
    const ig = $('#ig-link'); ig.hidden = !C.clipsInstagram; if (C.clipsInstagram) ig.href = C.clipsInstagram;
    if (C.schedule.label) $$('[data-sched]').forEach(el => { el.textContent = C.schedule.label; });
  }

  /* ---------- Player and chat (parent must be this site's own host) ---------- */
  function mountStage() {
    if ($('#player iframe')) return;
    const p = document.createElement('iframe');
    p.title = 'Dr.Witnesser X live on Twitch';
    p.allowFullscreen = true;
    p.allow = 'autoplay; fullscreen';
    p.src = 'https://player.twitch.tv/?channel=' + C.twitch + '&parent=' + host + '&muted=true&autoplay=true';
    $('#player').appendChild(p);
    const chat = document.createElement('iframe');
    chat.title = 'Twitch chat';
    chat.src = 'https://www.twitch.tv/embed/' + C.twitch + '/chat?parent=' + host + '&darkpopout';
    $('#chat').appendChild(chat);
  }

  /* ---------- The sign on the door (decapi.me: small public Twitch lookup) ---------- */
  function paintSign() {
    document.body.classList.toggle('is-live', live === true);
    document.body.classList.toggle('is-out', live === false);
    $('#doc-state').textContent = live === true ? 'is in' : live === false ? 'is out' : 'is on Twitch';
    $('#status span').textContent = live === true ? 'Live now' : live === false ? 'Off air' : 'Twitch';
    $('#hero-live b').textContent = live === true ? 'Watch live' : 'Follow on Twitch';
    tick();
  }
  function liveStatus() {
    const api = path => fetch('https://decapi.me/twitch/' + path + '/' + C.twitch).then(r => r.ok ? r.text() : Promise.reject());
    api('uptime').then(up => {
      if (asleep) return; // the page went quiet while this was on its way
      live = !/offline/i.test(up) && /\d/.test(up);
      // "2 hours, 14 minutes, 5 seconds" becomes "2 hours, 14 minutes"
      liveFor = live ? up.trim().split(/,\s*/).filter(part => /^\d+ (day|hour|minute)s?$/.test(part)).slice(0, 2).join(', ') : '';
      paintSign();
      if (live) {
        Promise.all([api('title').catch(() => ''), api('game').catch(() => '')]).then(([title, game]) => {
          const t = title.trim(), g = game.trim();
          if (t && !asleep) $('#live-sub').textContent = t + (g ? ' · ' + g : '');
        });
      } else {
        $('#live-sub').textContent = 'Off air right now. The player shows the latest stream. Follow on Twitch to hear when the next one starts.';
      }
    }).catch(() => {});
  }

  /* ---------- Next stream countdown (schedule from config.js, shown in the viewer's own time) ---------- */
  function zoneParts(d, tz) {
    const f = new Intl.DateTimeFormat('en-US', { timeZone: tz, weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
    const o = {}; f.formatToParts(d).forEach(p => { o[p.type] = p.value; });
    return o;
  }
  function nextStream(now) {
    const s = C.schedule, wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    for (let add = 0; add < 8; add++) {
      const probe = new Date(now.getTime() + add * 86400000);
      const p = zoneParts(probe, s.tz);
      if (!s.days.includes(wd[p.weekday])) continue;
      // Build the instant for that Eastern date at the start hour, correcting for the zone offset.
      const guess = Date.UTC(+p.year, +p.month - 1, +p.day, s.hour, s.minute);
      const back = zoneParts(new Date(guess), s.tz);
      const offset = Date.UTC(+back.year, +back.month - 1, +back.day, +back.hour, +back.minute) - guess;
      const at = new Date(guess - offset);
      // While he is off air, today's slot stops counting once it is an hour old.
      if (at.getTime() + (live === false ? 1 : 5) * 3600000 > now.getTime()) return at;
    }
    return null;
  }
  function tick() {
    if (asleep) return;
    const now = new Date(), at = nextStream(now), cd = $('#countdown');
    if (!at) return;
    const local = at.toLocaleString([], { weekday: 'long', hour: 'numeric', minute: '2-digit' });
    $('#next-label').textContent = live === true ? 'On air' : 'Next stream';
    $('#next-time').textContent = live === true ? (liveFor ? 'Live for ' + liveFor : 'Live right now') : local + ' your time';
    $('#lede').textContent = live === true ? 'Live right now on Twitch. Bringing the Gospel to Gamers.'
      : 'Bringing the Gospel to Gamers. Next stream: ' + local + ' your time.';
    if (live === true) {
      if (!cd.querySelector('a')) cd.innerHTML = '<a class="now" href="https://www.twitch.tv/' + encodeURIComponent(C.twitch) + '" target="_blank" rel="noopener">Watch on Twitch</a>';
      return;
    }
    const ms = at - now;
    if (ms <= 0) { cd.innerHTML = '<span class="now">Any minute now</span>'; return; }
    const d = Math.floor(ms / 86400000), h = Math.floor(ms / 3600000) % 24, m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60;
    const cell = (v, l) => '<span><b>' + String(v).padStart(2, '0') + '</b><small>' + l + '</small></span>';
    cd.innerHTML = (d ? cell(d, 'days') : '') + cell(h, 'hrs') + cell(m, 'min') + cell(sec, 'sec');
  }

  /* ---------- The clips board ---------- */
  const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ytId = s => /^[\w-]{11}$/.test(s || '') ? s : '';
  let clips = [], filter = 'all';

  function card(c) {
    const id = ytId(c.id);
    if (!id) return '';
    const when = c.date ? new Date(/^\d{4}-\d\d-\d\d$/.test(c.date) ? c.date + 'T12:00' : c.date).toLocaleDateString([], { month: 'short', day: 'numeric' }) : '';
    // Shorts are upright. YouTube's standard thumbnail holds the upright frame in its middle, so the
    // card crops to that.
    return '<article class="clip">' +
      '<button class="clip-shot" data-play="' + id + '" aria-label="Play: ' + esc(c.title) + '">' +
      '<img loading="lazy" alt="" src="https://i.ytimg.com/vi/' + id + '/hqdefault.jpg">' +
      '<span class="clip-play"><svg viewBox="0 0 24 24"><use href="#i-play"/></svg></span></button>' +
      '<b class="clip-title">' + esc(c.title) + '</b>' +
      '<span class="clip-meta">' + esc([c.game, when].filter(Boolean).join(' · ')) + '</span>' +
      '<div class="clip-acts"><a href="https://www.youtube.com/shorts/' + id + '" target="_blank" rel="noopener">YouTube</a>' +
      '<button data-share="' + id + '" data-title="' + esc(c.title) + '">Share</button></div>' +
      '</article>';
  }
  function renderFilters() {
    const games = [...new Set(clips.map(c => c.game).filter(Boolean))];
    const tabs = ['all'].concat(games);
    $('#filters').innerHTML = tabs.length < 3 ? '' : tabs.map(t =>
      '<button class="chip' + (t === filter ? ' on' : '') + '" role="tab" aria-selected="' + (t === filter) + '" data-f="' + esc(t) + '">' + (t === 'all' ? 'All' : esc(t)) + '</button>').join('');
  }
  function renderBoard() {
    const html = clips.filter(c => filter === 'all' || c.game === filter).slice(0, 12).map(card).join('');
    $('#reel').innerHTML = html;
    $('#reel-empty').hidden = !!html;
    renderFilters();
  }
  function loadClips() {
    fetch(C.clipsFeed + '?v=' + Math.floor(Date.now() / 600000)).then(r => r.ok ? r.json() : { clips: [] })
      .catch(() => ({ clips: [] }))
      .then(d => { clips = (d.clips || []).filter(c => ytId(c.id)).sort((a, b) => String(b.date).localeCompare(String(a.date))); renderBoard(); });
  }
  document.addEventListener('click', e => {
    const f = e.target.closest('[data-f]');
    if (f) { filter = f.dataset.f; renderBoard(); return; }
    const play = e.target.closest('[data-play]');
    if (play) {
      // The video only loads once someone presses play, and from YouTube's privacy-enhanced address.
      play.outerHTML = '<div class="clip-shot playing"><iframe title="Clip" allow="autoplay; fullscreen" allowfullscreen src="https://www.youtube-nocookie.com/embed/' + play.dataset.play + '?autoplay=1&playsinline=1&rel=0"></iframe></div>';
      return;
    }
    const sh = e.target.closest('[data-share]');
    if (sh) {
      const url = 'https://www.youtube.com/shorts/' + sh.dataset.share, title = sh.dataset.title + ' · Dr.Witnesser X';
      if (navigator.share) navigator.share({ title, url }).catch(() => {});
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(() => { sh.textContent = 'Link copied'; setTimeout(() => { sh.textContent = 'Share'; }, 1800); });
    }
  });

  /* ---------- Verse of the day (King James Version, public domain) ---------- */
  const VERSES = [
    ['For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.', 'John 3:16'],
    ['Go ye into all the world, and preach the gospel to every creature.', 'Mark 16:15'],
    ['For I am not ashamed of the gospel of Christ: for it is the power of God unto salvation to every one that believeth; to the Jew first, and also to the Greek.', 'Romans 1:16'],
    ['Come unto me, all ye that labour and are heavy laden, and I will give you rest.', 'Matthew 11:28'],
    ['Trust in the LORD with all thine heart; and lean not unto thine own understanding.', 'Proverbs 3:5'],
    ['I can do all things through Christ which strengtheneth me.', 'Philippians 4:13'],
    ['Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.', 'Joshua 1:9'],
    ['Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me.', 'John 14:6'],
    ['The LORD is my shepherd; I shall not want.', 'Psalm 23:1'],
    ['But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us.', 'Romans 5:8'],
    ['For by grace are ye saved through faith; and that not of yourselves: it is the gift of God: Not of works, lest any man should boast.', 'Ephesians 2:8-9'],
    ['Let your light so shine before men, that they may see your good works, and glorify your Father which is in heaven.', 'Matthew 5:16'],
    ['Be ye kind one to another, tenderhearted, forgiving one another, even as God for Christ\'s sake hath forgiven you.', 'Ephesians 4:32'],
    ['Thy word is a lamp unto my feet, and a light unto my path.', 'Psalm 119:105'],
    ['This is the day which the LORD hath made; we will rejoice and be glad in it.', 'Psalm 118:24'],
    ['Casting all your care upon him; for he careth for you.', '1 Peter 5:7'],
    ['If we confess our sins, he is faithful and just to forgive us our sins, and to cleanse us from all unrighteousness.', '1 John 1:9'],
    ['And let us not be weary in well doing: for in due season we shall reap, if we faint not.', 'Galatians 6:9'],
    ['Ye are the light of the world. A city that is set on an hill cannot be hid.', 'Matthew 5:14'],
    ['God is our refuge and strength, a very present help in trouble.', 'Psalm 46:1'],
    ['Draw nigh to God, and he will draw nigh to you.', 'James 4:8'],
    ['Thou wilt keep him in perfect peace, whose mind is stayed on thee: because he trusteth in thee.', 'Isaiah 26:3'],
    ['And now abideth faith, hope, charity, these three; but the greatest of these is charity.', '1 Corinthians 13:13'],
    ['But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.', 'Isaiah 40:31'],
    ['Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new.', '2 Corinthians 5:17'],
    ['Be still, and know that I am God.', 'Psalm 46:10'],
    ['And whatsoever ye do, do it heartily, as to the Lord, and not unto men.', 'Colossians 3:23'],
    ['Peace I leave with you, my peace I give unto you: not as the world giveth, give I unto you.', 'John 14:27'],
    ['O give thanks unto the LORD; for he is good: for his mercy endureth for ever.', 'Psalm 136:1'],
    ['But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you.', 'Matthew 6:33'],
    ['For whosoever shall call upon the name of the Lord shall be saved.', 'Romans 10:13']
  ];
  function verseOfTheDay() {
    const day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    const [text, ref] = VERSES[day % VERSES.length];
    $('#verse-text p').textContent = text;
    $('#verse-text cite').textContent = ref + ' (KJV)';
  }

  pointOtherLinks();
  // The page's markup carries no Twitch address of its own. The page opens the way config.js expects,
  // then follows the name check, so a link never stays pointed at a channel that is not his.
  if (C.expect === 'asleep') sleep(); else wake();
  nameIsHis().then(his => {
    if (his === null || his === !asleep) return;
    if (his) wake(); else sleep();
  });
  setInterval(tick, 1000);
  loadClips();
  verseOfTheDay();
})();
