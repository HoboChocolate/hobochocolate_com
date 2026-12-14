# Render the game's synthesized sound effects to WAV files for the browser build.
import os, sys, wave
os.environ["SDL_AUDIODRIVER"] = "dummy"; os.environ["SDL_VIDEODRIVER"] = "dummy"
game, out = sys.argv[1], sys.argv[2]
sys.path.insert(0, game)
import numpy as np
import pygame
from casino import sound
captured = {}
orig = pygame.sndarray.make_sound
def grab(arr):
    snd = orig(arr)
    captured[id(snd)] = arr
    return snd
pygame.sndarray.make_sound = grab
pygame.mixer.init(sound.RATE, -16, 2, 512)
s = sound.Sounds(True)
os.makedirs(out, exist_ok=True)
for name, snd in s.sounds.items():
    arr = captured[id(snd)]
    with wave.open(os.path.join(out, name + ".wav"), "wb") as w:
        w.setnchannels(2); w.setsampwidth(2); w.setframerate(sound.RATE)
        w.writeframes(np.ascontiguousarray(arr, dtype=np.int16).tobytes())
print(len(s.sounds), "sounds")
