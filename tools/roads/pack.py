"""Packs photo scans of road surfaces for the game.

  python3 pack.py <folder with one folder per scan> <output folder>

Every scan holds diff.jpg, nor.jpg (OpenGL) and arm.jpg (occlusion, roughness, metal).
Writes <n>c.webp, the colour with its mean brought to one common value so the shader
sets the tone, and <n>d.webp, three grey tiles above each other: normal x, normal y and
roughness. Grey keeps the full resolution that lossy colour would halve.
"""
import sys
import numpy as np
from PIL import Image

LAYERS = ['asphalt_04', 'asphalt_pit_lane', 'aerial_asphalt_01', 'gravel_ground_01', 'dry_ground_rocks']
SIZE, MEAN = 1024, .18


def linear(a):
    return np.where(a <= .04045, a / 12.92, ((a + .055) / 1.055) ** 2.4)


def encoded(a):
    a = np.clip(a, 0, 1)
    return np.where(a <= .0031308, a * 12.92, 1.055 * a ** (1 / 2.4) - .055)


def read(path):
    return np.asarray(Image.open(path).convert('RGB').resize((SIZE, SIZE), Image.LANCZOS), np.float32) / 255


src, out = sys.argv[1:3]
for i, name in enumerate(LAYERS):
    c = linear(read(f'{src}/{name}/diff.jpg'))
    lum = c @ np.array([.2126, .7152, .0722], np.float32)
    c *= MEAN / lum.mean()
    Image.fromarray((encoded(c) * 255 + .5).astype(np.uint8)).save(f'{out}/{i}c.webp', quality=80, method=6)
    n, r = read(f'{src}/{name}/nor.jpg'), read(f'{src}/{name}/arm.jpg')
    d = np.concatenate([n[..., 0], n[..., 1], r[..., 1]])
    Image.fromarray((d * 255 + .5).astype(np.uint8), 'L').save(f'{out}/{i}d.webp', quality=66, method=6)
    print('WROTE', name, 'mean', lum.mean().round(3), 'roughness', r[..., 1].mean().round(2), 'tint', (c.mean((0, 1)) / MEAN).round(2))
