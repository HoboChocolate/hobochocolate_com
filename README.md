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

## Deploying

Push to `main`. Cloudflare builds and deploys automatically.

## To do

- [ ] Replace the placeholder project descriptions with real ones
- [ ] Point each project segment at its repo
- [ ] Set up hello@hobochocolate.com
- [ ] Screenshot at public/og.png (1200x630) for link previews
- [ ] sitemap.xml
