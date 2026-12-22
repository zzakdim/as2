"""Export the code-drawn buildings and scenery from art.py to game/art.js.

Units come pre-split into animation layers in game/units.js (from the battle test).
Run: python3 historical_td/art/export_art.py
"""
import json, pathlib, sys
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
from art import *  # noqa
import art_more as am  # noqa

STONE = globals().get('STONE', '#d8cbb0')


def levy_hut():
    s = shadow(56, 13)
    s += p("M-44,0 L-44,-38 L40,-38 L40,0 Z", "#e7d7b0")
    s += ns("M14,-38 L40,-38 L40,0 L14,0 Z", "#c9b48a", 0.9)
    for xx in (-44, -16, 14, 40):
        s += f'<path d="M{xx},0 L{xx},-38" fill="none" stroke="#6b4a2c" stroke-width="3"/>'
    s += p("M-44,-20 L40,-20", "none", 'stroke="#6b4a2c" stroke-width="2.4"')
    s += p("M-8,0 L-8,-26 L8,-26 L8,0 Z", "#3a2418")
    s += p("M-30,-30 L-20,-30 L-20,-22 L-30,-22 Z", "#3a2418", 'stroke-width="1.6"')
    # thatch
    s += p("M-56,-32 Q-30,-84 -2,-86 Q26,-84 52,-32 Q0,-42 -56,-32 Z", "#d9a84a")
    s += ns("M-2,-86 Q26,-84 52,-32 Q30,-36 14,-37 Q14,-64 -2,-86 Z", "#b8862e", 0.9)
    for xx in range(-46, 46, 9):
        s += f'<path d="M{xx},-36 L{xx+5},-48" fill="none" stroke="#a6782a" stroke-width="1.4"/>'
    # pitchfork + hay
    s += p("M52,4 Q62,-14 74,4 Z", "#e6c35c")
    s += p("M58,-26 L66,4", "none", 'stroke="#6e4527" stroke-width="2.6"')
    s += p("M52,-34 L56,-24 M57,-36 L59,-25 M62,-35 L62,-26", "none", 'stroke="#7f8a94" stroke-width="2"')
    return s


def gate():
    s = shadow(70, 14)
    s += p("M-60,0 L-60,-100 L60,-100 L60,0 Z", STONE)
    s += ns("M24,-100 L60,-100 L60,0 L24,0 Z", "#b3a487", 0.9)
    s += p("M-20,0 L-20,-44 Q0,-70 20,-44 L20,0 Z", "#3a2418")
    for xx in (-13, -5, 3, 11):
        s += f'<path d="M{xx},0 L{xx},-50" fill="none" stroke="#7f8a94" stroke-width="2"/>'
    for yy in (-10, -22, -34):
        s += f'<path d="M-19,{yy} L19,{yy}" fill="none" stroke="#7f8a94" stroke-width="2"/>'
    m = "M-66,-100"
    for i in range(8):
        x = -66 + i * 17
        m += f" L{x},-114 L{x+9},-114 L{x+9},-100 L{x+17},-100"
    m += " L70,-100 L70,-94 L-66,-94 Z"
    s += p(m, "#e7dcc4")
    for yy in range(-88, 0, 14):
        s += f'<path d="M-58,{yy} L58,{yy}" fill="none" stroke="#8f8068" stroke-width="1.3"/>'
    s += p("M-48,-80 L-32,-80 L-32,-50 L-40,-56 L-48,-50 Z", "#7a2bb0")
    s += p("M32,-80 L48,-80 L48,-50 L40,-56 L32,-50 Z", "#7a2bb0")
    return s


def cave():
    s = shadow(60, 12)
    s += p("M-64,0 Q-60,-70 0,-78 Q60,-70 64,0 Z", "#9b8f80")
    s += ns("M10,-77 Q60,-70 64,0 L28,0 Q34,-50 10,-77 Z", "#7a7064", 0.9)
    s += p("M-30,0 Q-28,-44 0,-48 Q28,-44 30,0 Z", "#2b1b14")
    s += p("M-20,-40 L-14,-28 L-8,-40 M8,-40 L14,-28 L20,-40", "none", 'stroke="#e8d6ae" stroke-width="2"')
    return s


