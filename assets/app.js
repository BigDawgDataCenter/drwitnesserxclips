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
    $('#lede').textContent = live === true ? 'Live right now on Twitch.' : 'Next stream: ' + local + ' your time.';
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

  /* ---------- Verse of the day (King James Version, public domain) ----------
     Whole verses, word for word. Chosen to lead with love: kindness, friendship, peace, joy and courage. */
  const VERSES = [
    ['Let all your things be done with charity.', '1 Corinthians 16:14'],
    ['A new commandment I give unto you, That ye love one another; as I have loved you, that ye also love one another.', 'John 13:34'],
    ['And be ye kind one to another, tenderhearted, forgiving one another, even as God for Christ’s sake hath forgiven you.', 'Ephesians 4:32'],
    ['A friend loveth at all times, and a brother is born for adversity.', 'Proverbs 17:17'],
    ['Rejoice with them that do rejoice, and weep with them that weep.', 'Romans 12:15'],
    ['A merry heart doeth good like a medicine: but a broken spirit drieth the bones.', 'Proverbs 17:22'],
    ['Blessed are the peacemakers: for they shall be called the children of God.', 'Matthew 5:9'],
    ['Charity suffereth long, and is kind; charity envieth not; charity vaunteth not itself, is not puffed up, Doth not behave itself unseemly, seeketh not her own, is not easily provoked, thinketh no evil; Rejoiceth not in iniquity, but rejoiceth in the truth; Beareth all things, believeth all things, hopeth all things, endureth all things.', '1 Corinthians 13:4-7'],
    ['Two are better than one; because they have a good reward for their labour. For if they fall, the one will lift up his fellow: but woe to him that is alone when he falleth; for he hath not another to help him up.', 'Ecclesiastes 4:9-10'],
    ['And let us not be weary in well doing: for in due season we shall reap, if we faint not.', 'Galatians 6:9'],
    ['A soft answer turneth away wrath: but grievous words stir up anger.', 'Proverbs 15:1'],
    ['Therefore all things whatsoever ye would that men should do to you, do ye even so to them: for this is the law and the prophets.', 'Matthew 7:12'],
    ['This is the day which the LORD hath made; we will rejoice and be glad in it.', 'Psalm 118:24'],
    ['Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest.', 'Joshua 1:9'],
    ['There is no fear in love; but perfect love casteth out fear: because fear hath torment. He that feareth is not made perfect in love.', '1 John 4:18'],
    ['Be not overcome of evil, but overcome evil with good.', 'Romans 12:21'],
    ['Iron sharpeneth iron; so a man sharpeneth the countenance of his friend.', 'Proverbs 27:17'],
    ['He hath shewed thee, O man, what is good; and what doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?', 'Micah 6:8'],
    ['But the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith, Meekness, temperance: against such there is no law.', 'Galatians 5:22-23'],
    ['Finally, brethren, whatsoever things are true, whatsoever things are honest, whatsoever things are just, whatsoever things are pure, whatsoever things are lovely, whatsoever things are of good report; if there be any virtue, and if there be any praise, think on these things.', 'Philippians 4:8'],
    ['If it be possible, as much as lieth in you, live peaceably with all men.', 'Romans 12:18'],
    ['Pleasant words are as an honeycomb, sweet to the soul, and health to the bones.', 'Proverbs 16:24'],
    ['And above all things have fervent charity among yourselves: for charity shall cover the multitude of sins.', '1 Peter 4:8'],
    ['Wherefore, my beloved brethren, let every man be swift to hear, slow to speak, slow to wrath: For the wrath of man worketh not the righteousness of God.', 'James 1:19-20'],
    ['Come unto me, all ye that labour and are heavy laden, and I will give you rest.', 'Matthew 11:28'],
    ['Bear ye one another’s burdens, and so fulfil the law of Christ.', 'Galatians 6:2'],
    ['Behold, how good and how pleasant it is for brethren to dwell together in unity!', 'Psalm 133:1'],
    ['Wherefore comfort yourselves together, and edify one another, even as also ye do.', '1 Thessalonians 5:11'],
    ['The LORD bless thee, and keep thee: The LORD make his face shine upon thee, and be gracious unto thee: The LORD lift up his countenance upon thee, and give thee peace.', 'Numbers 6:24-26'],
    ['And now abideth faith, hope, charity, these three; but the greatest of these is charity.', '1 Corinthians 13:13'],
    ['Heaviness in the heart of man maketh it stoop: but a good word maketh it glad.', 'Proverbs 12:25']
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
