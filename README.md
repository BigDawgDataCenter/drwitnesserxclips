# Dr.Witnesser X Clips (site)

Static site, no build. Hosted on GitHub Pages.

## What to edit

- `assets/config.js` is the one place for channel facts: his Twitch name and account number, the clips YouTube,
  Instagram and Facebook links, his own TikTok, X, Discord and tip links, the stream schedule, `holidays` (stream days
  he may well take off), `clipTimes` (when new clips usually go up, in plain words) and `christmas` (the first and
  last day of the Christmas lights). An empty value hides its button, tile or line.
- After changing a file in `assets/` (a stylesheet or a script), change the `?v=` after its name in every page that
  loads it: `index.html`, `privacy.html` and `terms.html` (the newest today is `?v=20261223a`). GitHub Pages lets a
  browser keep a file for up to 10 minutes, and a new `?v=` makes it fetch the new one at once.
- This site is about one name only. `twitchId` is the account number behind the Twitch name, and it never
  changes. The page asks decapi.me whether the name still belongs to that number. If the channel stops using
  the name, the site goes quiet by itself: the player, the countdown and every link to Twitch and to
  his own accounts disappear, and the clips stay. It wakes up by itself when the name is back. Nothing to edit
  either way.
- The lookup can take several seconds, so the page does not wait for it. It opens the way `expect` in
  `config.js` says (`'awake'` or `'asleep'`) and switches over by itself when the answer says otherwise. If the
  lookup cannot run, the page stays as it opened. Set `expect` to match when the channel changes its name, so
  visitors see the right page from the first second.
- `clips.json` is the clips board, newest first:
  `{"clips": [{"id": "<11-character YouTube id>", "title": "...", "game": "Fortnite", "date": "2026-12-07"}]}`.
  With no clips the page shows a short "No films up yet" card.
- The board fills itself. The "Refresh the clips board" job (`.github/workflows/refresh-clips-board.yml`, rules
  in `tools/refresh-clips-board.py`) reads the public feed of the channel named by `clipsChannelId` in
  `config.js`, adds new public uploads and drops any clip YouTube no longer shows. It runs on the "sweep-later"
  event the streamer's machine sends before each Instagram post (about 20 minutes after each YouTube upload),
  again when the clean-up run that event starts has finished (about 30 minutes later, in case the feed was
  slow), and on GitHub's hourly timer if that ever fires (it had not once by Dec 7, 2026). "Run workflow" on the
  Actions tab, or a "clips-board" repository event, refreshes the board right away. An entry edited by hand
  keeps its fields, so a wrong `game` label can be fixed in `clips.json` and stays fixed.
- The site address appears in two places: `CNAME` and `index.html` (the `canonical`, `og:url` and `og:image`
  lines).

## How it works

- The Twitch player is on the page only while he is live, and it is taken away again when the stream ends. Off
  air the page loads nothing from Twitch. There is no chat box: chat happens on Twitch. The player uses the
  page's own hostname as `parent`, so any domain works without an edit. Twitch embeds need https.
- Whether he is live, for how long, and which game: decapi.me (public, no key). Never the stream's title. The
  sign on the third film reads IN while he is live and OUT while he is not, with a ring round the true word.
- The film wall shows the newest 12 clips. A film is blue until it develops into full colour: under the mouse,
  or as it scrolls into view on a touch screen. The newest one is already developed. The strip of film taped to
  the viewer shows the three newest. On a phone the films sit two a row, and a clip that is playing takes the
  whole row, because YouTube's player has to be at least 200 x 200.
- The light switch under the viewer turns the room lights off: the glass goes dark, the films glow and the clips
  show in their own colours. Nothing is stored; the page always opens with the lights on.
- The next-stream countdown comes from `schedule` in `config.js` and is shown in the visitor's own time zone. When
  the next stream would fall on one of the `holidays`, the page does not promise it: "if he streams on Christmas Day".
- The Christmas lights (`assets/christmas.js` and `assets/christmas.css`) go up by themselves every December 1 and
  come down after January 5, Twelfth Night. A string hangs on the viewer with its cord in the light switch: lights
  off, and the bulbs come on one by one, starting at the switch. Tapping a bulb works the switch too. They breathe
  slowly and never blink, and for a visitor who asks for less motion they are simply on. The controller becomes an
  X-ray of a wrapped present, and from December 23 every day has a verse of its own. On any other day the two files
  add nothing to the page. To take the lights out for good, delete the two files and their two lines in `index.html`.
- Verse of the day: King James Version (public domain), whole verses, word for word, 31 in rotation. They are
  chosen to lead with love: kindness, friendship, peace, joy and courage.
- No cookies of our own, no browser storage, no analytics. Fonts are served from this site.

## Temporary files for Instagram

Instagram downloads a Reel from a web address, so the clip tool puts each clip, for a minute or two, on this
repo's one release tagged `reels` ("Temporary files") and deletes it again. Nothing else belongs on that release.
`.github/workflows/sweep-temporary-files.yml` is the cleaner that works without the clip tool's computer: the tool
starts it before every upload, and it deletes whatever is older than 20 minutes and writes `last-sweep: <time>`
into the release's text. `privacy.html` describes all of this for visitors.

## The look

The lightbox: a dark reading room with an X-ray viewer on the wall, because the name is a doctor, a witness
and an X. The hero is the viewer with three films on it (the title, an X-ray of a game controller with
grease-pencil notes, and the sign that says whether the Doc is in). Clips are films on a wall, the verse of the
day is a paper slip, and small headings are strips from a label maker. Three colours do the work: film blue for
anything on a film, ember for the grease pencil and the brand, signal green for things that are switched on.

Everything is drawn for this site, in the page's own code: the X mark (`assets/badge.svg`), the controller, the
film strip. There are no photos and no stock pictures.

What the look never does: no bones or skulls, no medical claims or cures, viewers are never called patients,
and nothing that makes fun of him or of doctors.

`og-image.jpg` is the picture that shows when the site's link is shared. `tools/share-card.html` draws it from
the page's own parts; how to save it is written at the top of that file.

`brand/` holds the art for the clips channel, made in the earlier ember-on-steel look: the profile picture, the
YouTube banner, the share card and the video watermark. `tools/draw-cracks.py` drew its backdrop. The pages do
not load these files.

Fonts: Kanit (display), Chakra Petch (text), IBM Plex Mono (labels), Kalam (the verse), all under the SIL Open
Font License, and Permanent Marker (the grease pencil) under the Apache License 2.0. The licence texts sit next
to the font files in `assets/fonts/`.

## Rules

- Family friendly, positive voice, no drama.
- The site points people to his stream. It carries no ministry content of its own: no mission taglines, no
  pastor or ministry panels, no sermon links. Bible verses and his own words are fine.
- Never his avatars or photos, and never a copy of his own logo.
- The YouTube and Instagram links are the clip accounts, never his own. Every other link sends people to him.
- One name, one site. Nothing here names or links any other name he has streamed under.
- `privacy.html` changes before the clip tool changes what it does.
