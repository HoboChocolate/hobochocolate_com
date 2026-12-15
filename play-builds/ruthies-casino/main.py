# Ruthie's Casino in the browser (pygbag). Wraps the desktop game without changing it:
# an async main loop, Doris's pictures shipped pre-drawn, and saves kept in localStorage.
import asyncio
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
HERE = os.path.dirname(os.path.abspath(__file__))

import pygame  # noqa: E402

from casino import config as C  # noqa: E402

C.SAVE_DIR = os.path.join(HERE, "save")
C.SAVE_FILE = os.path.join(C.SAVE_DIR, "bank.json")
os.makedirs(C.SAVE_DIR, exist_ok=True)

KEY = "ruthies_casino_bank"
try:
    import platform as _pf
    STORE = _pf.window.localStorage
except Exception:
    STORE = None

if STORE is not None:
    try:
        saved = STORE.getItem(KEY)
        if saved:
            with open(C.SAVE_FILE, "w") as f:
                f.write(str(saved))
    except Exception:
        pass

from casino import bank as bank_mod  # noqa: E402

bank_mod.config.SAVE_FILE = C.SAVE_FILE
_orig_init = bank_mod.Bank.__init__


def _init(self, path=None):
    _orig_init(self, C.SAVE_FILE)


bank_mod.Bank.__init__ = _init
_orig_save = bank_mod.Bank.save


def _save(self, *a, **k):
    r = _orig_save(self, *a, **k)
    if STORE is not None:
        try:
            with open(C.SAVE_FILE) as f:
                STORE.setItem(KEY, f.read())
        except Exception:
            pass
    return r


bank_mod.Bank.save = _save

# Doris: no threads in the browser, so load her pre-drawn frames straight away.
from casino import doris  # noqa: E402


class _Ready:
    def __init__(self):
        self.flag = False

    def is_set(self):
        return self.flag

    def set(self):
        self.flag = True


def _warm_up(look, height):
    ev = _Ready()
    folder = os.path.join(HERE, "doris")
    for facing, i, drink in doris._all_keys():
        name = f"doris{doris.ART_VERSION}_{look}_{height}_{facing}_{i}_{int(drink)}.png"
        key = ((look, i, height, 1, drink) if facing == 1 else
               (look, "rear", i, height, drink))
        try:
            doris._frames[key] = pygame.image.load(os.path.join(folder, name))
        except Exception:
            pass
    ev.set()
    return ev


doris.warm_up = _warm_up

# Sound effects: the desktop game makes them with numpy; here they come pre-made.
from casino import sound  # noqa: E402

_orig_sounds = sound.Sounds.__init__


def _sounds_init(self, enabled=True):
    _orig_sounds(self, enabled)
    folder = os.path.join(HERE, "sfx")
    for name in os.listdir(folder) if os.path.isdir(folder) else []:
        if name.endswith(".ogg"):
            try:
                self.sounds[name[:-4].replace("-pygbag", "")] = \
                    pygame.mixer.Sound(os.path.join(folder, name))
            except Exception:
                pass


sound.Sounds.__init__ = _sounds_init

from casino import app as app_mod  # noqa: E402
from casino.app import App, watermark  # noqa: E402

# The page already stretches the canvas to fit, and SDL's own scaling on top of
# that would scale every click a second time, so draw at the casino's real size.
_set_mode = pygame.display.set_mode


def _plain_set_mode(size=(0, 0), flags=0, *a, **k):
    return _set_mode(size, flags & ~(pygame.SCALED | pygame.RESIZABLE), *a, **k)


pygame.display.set_mode = _plain_set_mode

# The browser page sizes the canvas; don't try to move or resize a desktop window.
App._fit_window = lambda self: None


def _fullscreen(self, save=True):
    try:
        import platform as _pf
        doc = _pf.window.document
        if doc.fullscreenElement:
            doc.exitFullscreen()
        else:
            doc.documentElement.requestFullscreen()
    except Exception:
        pass


App.toggle_fullscreen = _fullscreen


# The browser scales mouse positions twice over (once for the page, once more
# inside SDL), so read where the pointer really is on the canvas from the page.
_TRACK = """
(function () {
  if (window.__rc_track) return;
  window.__rc_track = true;
  window.__rc_x = -1; window.__rc_y = -1;
  function at(e) {
    var c = document.getElementById("canvas");
    if (!c) return;
    var r = c.getBoundingClientRect();
    if (!r.width || !r.height) return;
    window.__rc_x = Math.round((e.clientX - r.left) * 1600 / r.width);
    window.__rc_y = Math.round((e.clientY - r.top) * 1000 / r.height);
  }
  ["pointerdown", "pointermove", "pointerup", "mousedown", "mousemove", "mouseup"].forEach(function (t) {
    document.addEventListener(t, at, true);
  });
})();
"""
try:
    import platform as _pf
    _pf.window.eval(_TRACK)
    _WIN = _pf.window
except Exception:
    _WIN = None

_MOUSE = (pygame.MOUSEMOTION, pygame.MOUSEBUTTONDOWN, pygame.MOUSEBUTTONUP)


def _fix_pos(ev):
    if _WIN is None or ev.type not in _MOUSE:
        return ev
    try:
        x, y = int(_WIN.__rc_x), int(_WIN.__rc_y)
    except Exception:
        return ev
    if x < 0:
        return ev
    d = dict(ev.dict)
    d["pos"] = (max(0, min(C.WIDTH - 1, x)), max(0, min(C.HEIGHT - 1, y)))
    return pygame.event.Event(ev.type, d)


async def main():
    app = App()
    frames = 0
    while app.running:
        # The page lays the canvas out before the casino has its real size,
        # so ask it to lay it out again once the first frames are drawn.
        frames += 1
        if frames in (5, 30, 120) and _WIN is not None:
            try:
                _WIN.window_resize()
            except Exception:
                pass
        dt = min(0.05, app.clock.tick(C.FPS) / 1000.0)
        app.time += dt
        for ev in pygame.event.get():
            if ev.type == pygame.QUIT:
                continue
            ev = _fix_pos(ev)
            if ev.type in (pygame.MOUSEMOTION, pygame.MOUSEBUTTONDOWN, pygame.MOUSEBUTTONUP):
                app.mouse = ev.pos
            if app.modal:
                app.modal.handle(ev, app.sounds)
                if app.modal and app.modal.done:
                    app.modal = None
            elif not app.status.handle(ev):
                app.scene.handle(ev)
        app.scene.update(dt)
        app.status.update(dt)
        app.sounds.lobby_ambience(app.scene_name == "lobby")
        app.toast.update(dt)
        app.scene.draw(app.screen)
        app.status.draw(app.screen)
        app.screen.blit(*watermark())
        if app.modal:
            app.modal.draw(app.screen, app.mouse)
        app.toast.draw(app.screen)
        pygame.display.flip()
        await asyncio.sleep(0)
    app.remember()
    # "Exit" in a web page: start a fresh visit instead of a dead canvas.
    try:
        import platform as _pf
        _pf.window.location.reload()
    except Exception:
        pass


asyncio.run(main())
