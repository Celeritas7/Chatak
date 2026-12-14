#!/usr/bin/env python3
"""Writes css/themes.css from the colour tokens used in index.html.

index.html never names a colour directly. Each colour is a token named after
what it paints and its Classic value: --bg-XXXXXX (fills), --fg-XXXXXX (text)
and --ln-XXXXXX (lines, borders, outlines). Classic maps every token back to
its own value, so it looks exactly like the app did before themes. Monsoon,
Price tag and Night derive their values from the Classic colour with the
rules below, plus a few hand-set ones.

Run from the repo root after adding a colour to index.html:
    python3 scripts/gen-themes.py
"""
import colorsys, re, pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
HTML = (ROOT / 'index.html').read_text(encoding='utf-8')
TOKENS = sorted(set(re.findall(r'--(bg|fg|ln)-([0-9A-F]{6})\b', HTML)))

def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))
def hexs(r, g, b): return '#%02X%02X%02X' % tuple(round(max(0, min(1, v)) * 255) for v in (r, g, b))
def hsl(h):
    r, g, b = rgb(h); hh, l, s = colorsys.rgb_to_hls(r, g, b); return hh * 360, s, l
def mk(h, s, l): return hexs(*colorsys.hls_to_rgb((h % 360) / 360, max(0, min(1, l)), max(0, min(1, s))))

def family(h):
    hue, s, l = hsl(h)
    r, g, b = rgb(h); chroma = max(r, g, b) - min(r, g, b)
    if chroma < 0.07 or s < 0.12: return 'neutral'
    if 140 <= hue < 185: return 'green'
    if hue < 20 or hue >= 330: return 'red'
    if 20 <= hue < 65: return 'amber'
    if 185 <= hue < 260: return 'blue'
    return 'other'

# ---------- Monsoon: cool, teal and indigo ----------
def monsoon(cls, h):
    if h == 'FFFFFF': return '#FFFFFF'
    hue, s, l = hsl(h); f = family(h)
    if f == 'neutral':
        if cls == 'fg':
            return mk(196, 0.45 if l < 0.2 else 0.16, l - 0.03 if l < 0.6 else l)
        if l > 0.97: return mk(196, 0.3, 0.975)
        return mk(196, 0.45 if l < 0.2 else 0.22, l)
    if f == 'green':
        if l > 0.8: return mk(184, min(s, 0.45), l)
        return mk(182, min(1, s + 0.05), l - 0.02)
    return '#' + h

# ---------- Price tag: shop yellow, black lines, red marks ----------
def pricetag(cls, h):
    if h == 'FFFFFF': return '#FFFFFF'
    hue, s, l = hsl(h); f = family(h)
    if f == 'neutral':
        if cls == 'ln': return '#111111' if l < 0.86 else '#CFCBBE'
        if cls == 'fg':
            if l < 0.2: return '#111111'
            return mk(50, 0.04, l - 0.1 if l < 0.6 else l)
        if l < 0.3: return '#111111'
        if l > 0.96: return mk(50, 0.45, 0.965)
        return mk(50, 0.18, l)
    if f == 'green':
        if l > 0.8: return mk(50, 1.0, max(l, 0.9)) if cls == 'bg' else mk(50, 0.6, 0.62)
        return '#' + h
    if f == 'red':
        if l > 0.8: return '#' + h
        return mk(352, 1.0, min(l, 0.4))
    return '#' + h

# ---------- Night: dark ground, light text ----------
def night(cls, h):
    hue, s, l = hsl(h); f = family(h)
    if cls == 'fg':
        if h == 'FFFFFF': return '#FFFFFF'
        if f == 'neutral': return mk(210, 0.12, min(0.95, 1.0 - l * 0.8))
        return mk(hue, max(0.55, min(s, 0.8)), max(0.72, 1.0 - l * 0.5))
    if cls == 'bg':
        if f == 'neutral':
            if h in ('F6F4F0', 'F8F5F0', 'F7F4EF'): return '#0F1317'
            if l > 0.985: return '#181D23'
            if l > 0.88: return mk(212, 0.14, 0.11 + (1 - l) * 0.75)
            if l > 0.6: return mk(212, 0.12, 0.27)
            return mk(212, 0.18, 0.28 + l * 0.15)
        if l > 0.8: return mk(hue, 0.4, 0.17)
        return mk(hue, s, max(l, 0.3))
    # lines
    if f == 'neutral':
        if l < 0.35: return '#EDF1F4'
        if l > 0.88: return '#2A313A'
        return '#3A434E'
    if l > 0.8: return mk(hue, 0.3, 0.28)
    return mk(hue, min(s, 0.6), max(0.5, l))

