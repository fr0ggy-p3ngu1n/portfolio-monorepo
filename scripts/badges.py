"""Generate the committed README badges in docs/badges/.

Badges are committed SVGs (not shields.io links) so they load even when
shields.io doesn't. Same flat style as the Sprout and ClearPath repos.

usage: python3 scripts/badges.py
"""
import json
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'badges'
COLOR = '#EC4899'  # brand pink (brand/README.md)

# Approximate Verdana 11px advance widths, enough to size the boxes
WIDTHS = {
    **dict.fromkeys('ABCDEFGHKNOPRSTUVXYZ', 7.0), **dict.fromkeys('JL', 6.2),
    'I': 4.2, 'M': 8.5, 'W': 10.5, 'Q': 7.8,
    **dict.fromkeys('abcdeghnopquvxyz', 6.6), 'f': 3.9, 'i': 3.1, 'j': 3.4,
    'l': 3.1, 'm': 10.6, 'r': 4.7, 's': 5.7, 't': 4.3, 'w': 9.0, 'k': 6.2,
    **dict.fromkeys('0123456789', 7.0), ' ': 3.9, '.': 3.9, ':': 4.5,
    '-': 4.6, '(': 4.5, ')': 4.5,
}


def text_width(text):
    return sum(WIDTHS.get(c, 6.6) for c in text)


def badge(name, label, value, icon=None):
    icon_w = 17 if icon else 0
    label_w = round(text_width(label) + 10 + icon_w)
    value_w = round(text_width(value) + 10)
    image = (f'<image x="5" y="3" width="14" height="14" href="{icon}"/>'
             if icon else '')
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{label_w + value_w}" height="20" role="img" aria-label="{label}: {value}">'
        f'<title>{label}: {value}</title>'
        f'<g shape-rendering="crispEdges"><rect width="{label_w}" height="20" fill="#555"/>'
        f'<rect x="{label_w}" width="{value_w}" height="20" fill="{COLOR}"/></g>'
        '<g fill="#fff" text-anchor="middle" font-family="Verdana,Geneva,DejaVu Sans,sans-serif" text-rendering="geometricPrecision" font-size="110">'
        f'{image}'
        f'<text x="{(icon_w + (label_w - icon_w) / 2) * 10:.0f}" y="140" textLength="{text_width(label) * 10:.0f}" transform="scale(.1)">{label}</text>'
        f'<text x="{(label_w + value_w / 2) * 10:.0f}" y="140" textLength="{text_width(value) * 10:.0f}" transform="scale(.1)">{value}</text>'
        '</g></svg>'
    )
    (OUT / f'{name}.svg').write_text(svg)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    badge('site-live', 'site', 'live')
    badge('web-react', 'web', 'React 19 + Vite')
    badge('api-hono', 'api', 'Hono on Workers')
    badge('hosting-cloudflare', 'hosting', 'Cloudflare')
