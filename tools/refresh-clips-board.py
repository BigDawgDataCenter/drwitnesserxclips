#!/usr/bin/env python3
"""Keep the clips board (clips.json) current from the clips channel's own public feed.

Run by .github/workflows/refresh-clips-board.yml. Nothing else writes clips.json, so the board works with every
other machine switched off.

Every run: add each public upload in the channel's feed that the board does not have yet (id, title, publish
time, and the game when the title or description names one), then drop any board entry YouTube no longer shows
publicly (taken down, set private or deleted). Entries edited by hand keep their fields. The file is rewritten
only when something changed. Newest 50 kept.

Limits: the feed lists the newest 15 uploads. A feed with no uploads in it, or no feed at all (404), counts as
"nothing new"; any other failure stops the run so it shows up red on the Actions tab.
"""
import datetime
import json
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET

CONFIG, BOARD, KEEP = 'assets/config.js', 'clips.json', 50
NS = {'a': 'http://www.w3.org/2005/Atom', 'yt': 'http://www.youtube.com/xml/schemas/2015',
      'media': 'http://search.yahoo.com/mrss/'}
# What the board's filter tabs call a game, and what gives it away in a title or a hashtag. "WoW" counts only
# spelled that way or as a hashtag, so a plain "wow" in a title is not taken for the game.
GAMES = (('Fortnite', re.compile(r'\bfortnite\b', re.I)),
         ('World of Warcraft', re.compile(r'\b(?i:world of warcraft|warcraft)\b|#(?i:wow)\b|\bWoW\b')))


def channel_id(config_text):
    m = re.search(r"clipsChannelId:\s*'(UC[\w-]{22})'", config_text)
    return m.group(1) if m else None


def get(url, tries=3):
    """The page at url. A 4xx answer is raised at once; anything else is tried again before giving up."""
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': 'clips-board-refresh'})
            with urllib.request.urlopen(req, timeout=30) as r:
                return r.read()
        except urllib.error.HTTPError as err:
            if 400 <= err.code < 500 or attempt == tries - 1:
                raise
        except Exception:
            if attempt == tries - 1:
                raise
        time.sleep(5 * (attempt + 1))


def game_of(*texts):
    words = ' '.join(t for t in texts if t)
    return next((label for label, tell in GAMES if tell.search(words)), '')


def parse_feed(xml_bytes):
    """The uploads in a channel feed, as board entries."""
    found = []
    for e in ET.fromstring(xml_bytes).findall('a:entry', NS):
        vid, title = e.findtext('yt:videoId', '', NS), (e.findtext('a:title', '', NS) or '').strip()
        when, about = e.findtext('a:published', '', NS), e.findtext('media:group/media:description', '', NS)
        if not re.fullmatch(r'[\w-]{11}', vid or '') or not title:
            continue
        try:
            t = datetime.datetime.fromisoformat(when).astimezone(datetime.timezone.utc)
        except ValueError:
            continue
        found.append({'id': vid, 'title': title, 'game': game_of(title, about), 'date': t.strftime('%Y-%m-%dT%H:%M:%SZ')})
    return found


def merge(clips, found, public):
    """(the new board, ids added, ids dropped). `public(id)` is asked only about entries the feed no longer lists."""
    clips = [c for c in clips if isinstance(c, dict) and c.get('id')]
    have = {c['id'] for c in clips}
    added = [c for c in found if c['id'] not in have]
    clips = clips + added
    in_feed = {c['id'] for c in found}
    gone = [c['id'] for c in clips if c['id'] not in in_feed and not public(c['id'])]
    clips = [c for c in clips if c['id'] not in gone]
    clips.sort(key=lambda c: str(c.get('date', '')), reverse=True)
    return clips[:KEEP], [c['id'] for c in added], gone


def is_public(vid):
    """False only when YouTube says the video is not publicly viewable; unsure keeps it."""
    try:
        get(f'https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v={vid}', tries=1)
        return True
    except urllib.error.HTTPError as err:
        return err.code not in (401, 403, 404)
    except Exception:
        return True


def render(clips, today):
    if not clips:
        return '{"clips": []}\n'
    return ('{\n  "updated": ' + json.dumps(today) + ',\n  "clips": [\n'
            + ',\n'.join('    ' + json.dumps(c, ensure_ascii=False) for c in clips) + '\n  ]\n}\n')


def main():
    channel = channel_id(open(CONFIG, encoding='utf-8').read())
    if not channel:
        sys.exit(f'No clipsChannelId in {CONFIG}; nothing to read')
    try:
        found = parse_feed(get(f'https://www.youtube.com/feeds/videos.xml?channel_id={channel}'))
    except urllib.error.HTTPError as err:
        if err.code != 404:
            raise
        found = []
        print('The channel has no feed yet.')
    try:
        board = json.load(open(BOARD, encoding='utf-8'))
    except (OSError, ValueError):
        board = {}
    before = board.get('clips', []) if isinstance(board, dict) else []
    clips, added, gone = merge(before, found, is_public)
    if not added and not gone:
        print('Board already current:', len(clips), 'clips')
        return
    with open(BOARD, 'w', encoding='utf-8') as f:
        f.write(render(clips, datetime.date.today().isoformat()))
    print('Added', added, 'removed', gone)


if __name__ == '__main__':
    main()