# Hand-set values for the frame of the app: sidebar, header, phone tab bar.
FRAME = {
  'classic': {
    'ground': '#F6F4F0', 'ink-rgb': '28,26,23', 'glass': 'rgba(255,255,255,0.72)', 'knob': '#FFFFFF',
    'side-bg': '#FFFFFF', 'side-ink': '#1C1A17', 'side-line': '#EAE5DD', 'side-sub': '#6F6A62',
    'side-act-bg': '#F1EDE6', 'side-act-ink': '#1C1A17', 'side-act-bar': 'transparent',
    'side-btn-bg': '#1C1A17', 'side-btn-ink': '#FFFFFF',
    'side-card-bg': '#F3F7F5', 'side-card-line': '#E1EDE8', 'side-card-ink': '#14684E', 'side-card-sub': '#5E6B66', 'side-link': '#0F6B4F',
    'head-bg': 'rgba(246,244,240,0.92)', 'head-line': '#EAE5DD',
    'tab-bg': 'rgba(255,255,255,0.97)', 'tab-line': '#EAE5DD', 'tab-act': '#0E6B4E', 'tab-ink': '#6F6A62',
    'brand-btn': '#17916B', 'add-bg': '#1C1A17', 'add-ink': '#FFFFFF',
    'font-body': "'Plus Jakarta Sans',system-ui,sans-serif", 'font-head': "'Plus Jakarta Sans',system-ui,sans-serif",
    'font-num': "'IBM Plex Mono',monospace",
  },
  'monsoon': {
    'ground': '#ECF1F3', 'ink-rgb': '16,35,42', 'glass': 'rgba(255,255,255,0.78)', 'knob': '#FFFFFF',
    'side-bg': 'linear-gradient(170deg,#0B3A38 0%,#12304A 100%)', 'side-ink': '#F2FAFB', 'side-line': 'transparent', 'side-sub': '#A9CBD0',
    'side-act-bg': 'rgba(255,255,255,0.12)', 'side-act-ink': '#FFFFFF', 'side-act-bar': '#4FC6D9',
    'side-btn-bg': '#4FC6D9', 'side-btn-ink': '#062A30',
    'side-card-bg': 'rgba(255,255,255,0.08)', 'side-card-line': 'rgba(255,255,255,0.14)', 'side-card-ink': '#CDEFF2', 'side-card-sub': '#A9CBD0', 'side-link': '#7FDCEA',
    'head-bg': 'rgba(236,241,243,0.92)', 'head-line': '#D5E0E4',
    'tab-bg': 'rgba(255,255,255,0.97)', 'tab-line': '#D5E0E4', 'tab-act': '#0F5257', 'tab-ink': '#4A5E66',
    'brand-btn': '#0F5257', 'add-bg': '#0B3A38', 'add-ink': '#FFFFFF',
    'font-body': "'Plus Jakarta Sans',system-ui,sans-serif", 'font-head': "'Outfit','Plus Jakarta Sans',system-ui,sans-serif",
    'font-num': "'IBM Plex Mono',monospace",
  },
  'pricetag': {
    'ground': '#F3F2EC', 'ink-rgb': '17,17,17', 'glass': 'rgba(255,255,255,0.8)', 'knob': '#FFFFFF',
    'side-bg': '#FFD400', 'side-ink': '#111111', 'side-line': '#111111', 'side-sub': '#3A3300',
    'side-act-bg': '#111111', 'side-act-ink': '#FFD400', 'side-act-bar': '#C8001A',
    'side-btn-bg': '#C8001A', 'side-btn-ink': '#FFFFFF',
    'side-card-bg': 'rgba(255,255,255,0.6)', 'side-card-line': '#111111', 'side-card-ink': '#111111', 'side-card-sub': '#3A3300', 'side-link': '#111111',
    'head-bg': '#FFD400', 'head-line': '#111111',
    'tab-bg': '#111111', 'tab-line': '#111111', 'tab-act': '#FFD400', 'tab-ink': '#C9C4B0',
    'brand-btn': '#C8001A', 'add-bg': '#111111', 'add-ink': '#FFFFFF',
    'font-body': "'Barlow',system-ui,sans-serif", 'font-head': "'Barlow Condensed','Barlow',system-ui,sans-serif",
    'font-num': "'Barlow Condensed','Barlow',system-ui,sans-serif",
  },
  'night': {
    'ground': '#0F1317', 'ink-rgb': '237,241,244', 'glass': 'rgba(24,29,35,0.78)', 'knob': '#FFFFFF',
    'side-bg': '#12171C', 'side-ink': '#EDF1F4', 'side-line': '#2A313A', 'side-sub': '#A3ADB8',
    'side-act-bg': '#1C3029', 'side-act-ink': '#7EEBC0', 'side-act-bar': '#34D399',
    'side-btn-bg': '#34D399', 'side-btn-ink': '#062A1D',
    'side-card-bg': '#181D23', 'side-card-line': '#2A313A', 'side-card-ink': '#7EEBC0', 'side-card-sub': '#A3ADB8', 'side-link': '#7EEBC0',
    'head-bg': 'rgba(15,19,23,0.92)', 'head-line': '#2A313A',
    'tab-bg': 'rgba(21,26,31,0.97)', 'tab-line': '#2A313A', 'tab-act': '#7EEBC0', 'tab-ink': '#A3ADB8',
    'brand-btn': '#0E6B4E', 'add-bg': '#3A4654', 'add-ink': '#FFFFFF',
    'font-body': "'Plus Jakarta Sans',system-ui,sans-serif", 'font-head': "'Plus Jakarta Sans',system-ui,sans-serif",
    'font-num': "'IBM Plex Mono',monospace",
  },
}