def bush():
    return ('<path d="M-16,0 Q-22,-12 -10,-16 Q-6,-26 6,-20 Q18,-22 18,-8 Q22,0 14,2 Z" fill="#6f9340"/>'
            '<path d="M-8,-14 Q0,-20 8,-14" fill="none" stroke="#a3c063" stroke-width="2" />')


def pine(h=1.0):
    s = shadow(16, 5)
    s += p(f"M-2,0 L-2,{-12*h} L2,{-12*h} L2,0 Z", "#6b4a2c", 'stroke-width="2"')
    for i, (w, y0, y1) in enumerate([(22, -12, -44), (18, -32, -64), (13, -52, -84)]):
        s += p(f"M{-w},{y0*h} L0,{y1*h} L{w},{y0*h} Z", "#4f7a3a")
        s += ns(f"M0,{y1*h} L{w},{y0*h} L{w*0.3:.1f},{y0*h} Z", "#3a5e2b", 0.9)
    return s


def pine_snow(h=1.1):
    s = shadow(16, 5)
    s += p(f"M-2,0 L-2,{-12*h} L2,{-12*h} L2,0 Z", "#6b4a2c", 'stroke-width="2"')
    for i, (w, y0, y1) in enumerate([(22, -12, -44), (18, -32, -64), (13, -52, -84)]):
        s += p(f"M{-w},{y0*h} L0,{y1*h} L{w},{y0*h} Z", "#3f6a44")
        s += ns(f"M0,{y1*h} L{w},{y0*h} L{w*0.3:.1f},{y0*h} Z", "#2e5034", 0.9)
        # snow on each tier
        s += p(f"M{-w*0.55:.1f},{(y0 + (y1 - y0) * 0.45)*h:.1f} L0,{y1*h} L{w*0.55:.1f},{(y0 + (y1 - y0) * 0.45)*h:.1f} Q{w*0.2:.1f},{(y0 + (y1 - y0) * 0.36)*h:.1f} 0,{(y0 + (y1 - y0) * 0.5)*h:.1f} Q{-w*0.25:.1f},{(y0 + (y1 - y0) * 0.36)*h:.1f} {-w*0.55:.1f},{(y0 + (y1 - y0) * 0.45)*h:.1f} Z", "#f4f8fa", 'stroke-width="1.6"')
    return s


def snowrock(sz=1.1):
    return (rock(sz) + p(f"M{-13*sz:.1f},{-10*sz:.1f} L{-2*sz:.1f},{-17*sz:.1f} L{12*sz:.1f},{-12*sz:.1f} Q{4*sz:.1f},{-9*sz:.1f} {-2*sz:.1f},{-11*sz:.1f} Q{-8*sz:.1f},{-8*sz:.1f} {-13*sz:.1f},{-10*sz:.1f} Z", "#f4f8fa", 'stroke-width="1.6"'))


def cactus():
    s = shadow(12, 4)
    s += p("M-5,0 L-5,-40 Q0,-46 5,-40 L5,0 Z", "#6f9a4a")
    s += p("M-5,-20 L-14,-20 L-14,-32 Q-10,-36 -8,-32 L-8,-26 L-5,-26", "#6f9a4a", 'stroke-width="2.4"')
    s += p("M5,-14 L13,-14 L13,-28 Q9,-32 7,-28 L7,-20 L5,-20", "#6f9a4a", 'stroke-width="2.4"')
    return s


