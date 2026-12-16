/* ==========================================================
   hobochocolate.com/family

   Two jobs:
     1. Type the boot lines out, the way the machine would have.
     2. Build the news page from news.json.

   Neither is load-bearing. With JavaScript off, the boot lines
   are simply all visible at once and the news page says so.
   ========================================================== */

(function () {
  'use strict';

  var calm = window.matchMedia &&
             window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. boot lines ---------- */

  function typeBoot() {
    var boot = document.querySelector('.boot');
    if (!boot || calm) return;

    var lines = [].slice.call(boot.querySelectorAll('p'));
    if (!lines.length) return;

    /* Only hide them once we know the script is running, so a
       failure earlier than this leaves the text on screen. */
    document.body.classList.add('typing');

    var i = 0;
    (function next() {
      if (i >= lines.length) return;
      lines[i].classList.add('shown');
      /* The two LOADING lines are where a real drive sat and
         thought about it, so they get the long pauses. */
      var text = lines[i].textContent || '';
      var pause = /SEARCHING|LOADING/.test(text) ? 420 : 110;
      i++;
      setTimeout(next, pause);
    })();
  }

  /* ---------- 2. news ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c];
    });
  }

  var ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

  /* Sorting key. A mistyped date would otherwise sort ABOVE every
     real one, because "garbage" > "2026" as plain text, and a typo
     would silently jump that post to the top of the page. Anything
     that isn't a real date sorts to the bottom instead, where it is
     obvious something needs fixing. */
  function sortKey(iso) {
    return ISO.test(String(iso || '').trim()) ? String(iso).trim() : '';
  }

  /* 2026-12-16 -> 16 DEC 2026, parsed as plain numbers so the
     browser's timezone can't shift the date by a day. The raw value
     is shown unchanged when it isn't a date, so a typo is visible. */
  function stamp(iso) {
    var m = ISO.exec(String(iso || '').trim());
    if (!m) return esc(iso || '');
    var months = ['JAN','FEB','MAR','APR','MAY','JUN',
                  'JUL','AUG','SEP','OCT','NOV','DEC'];
    var mi = parseInt(m[2], 10) - 1;
    if (mi < 0 || mi > 11) return esc(iso);
    return parseInt(m[3], 10) + ' ' + months[mi] + ' ' + m[1];
  }

  function renderPost(post) {
    var html = '<div class="post">';
    html += '<h2>' + esc(post.title || 'UNTITLED') + '</h2>';
    html += '<p class="stamp">' + stamp(post.date) + '</p>';

    if (post.body) {
      html += '<div class="body">';
      String(post.body).split(/\n\s*\n/).forEach(function (para) {
        if (para.trim()) html += '<p>' + esc(para.trim()) + '</p>';
      });
      html += '</div>';
    }

    /* Optional links. The body is plain escaped text, so a bare URL in it
       would render as dead characters nobody can click. A post that points
       somewhere - a newsletter, a video - puts it here instead. */
    var links = Array.isArray(post.links) ? post.links : [];
    if (links.length) {
      html += '<div class="post-links">';
      links.forEach(function (ln) {
        if (!ln || !ln.href) return;
        html += '<a class="post-link" href="' + esc(ln.href) + '">' +
                esc(ln.label || ln.href) + '</a>';
      });
      html += '</div>';
    }

    var photos = Array.isArray(post.photos) ? post.photos : [];
    if (photos.length) {
      html += '<div class="shots">';
      photos.forEach(function (ph) {
        var src = esc(ph && ph.src ? ph.src : '');
        var cap = ph && ph.caption ? esc(ph.caption) : '';
        if (!src) return;
        /* A photo named in the file but not yet dropped in the
           folder removes itself rather than leaving a broken icon. */
        html += '<figure>' +
                '<a href="' + src + '"><img src="' + src + '" alt="' + cap + '" ' +
                'loading="lazy" decoding="async" ' +
                'onerror="var f=this.closest(\'figure\'); if(f) f.remove();"></a>' +
                (cap ? '<figcaption>' + cap + '</figcaption>' : '') +
                '</figure>';
      });
      html += '</div>';
    }

    html += '</div>';
    return html;
  }

  function loadNews() {
    var box = document.getElementById('news');
    if (!box) return;

    fetch('/family/news.json', { cache: 'no-cache' })
      .then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        var posts = (data && Array.isArray(data.posts)) ? data.posts.slice() : [];
        if (!posts.length) {
          box.innerHTML = '<p class="empty">0 BLOCKS FREE. NOTHING TO REPORT YET.</p>';
          return;
        }
        /* Newest first, so the order in the file does not matter. */
        posts.sort(function (a, b) {
          return sortKey(b.date).localeCompare(sortKey(a.date));
        });
        box.innerHTML = posts.map(renderPost).join('');
      })
      .catch(function (err) {
        box.innerHTML = '<p class="empty">?FILE NOT FOUND ERROR</p>' +
                        '<p class="empty">Could not read news.json (' + esc(err.message) + ').</p>';
      });
  }

  function start() { typeBoot(); loadNews(); }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