# A few tokens where the rule above isn't the right call.
OVERRIDES = {
  'monsoon': {'bg-0E6B4E': '#0F5257', 'fg-0E6B4E': '#0F5257', 'fg-0F6B4F': '#0F5257', 'bg-1C1A17': '#0B3A38'},
  'pricetag': {'bg-1C1A17': '#111111', 'bg-F1EDE6': '#FFF1A6'},
  'night': {'bg-0E6B4E': '#0E6B4E', 'bg-1C1A17': '#3A4654', 'bg-2A2723': '#46525F', 'bg-4A463F': '#55616E', 'fg-1C1A17': '#EDF1F4',
            'fg-6F6A62': '#A3ADB8', 'bg-F1EDE6': '#1C3029'},
}

RULES = {'classic': lambda c, h: '#' + h, 'monsoon': monsoon, 'pricetag': pricetag, 'night': night}
SEL = {'classic': ':root,[data-theme="classic"]', 'monsoon': '[data-theme="monsoon"]',
       'pricetag': '[data-theme="pricetag"]', 'night': '[data-theme="night"]'}

out = ['/* Generated by scripts/gen-themes.py. Edit that script, not this file. */']
for name, rule in RULES.items():
    lines = [f'{SEL[name]}{{']
    if name == 'night': lines.append('  color-scheme:dark;')
    for k, v in FRAME[name].items(): lines.append(f'  --{k}:{v};')
    for cls, h in TOKENS:
        key = f'{cls}-{h}'
        lines.append(f'  --{key}:{OVERRIDES.get(name, {}).get(key) or rule(cls, h)};')
    lines.append('}')
    out.append('\n'.join(lines))
out.append('h1,h2,h3{font-family:var(--font-head);}')
out.append('[data-theme="pricetag"] h1,[data-theme="pricetag"] h2,[data-theme="pricetag"] h3{letter-spacing:0 !important;text-transform:none;}')
(ROOT / 'css').mkdir(exist_ok=True)
(ROOT / 'css' / 'themes.css').write_text('\n\n'.join(out) + '\n', encoding='utf-8')
print(f'css/themes.css: {len(TOKENS)} colour tokens x {len(RULES)} themes')
