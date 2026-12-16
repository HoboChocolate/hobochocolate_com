# The family section

Lives at `public/family/`, served at <https://hobochocolate.com/family>.
Not linked from anywhere on the main site, kept out of `sitemap.xml`,
disallowed in `robots.txt`, and sent with `X-Robots-Tag: noindex`.

**What actually keeps people out is Cloudflare Access**, not any of
the above. Access is configured in the Cloudflare dashboard, not in
this repo, so nothing here will tell you whether it is switched on.
If you ever want to check, open the page in a private window: you
should get a Cloudflare login screen, not the blue boot screen.

## Adding a news post

Edit `public/family/news.json`. One entry per post:

```json
{
  "date": "2026-12-25",
  "title": "CHRISTMAS",
  "body": "First paragraph.\n\nSecond paragraph.",
  "photos": [
    { "src": "img/tree.jpg", "caption": "The tree, finally up" }
  ]
}
```

- `date` must be `YYYY-MM-DD`. Posts sort newest first on their own,
  so it does not matter where in the file you put a new one.
- `body` is plain text. A blank line (`\n\n`) starts a new paragraph.
  It is not HTML and does not need to be; anything that looks like a
  tag gets escaped and shown as text.
- `photos` can be left as `[]`. Paths are relative to
  `public/family/`, so a photo at `public/family/img/tree.jpg` is
  written `img/tree.jpg`.
- A photo listed here but not actually in the folder removes itself
  from the page rather than leaving a broken-image icon.

Commas matter: every entry except the last needs a `,` after its
closing `}`. If the page says `?FILE NOT FOUND ERROR`, that is
almost always a stray or missing comma. To check before pushing:

```bash
python3 -c "import json;json.load(open('public/family/news.json'));print('ok')"
```

## Photos

Drop them in `public/family/img/`. They are served from the repo, so
they go through Access like everything else under `/family`.

Phone photos run 3-5 MB each and the page loads all of them. Worth
shrinking first:

```bash
# needs imagemagick:  sudo apt install imagemagick
mogrify -resize 1600x1600\> -quality 82 public/family/img/*.jpg
```

That caps the long edge at 1600px and leaves anything smaller alone.

## Why this does not use /style.css

The rest of the site shares one stylesheet because every page there
is the same design. This corner is a different machine on purpose,
and folding a Commodore 64 into the main sheet would add weight to
every page that is not this one. `public/family/family.css` is only
ever loaded by the two family pages.
