# hobochocolate.com

My personal site. Hand-written HTML and CSS, no build step, no dependencies
beyond two webfonts from Google Fonts.

## Files

| File         | What it is                                                  |
|--------------|-------------------------------------------------------------|
| `index.html` | The whole landing page                                      |
| `404.html`   | Not-found page. Cloudflare Pages picks this up by filename   |
| `style.css`  | Shared stylesheet for both pages                            |
| `_headers`   | Security response headers, read by Cloudflare Pages          |
| `robots.txt` | Crawler rules                                               |

## Working on it locally

There's no build step, so opening the file works:

    xdg-open index.html

For anything involving paths that start with `/` (the stylesheet link, for
example) you want a real server instead, because `file://` resolves those
against the filesystem root:

    python3 -m http.server 8000

Then visit http://localhost:8000

## Deploying

Pushing to `main` triggers a Cloudflare Pages build and deploy.
No build command, output directory is the repository root.

## To do

- [ ] Replace the placeholder project descriptions with real ones
- [ ] Point each project segment at its repo
- [ ] Set up hello@hobochocolate.com
- [ ] Screenshot at /og.png (1200x630) for link previews
- [ ] sitemap.xml
