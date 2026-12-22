// The one place to change channel facts. Nothing here needs a rebuild.
window.DOC = {
  // His Twitch channel under this name, and the account number behind it. The number never changes.
  // The page checks that the name still belongs to the number. If the channel stops using this name,
  // the site goes quiet by itself: no player, no Twitch or social links, only the clips.
  // It wakes up by itself when the channel uses the name again. Nothing to edit either way.
  twitch: 'drwitnesserx',
  twitchId: '506265929',

  // How the page opens while that check is still on its way (it can take several seconds):
  // 'awake' while his channel uses this name, 'asleep' while it does not. Only a head start: the check
  // still decides, and the page switches over by itself if this line is out of date.
  expect: 'awake',

  // Where the clips go. These are OUR clip accounts, never his own YouTube or Instagram.
  // An empty clipsInstagram hides its button and tile. Reels are live since Dec 7 2026.
  clipsYouTube: 'https://www.youtube.com/@DrWitnesserXClips',
  clipsInstagram: 'https://www.instagram.com/drwitnesserxclips/',
  // The clips Facebook Page (Reels since Dec 14 2026). Empty hides its button and tile.
  clipsFacebook: 'https://www.facebook.com/drwitnesserxclips',
  // The clips channel's own id. The clips board is filled from this channel's public feed (see the README).
  clipsChannelId: 'UC5w95yv5JkfiUGl20Uxecfw',

  // His own channels. An empty value hides that button or tile.
  tiktok: 'https://www.tiktok.com/@drwitnesserx',
  x: 'https://x.com/DrWitnesserX',
  discord: 'https://discord.gg/wstmhCj7mA',
  tip: '',

  // Stream schedule from his own profiles (December 2026): Monday to Friday, 9 AM Eastern.
  // `label` is the wording shown on the page; change it together with the hour.
  schedule: { days: [1, 2, 3, 4, 5], hour: 9, minute: 0, tz: 'America/New_York', label: 'Mon to Fri, 9 AM ET' },
  // Stream days he may well take off, month-day. When the next stream falls on one, the page does not promise it:
  // "Next stream: Friday 9:00 AM your time, if he streams on Christmas Day".
  holidays: { '12-25': 'Christmas Day', '01-01': 'New Year’s Day' },

  // When new clips usually go up, in plain words for the "Office hours" card. Empty hides that line.
  clipTimes: 'Around 11 AM, 3 PM and 7 PM ET',

  // The Christmas lights (assets/christmas.js) go up every year on the first date and come down after the last one,
  // month-day, by the visitor's own calendar. January 5 is Twelfth Night. An empty date leaves them in the box.
  christmas: { from: '12-01', to: '01-05' },

  // The clips board: { "clips": [ { "id": "<11-char YouTube id>", "title": "...", "game": "Fortnite", "date": "2026-12-07" } ] }
  clipsFeed: 'clips.json'
};
