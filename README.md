# hobochocolate.com

My personal site. Hand-written HTML and CSS, no build step, no dependencies
beyond two webfonts from Google Fonts.

Hosted on Cloudflare Workers as static assets. Pushing to `main` deploys.

## Layout

    public/            <- everything here is published to the web
      index.html         the landing page
      404.html           not-found page
      style.css          shared styles for both pages
      _headers           security response headers
      robots.txt         crawler rules
    wrangler.jsonc     <- Cloudflare config (not published)
    README.md          <- not published
    .gitignore

Anything outside `public/` stays private. That's the whole reason for the split.

`_headers` is recognised by Cloudflare and applied as response headers rather
than served as a file.

## Working on it locally

No build step, so a plain web server is enough:

    cd public
    python3 -m http.server 8000

Then visit http://localhost:8000

Don't just double-click `index.html` — the stylesheet is linked as `/style.css`,
and over `file://` that resolves against your filesystem root, so you'll get
unstyled text.

## The playable Ruthie's Casino

`public/play/ruthies-casino/` is the real pygame game compiled for the browser
with [pygbag](https://pygame-web.github.io/). It is built, not hand-written:
after the game changes, rebuild it with

    bash play-builds/ruthies-casino/build.sh ~/RuthiesCasino

and commit what lands in `public/play/ruthies-casino/`. The wrapper in
`play-builds/ruthies-casino/main.py` adapts the game to the browser without
touching the game's own code. When testing locally, open it at
http://127.0.0.1:8000 rather than localhost: on localhost pygbag looks for its
own dev server and the game never loads.

## Deploying

Push to `main`. Cloudflare builds and deploys automatically.

## To do

- [ ] Replace the placeholder project descriptions with real ones
- [ ] Point each project segment at its repo
- [ ] Set up hello@hobochocolate.com
- [ ] Screenshot at public/og.png (1200x630) for link previews
- [ ] sitemap.xml