def palm():
    s = shadow(18, 5)
    s += p("M-3,0 Q-6,-30 2,-62 L7,-61 Q1,-30 4,0 Z", "#9a7448")
    s += p("M-2,-12 L3,-13 M-3,-24 L3,-25 M-2,-36 L4,-37 M0,-48 L5,-49", "none", 'stroke="#6b4a2c" stroke-width="1.8"')
    s += p("M4,-62 Q-14,-74 -34,-58 Q-16,-64 4,-60 Z", "#6f9a4a")
    s += p("M4,-62 Q24,-76 40,-56 Q22,-64 4,-60 Z", "#5f8a3e")
    s += p("M4,-63 Q-6,-86 -22,-86 Q-6,-78 3,-61 Z", "#7fae55")
    s += p("M4,-63 Q18,-88 34,-82 Q16,-76 5,-60 Z", "#6f9a4a")
    s += p("M4,-62 Q-4,-62 -18,-44 Q-2,-54 5,-59 Z", "#5f8a3e")
    s += p("M1,-58 m-3,0 a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0", "#6b4a2c", 'stroke-width="1.4"')
    s += p("M7,-57 m-3,0 a3,3 0 1,0 6,0 a3,3 0 1,0 -6,0", "#6b4a2c", 'stroke-width="1.4"')
    return s


def dune():
    s = shadow(30, 6)
    s += p("M-30,0 Q-12,-22 6,-18 Q22,-14 30,0 Z", "#e2c88e")
    s += ns("M6,-18 Q22,-14 30,0 L10,0 Q14,-10 6,-18 Z", "#c9a96a", 0.9)
    s += p("M-18,-6 Q-8,-12 2,-10", "none", 'stroke="#b8955a" stroke-width="1.6"')
    return s


def skull_rock():
    return (shadow(18, 5) + p("M-18,0 L-14,-14 L-2,-20 L14,-15 L18,0 Z", "#c7a27a") +
            ns("M2,-18 L14,-15 L18,0 L6,0 Z", "#a5825c", 0.9))


ITEMS = {
    # buildings (barracks)
    'b_levy': (levy_hut(), 3.0),
    'b_archery': (archery_range(), 3.0),
    'b_privateer': (pirate_cove(True), 3.2),
    'b_viking': (varangian_hall(), 3.2),
    'b_norman': (knights_keep(True), 3.2),
    'b_comanche': (tipi(), 3.0),
    'b_aztec': (aztec_temple(), 3.0),
    'b_landsknecht': (pavilion(), 3.0),
    'b_crossbow': (am.crossbow_post(), 3.0),
    'b_legion': (legion_camp(), 3.0),
    'b_immortal': (persian_barracks(), 3.0),
    'b_varangian': (am.byzantine_guardhouse(), 3.0),
    'b_samurai': (dojo(), 3.0),
    'b_templar': (am.preceptory(), 3.2),
    'b_siege': (am.trebuchet(), 3.0),
    'plot': (build_plot(), 2.6),
    'flag': (rally_flag(), 1.8),
    'gate': (gate(), 3.0),
    'cave': (cave(), 3.0),
    # scenery
    'cypress': (cypress(1.0), 3.4),
    'cypress_s': (cypress(0.8), 3.4),
    'olive': (olive(1.0), 3.0),
    'rock': (rock(1.0), 2.6),
    'column': (column(0), 3.4),
    'column_b': (column(22), 3.4),
    'bush': (bush(), 2.2),
    'pine': (pine(1.0), 3.0),
    'cactus': (cactus(), 2.6),
    'pine_snow': (pine_snow(), 3.0),
    'snowrock': (snowrock(), 2.6),
    'redrock': (skull_rock(), 2.6),
    'palm': (palm(), 2.6),
    'dune': (dune(), 2.6),
}

out = here.parent / 'game' / 'art.js'
data = {k: {'svg': v[0], 'lw': v[1]} for k, v in ITEMS.items()}
out.write_text('// Generated by art/export_art.py from art/art.py. Do not edit by hand.\n'
               'const ART=' + json.dumps(data, separators=(',', ':')) + ';\n')
print('wrote', out, out.stat().st_size // 1024, 'KB')
