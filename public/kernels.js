/* ==========================================================
   hobochocolate.com — corn kernels

   Three of them, scattered at random into the lower two-thirds
   of the page, fresh on every load. Purely decorative: if this
   script never runs, nothing is missing but the joke.

   Nothing to add to a page but one line before </body>:
       <script src="/kernels.js" defer></script>
   The layer, the images and the positions are all built here;
   the look lives in style.css under "corn kernels".
   ========================================================== */

(function () {
  'use strict';

  var COUNT   = 3;
  var SRC     = '/img/kernel.svg';
  var ART     = 240 / 260;    /* the drawing's width ÷ height */
  var SPIN    = 28;           /* max rotation either way, in degrees */
  var JITTER  = 0.15;         /* ± size variation, so they aren't clones */

  var layer, kernels, paper;

  function build() {
    /* The paper zone is where a multiply-blended drawing can actually
       be seen. A page that is cocoa all the way down (404) has none,
       and gets no kernels. */
    paper = document.querySelector('.zone--paper');
    if (!paper || document.querySelector('.kernels')) return;

    layer = document.createElement('div');
    layer.className = 'kernels';
    layer.setAttribute('aria-hidden', 'true');

    kernels = [];
    for (var i = 0; i < COUNT; i++) {
      var img = document.createElement('img');
      img.className = 'kernel';
      img.src = SRC;
      img.alt = '';
      img.decoding = 'async';
      layer.appendChild(img);
      kernels.push(img);
    }

    document.body.insertBefore(layer, document.body.firstChild);
    place();

    /* Re-place on resize rather than letting percentages stretch the
       spacing into a collision. Debounced — resize fires constantly. */
    var t;
    window.addEventListener('resize', function () {
      clearTimeout(t);
      t = setTimeout(place, 150);
    });
  }

  function place() {
    var docH = Math.max(
      document.documentElement.scrollHeight, document.body.scrollHeight
    );

    /* Lower two-thirds — but never above the paper zone, which on a
       short page starts lower than a third of the way down. */
    var top = Math.max(docH / 3, paper.offsetTop);
    var h   = docH - top;
    var w   = document.documentElement.clientWidth;

    layer.style.top    = top + 'px';
    layer.style.height = h + 'px';
    if (h < 80 || w < 80) return;

    /* Size comes from --kernel-size in style.css, in vmin, so the
       artwork can be retuned there without touching this file. */
    var vmin = Math.min(w, document.documentElement.clientHeight) / 100;
    var base = parseFloat(
      getComputedStyle(kernels[0]).getPropertyValue('--kernel-size')
    ) || 30;

    var placed = [];

    kernels.forEach(function (img) {
      var size = base * vmin * (1 - JITTER + Math.random() * JITTER * 2);
      var rad  = size / 2;          /* radius of the circle around it */
      var spot = null;

      /* Rejection sampling: pick a centre, keep it only if it clears
         every kernel already down. Comparing enclosing circles is
         stricter than comparing the shapes, so "never touching" has
         room to spare. If the band is too tight for three at full
         spacing, ease the requirement rather than drop one. */
      for (var ease = 1; ease >= 0.6 && !spot; ease -= 0.1) {
        for (var tries = 0; tries < 250; tries++) {
          var x = rad + Math.random() * Math.max(0, w - 2 * rad);
          var y = rad + Math.random() * Math.max(0, h - 2 * rad);
          var clear = placed.every(function (p) {
            return Math.hypot(p.x - x, p.y - y) >= (p.rad + rad) * ease;
          });
          if (clear) { spot = { x: x, y: y, rad: rad }; break; }
        }
      }
      if (!spot) spot = { x: w / 2, y: h / 2, rad: rad };
      placed.push(spot);

      img.style.height = size + 'px';
      img.style.width  = (size * ART) + 'px';
      img.style.left   = (spot.x / w * 100) + '%';
      img.style.top    = (spot.y / h * 100) + '%';
      img.style.transform =
        'translate(-50%,-50%) rotate(' +
        (Math.random() * SPIN * 2 - SPIN).toFixed(1) + 'deg) scaleX(' +
        (Math.random() < 0.5 ? -1 : 1) + ')';
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', build);
  } else {
    build();
  }
})();
