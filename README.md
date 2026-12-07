# Dr.Witnesser X Clips (site)

Static site, no build. Hosted on GitHub Pages.

## What to edit

- `assets/config.js` is the one place for channel facts: his Twitch name and account number, the clips YouTube
  and Instagram links, his own TikTok, X, Discord and tip links, and the stream schedule. An empty link hides
  its button or tile.
- This site is about one name only. `twitchId` is the account number behind the Twitch name, and it never
  changes. The page asks decapi.me whether the name still belongs to that number. If the channel stops using
  the name, the site goes quiet by itself: the player, the chat, the countdown and every link to Twitch and to
  his own accounts disappear, and the clips stay. It wakes up by itself when the name is back. Nothing to edit
  either way.
- The lookup can take several seconds, so the page does not wait for it. It opens the way `expect` in
  `config.js` says (`'awake'` or `'asleep'`) and switches over by itself when the answer says otherwise. If the
  lookup cannot run, the page stays as it opened. Set `expect` to match when the channel changes its name, so
  visitors see the right page from the first second.
- `clips.json` is the clips board, newest first:
  `{"clips": [{"id": "<11-character YouTube id>", "title": "...", "game": "Fortnite", "date": "2026-12-07"}]}`.
  With no clips the page shows a short "No clips up yet" card.
- The board fills itself. Every hour the "Refresh the clips board" job (`.github/workflows/refresh-clips-board.yml`,
  rules in `tools/refresh-clips-board.py`) reads the public feed of the channel named by `clipsChannelId` in
  `config.js`, adds new public uploads and drops any clip YouTube no longer shows. GitHub can start the job late;
  "Run workflow" on the Actions tab refreshes the board right away. An entry edited by hand keeps its fields, so
  a wrong `game` label can be fixed in `clips.json` and stays fixed.
- The site address appears in two places: `CNAME` and `index.html` (the `canonical`, `og:url` and `og:image`
  lines).

## How it works

- Twitch player and chat use the page's own hostname as `parent`, so any domain works without an edit. Twitch
  embeds need https.
- Live status, stream title and game: decapi.me (public, no key). The sign in the hero reads "is in" while he is
  live and "is out" while he is not.
- The next-stream countdown comes from `schedule` in `config.js` and is shown in the visitor's own time zone.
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

Ember on charred steel. Everything is drawn for this site: the X mark (`assets/badge.svg`), the cracked-ember
strips in the hero (`assets/cracks-bottom.svg`, `assets/cracks-top.svg`) and the steel streaks
(`assets/streaks.svg`). `tools/draw-cracks.py` redraws the strips; the checked-in files are all the site needs.

`brand/` holds the art for the clips channel in the same look: the profile picture, the YouTube banner, the
share card and the video watermark. The pages do not load these files.

Fonts: Kanit (display) and Chakra Petch (text), both under the SIL Open Font License. The licence texts sit next
to the font files in `assets/fonts/`.

## Rules

- Family friendly, positive voice, no drama.
- The site points people to his stream. It carries no ministry content of its own: no mission taglines, no
  pastor or ministry panels, no sermon links. Bible verses and his own words are fine.
- Never his avatars or photos, and never a copy of his own logo.
- The YouTube and Instagram links are the clip accounts, never his own. Every other link sends people to him.
- One name, one site. Nothing here names or links any other name he has streamed under.
- `privacy.html` changes before the clip tool changes what it does.
