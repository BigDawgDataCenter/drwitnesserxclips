// Dr.Witnesser X Clips: the Christmas lights. Between the two dates in config.js (`christmas`) this hangs a
// string of lights on the viewer and one over each section, runs the cord down to the light switch, X-rays a
// present and gives the daily dose a Christmas verse. On every other day it does nothing at all.
// It loads after app.js and leaves the switch alone: app.js puts `lights-off` on the page as it does all year,
// and christmas.css lights the bulbs from that.
(function () {
  const { from, to } = (window.DOC || {}).christmas || {};
  const now = new Date(), month = now.getMonth() + 1, date = now.getDate();
  const today = String(month).padStart(2, '0') + '-' + String(date).padStart(2, '0');
  // A season that runs over New Year is every day from `from` on, and every day up to `to`.
  const inSeason = from > to ? today >= from || today <= to : today >= from && today <= to;
  if (!from || !to || !inSeason) return;

  const $ = s => document.querySelector(s);
  // Everything added here is decoration, so screen readers are told to skip it.
  function add(parent, tag, cls, html) {
    const el = document.createElement(tag);
    el.className = cls;
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML = html || '';
    return parent.appendChild(el);
  }
  document.body.classList.add('xmas');

  /* ---------- A string of lights ----------
     `spans` are the stretches of wire from hook to hook, left to right: [x0, y0, x1, y1, sag]. Each one hangs in a
     curve, `sag` deep, with a bulb about every `pitch` pixels. --n counts the bulbs in the order the current
     reaches them, from the last hook back, which is the end by the switch. */
  const COLOURS = ['red', 'gold', 'green', 'blue', 'ember'];
  const TILT = [-7, 4, -2, 8, -5, 3, 6, -4, 1, -8, 5]; // how each bulb happens to hang, in degrees
  const hung = new Map();
  function string(holder, spans, { pitch, cord = '', shift = 0 }) {
    // A phone fires "resize" every time its address bar slides away. Nothing moved: leave the bulbs be.
    const shape = JSON.stringify([spans, cord]);
    if (hung.get(holder) === shape) return;
    hung.set(holder, shape);
    let wire = '', hooks = '', bulbs = '', n = 0;
    for (const [x0, y0, x1, y1, sag] of spans.slice().reverse()) {
      const w = x1 - x0, count = Math.max(3, Math.round(w / pitch));
      wire += `M${x0} ${y0}Q${x0 + w / 2} ${(y0 + y1) / 2 + sag * 2} ${x1} ${y1}`;
      hooks += `<span class="hook" style="left:${x0}px;top:${y0}px"></span><span class="hook" style="left:${x1}px;top:${y1}px"></span>`;
      for (let i = count - 1; i >= 0; i--, n++) {
        const t = (i + .5) / count, k = n + shift;
        const x = x0 + w * t, y = y0 + (y1 - y0) * t + 4 * sag * t * (1 - t);
        bulbs += `<i class="bulb ${COLOURS[k % COLOURS.length]}" style="left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;--n:${n};--tilt:${TILT[k % TILT.length]}deg;` +
          `--pace:${(3.6 + k * .37 % 1 * 2.8).toFixed(2)}s;--wait:${(k * .618 % 1 * 2.4).toFixed(2)}s"><b></b></i>`;
      }
    }
    holder.innerHTML = `<svg class="wires"><path class="shade" d="${wire}"/><path d="${cord}${wire}"/></svg>${hooks}${bulbs}`;
  }

  /* ---------- On the viewer: a swag over every film ----------
     The two screws that hold the casing to the wall are the end hooks. The cord leaves the right one, runs down
     the side of the casing and goes into the top of the switch. */
  const viewer = $('.viewer'), lights = $('#lights'), panes = [...viewer.querySelectorAll('.pane')];
  const viewerString = add(viewer, 'div', 'string');
  const sections = ['.clips', '.dose', '.follow'].map(s => add($(s), 'div', 'string garland'));
  function hang() {
    const phone = matchMedia('(max-width: 700px)').matches; // the same line as in style.css
    const W = viewer.offsetWidth, H = viewer.offsetHeight, screw = phone ? 15 : 18;
    // The films stand side by side, or in rows on a smaller screen.
    const rows = new Map();
    panes.forEach(p => rows.set(p.offsetTop, (rows.get(p.offsetTop) || []).concat({ l: p.offsetLeft, r: p.offsetLeft + p.offsetWidth })));
    const spans = [];
    [...rows.keys()].sort((a, b) => a - b).forEach((top, r) => {
      const row = rows.get(top).sort((a, b) => a.l - b.l);
      // The lower rows hang from the gap above their films, closer to the print along the edge: a shallower swag.
      const end = r ? 5 : 21, y = r ? top - 5 : screw, sag = r ? 15 : phone ? 19 : 23;
      const hooks = [end, ...row.slice(1).map((p, i) => (row[i].r + p.l) / 2), W - end];
      // One film across a whole tablet gets two swags.
      if (row.length === 1 && W > 600) hooks.splice(1, 0, W / 2);
      hooks.slice(1).forEach((x, i) => spans.push([hooks[i], i ? y - 3 : y, x, i < hooks.length - 2 ? y - 3 : y, sag]));
    });
    const v = viewer.getBoundingClientRect(), s = lights.getBoundingClientRect();
    const sx = Math.round(s.left - v.left + s.width / 2), sy = Math.round(s.top - v.top) + 4, side = W + (phone ? 6 : 9);
    const cord = `M${W - 21} ${screw}C${W - 6} 6 ${side} 10 ${side} 40V${H - 14}C${side} ${H + 10} ${sx} ${H - 2} ${sx} ${sy}`;
    string(viewerString, spans, { pitch: phone ? 41 : 48, cord });

    // Over each section: from wall to wall, whatever the screen.
    const wall = document.documentElement.clientWidth, n = Math.max(1, Math.round(wall / 380));
    sections.forEach((g, i) => {
      g.style.width = wall + 'px';
      string(g, Array.from({ length: n }, (_, k) => [wall / n * k, 6, wall / n * (k + 1), 6, phone ? 18 : 32]), { pitch: phone ? 42 : 48, shift: i * 2 + 1 });
    });
  }
  let queued = 0;
  const rehang = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(hang); };
  hang();
  addEventListener('resize', rehang);
  // The lettering and the clips load after this and can move the films and the switch.
  if ('ResizeObserver' in window) { const ro = new ResizeObserver(rehang); [viewer, $('.desk'), ...panes].forEach(el => ro.observe(el)); }
  // Only the strings on the screen breathe, to go easy on a phone's battery.
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(seen => seen.forEach(s => s.target.classList.toggle('near', s.isIntersecting)));
    [viewerString, ...sections].forEach(g => io.observe(g));
  }

  // The bulbs work the switch too, so nobody on a phone has to go looking for it.
  viewerString.addEventListener('click', () => lights.click());
  lights.setAttribute('aria-label', 'Viewer lights. Switch them off and the Christmas lights come on');
  const print = $('.film-title .edge span');
  print.innerHTML = `<span class="print">${print.innerHTML}</span><span class="hint">Tap a bulb</span>`;

  /* ---------- Grease pencil: the greeting, and a nudge towards the switch ---------- */
  add($('.film-title'), 'p', 'greeting', today >= '12-31' || month === 1 ? '<span>Happy</span> <span>New Year</span>' : '<span>Merry</span> <span>Christmas</span>');
  add($('.desk'), 'p', 'nudge', 'turn off the big light <svg viewBox="0 0 60 30"><path d="M4 18C18 24 36 22 52 10M40 7L54 8L51 22"/></svg>');

  /* ---------- The X wears a hat ---------- */
  add($('.brand'), 'span', 'hat', '<svg viewBox="0 0 48 40"><path fill="#d5332b" d="M7 29C8 15 17 5 29 5C37 5 42 11 43 20C40 16 36 15 34 17C37 21 38 25 38 29Z"/><circle fill="#fff" cx="43" cy="22" r="4.6"/><rect fill="#fff" x="3" y="27" width="38" height="9" rx="4.5"/></svg>');

  /* ---------- The X-ray: a wrapped present with the controller inside ----------
     An X-ray goes straight through cardboard and ribbon, so they are drawn faint around it. */
  const film = $('.film-pad'), xray = film.querySelector('.pad');
  xray.querySelector('.xr').insertAdjacentHTML('beforebegin', '<g class="gift">' +
    '<path d="M20 100V424a8 8 0 0 0 8 8H492a8 8 0 0 0 8-8V100M27 100V420a5 5 0 0 0 5 5H488a5 5 0 0 0 5-5V100"/><rect x="8" y="60" width="504" height="40" rx="5"/>' +
    '<g class="ribbon"><path d="M241 60V432H279V60Z"/>' +
    '<path d="M249 60C238 80 218 92 192 95L203 105L188 116C222 114 246 96 257 66ZM271 60C282 80 302 92 328 95L317 105L332 116C298 114 274 96 263 66Z"/>' +
    '<path d="M250 50C238 20 200 2 174 10C150 18 148 46 168 57C192 68 232 64 250 57ZM270 50C282 20 320 2 346 10C370 18 372 46 352 57C328 68 288 64 270 57Z"/></g>' +
    '<path d="M243 50C228 34 204 24 188 29C174 34 176 47 189 51C206 56 228 55 243 53ZM277 50C292 34 316 24 332 29C346 34 344 47 331 51C314 56 292 55 277 53Z"/>' +
    '<rect class="knot" x="246" y="42" width="28" height="24" rx="8"/></g>');
  xray.querySelector('.note').insertAdjacentHTML('beforeend', '<text class="sm" transform="translate(392 44) rotate(-5)">knew it!</text>');
  xray.setAttribute('aria-label', 'An X-ray of a wrapped present with a game controller inside. A note by the bow says: knew it! A note by the right stick says: clutch lives here. A note by a rumble motor says: hype motor.');
  film.querySelector('.edge span').textContent = 'Present · no peeking';

  /* ---------- The daily dose ----------
     From two days before Christmas to Twelfth Night every day has a verse of its own: good news, giving, light
     and a new year. King James Version (public domain), whole verses, word for word, like the everyday ones. */
  const VERSES = {
    '12-23': ['Every good gift and every perfect gift is from above, and cometh down from the Father of lights, with whom is no variableness, neither shadow of turning.', 'James 1:17'],
    '12-24': ['And the angel said unto them, Fear not: for, behold, I bring you good tidings of great joy, which shall be to all people.', 'Luke 2:10'],
    '12-25': ['Glory to God in the highest, and on earth peace, good will toward men.', 'Luke 2:14'],
    '12-26': ['Then he said unto them, Go your way, eat the fat, and drink the sweet, and send portions unto them for whom nothing is prepared: for this day is holy unto our Lord: neither be ye sorry; for the joy of the LORD is your strength.', 'Nehemiah 8:10'],
    '12-27': ['Beloved, if God so loved us, we ought also to love one another.', '1 John 4:11'],
    '12-28': ['I have shewed you all things, how that so labouring ye ought to support the weak, and to remember the words of the Lord Jesus, how he said, It is more blessed to give than to receive.', 'Acts 20:35'],
    '12-29': ['Ye are the light of the world. A city that is set on an hill cannot be hid.', 'Matthew 5:14'],
    '12-30': ['Be not forgetful to entertain strangers: for thereby some have entertained angels unawares.', 'Hebrews 13:2'],
    '12-31': ['It is of the LORD’s mercies that we are not consumed, because his compassions fail not. They are new every morning: great is thy faithfulness.', 'Lamentations 3:22-23'],
    '01-01': ['Behold, I will do a new thing; now it shall spring forth; shall ye not know it? I will even make a way in the wilderness, and rivers in the desert.', 'Isaiah 43:19'],
    '01-02': ['For ye shall go out with joy, and be led forth with peace: the mountains and the hills shall break forth before you into singing, and all the trees of the field shall clap their hands.', 'Isaiah 55:12'],
    '01-03': ['My little children, let us not love in word, neither in tongue; but in deed and in truth.', '1 John 3:18'],
    '01-04': ['But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.', 'Isaiah 40:31'],
    '01-05': ['When they saw the star, they rejoiced with exceeding great joy.', 'Matthew 2:10']
  };
  if (VERSES[today]) {
    const [text, ref] = VERSES[today];
    $('#verse-text p').textContent = text;
    $('#verse-text cite').textContent = ref + ' (KJV)';
  }
  // The corner of the slip counts the sleeps to Christmas, then the twelve days of it (December 25 is the first).
  const christmas = new Date(now.getFullYear() - (month < 7 ? 1 : 0), 11, 25);
  const nth = Math.round((new Date(now.getFullYear(), month - 1, date) - christmas) / 864e5) + 1;
  if (nth <= 12) $('#dose-no').textContent = nth < 0 ? 1 - nth + ' sleeps to go' : ['Christmas Eve', 'Christmas Day'][nth] || 'Day ' + nth + ' of Christmas';
  const leaf = '<path d="M0 0Q7-3 9-11Q15-5 22-13Q28-6 35-10Q39-3 48 0Q39 3 35 10Q28 6 22 13Q15 5 9 11Q7 3 0 0Z"/><path d="M4 0H40"/>';
  add($('.rx'), 'span', 'holly', `<svg viewBox="0 8 110 44"><g transform="translate(51 36) rotate(203)">${leaf}</g><g transform="translate(59 36) rotate(-23)">${leaf}</g><circle cx="49" cy="42" r="6"/><circle cx="61" cy="42" r="6"/><circle cx="55" cy="32" r="6"/></svg>`);
})();
