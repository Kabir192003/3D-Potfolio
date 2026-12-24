"""Packs photo scans of road surfaces for the game.

  python3 pack.py <folder with one folder per scan> <output folder>

Every scan holds diff.jpg, nor.jpg (OpenGL) and arm.jpg (occlusion, roughness, metal).
Writes <n>c.webp, the colour with its mean brought to one common value so the shader
sets the tone, and <n>d.webp, three grey tiles above each other: normal x, normal y and
roughness. Grey keeps the full resolution that lossy colour would halve.
"""
import os
import sys
import numpy as np
from PIL import Image

# The last three belong to the race circuit: its tarmac, the gravel traps and painted concrete.
LAYERS = ['asphalt_pit_lane', 'aerial_asphalt_01', 'gravel_ground_01', 'dry_ground_rocks', 'asphalt_track', 'gravel_floor', 'painted_concrete_02']
SIZE, MEAN = int(os.environ.get('SIZE', 1024)), .18  # tools/fine/pack.py asks for more


def linear(a):
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def encoded(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def read(path):
    return np.asarray(Image.open(path).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS), np.float32) / 255


def surface(name, src):
    """Colour, both slopes and roughness of one scan, 0 to 1."""
    c = linear(read(f'{src}/{name}/diff.jpg'))
    lum = c @ np.array([.2126, .7152, .0722], np.float32)
    n, r = read(f'{src}/{name}/nor.jpg'), read(f'{src}/{name}/arm.jpg')
    return encoded(c * MEAN / lum.mean()), n[..., 0], n[..., 1], r[..., 1]


if __name__ == '__main__':
    src, out = sys.argv[1:3]
    for i, name in enumerate(LAYERS):
        c, *d = surface(name, src)
        Image.fromarray((c * 255 + .5).astype(np.uint8)).save(f'{out}/{i}c.webp', quality=80, method=6)
        Image.fromarray((np.concatenate(d) * 255 + .5).astype(np.uint8), 'L').save(f'{out}/{i}d.webp', quality=66, method=6)
        print('WROTE', name, 'roughness', d[2].mean().round(2))
