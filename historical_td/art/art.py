"""Code-drawn art kit for the historical TD mockup. Every sprite is a function
that returns SVG markup, drawn around its feet at (0,0), about 100 units tall."""

OUT = "#2b1b14"


def g(body, x=0, y=0, s=1.0, flip=False, lw=3.0):
    sx = -s if flip else s
    return (f'<g transform="translate({x:.1f},{y:.1f}) scale({sx:.3f},{s:.3f})" '
            f'stroke="{OUT}" stroke-width="{lw}" stroke-linejoin="round" stroke-linecap="round">'
            f'{body}</g>')


def p(d, fill, extra=""):
    return f'<path d="{d}" fill="{fill}" {extra}/>'


def ns(d, fill, op=1.0):
    """no-stroke shape (shade / highlight)"""
    return f'<path d="{d}" fill="{fill}" stroke="none" opacity="{op}"/>'


def c(cx, cy, r, fill, extra=""):
    return f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{fill}" {extra}/>'


def e(cx, cy, rx, ry, fill, extra=""):
    return f'<ellipse cx="{cx}" cy="{cy}" rx="{rx}" ry="{ry}" fill="{fill}" {extra}/>'


def shadow(rx=28, ry=8):
    return f'<ellipse cx="0" cy="1" rx="{rx}" ry="{ry}" fill="#000" opacity="0.22" stroke="none"/>'


def eyes(y=-70, dx=8, r=3.4, col=OUT, brow=True, angry=False):
    s = ""
    for sx in (-1, 1):
        x = sx * dx
        s += f'<ellipse cx="{x}" cy="{y}" rx="{r}" ry="{r*1.2:.1f}" fill="{col}" stroke="none"/>'
        s += f'<circle cx="{x+1}" cy="{y-1.4}" r="{r*0.38:.1f}" fill="#fff" stroke="none"/>'
        if brow:
            if angry:
                s += f'<path d="M{x-5*sx},{y-9} L{x+5*sx},{y-6}" fill="none" stroke-width="2.6"/>'
            else:
                s += f'<path d="M{x-5},{y-8} Q{x},{y-10} {x+5},{y-8}" fill="none" stroke-width="2.4"/>'
    return s


def T(name):
    return f"<!--part:{name}-->"


def legs(trouser, boot, top=-12):
    return (T("legL") + p(f"M-12,{top} L-12,-3 L-3,-3 L-3,{top} Z", trouser) + e(-8, -1, 7, 4, boot) +
            T("legR") + p(f"M3,{top} L3,-3 L12,-3 L12,{top} Z", trouser) + e(8, -1, 7, 4, boot) + T("body"))


SKIN = "#d6a06c"
SKIN_SH = "#b57f50"


# ---------------------------------------------------------------- heroes

def immortal():
    s = T("shadow") + shadow() + T("weapon")
    # spear behind
    s += p("M27,-124 L33,-124 L33,2 L27,2 Z", "#7a4a2a")
    s += p("M30,-142 L36,-122 L24,-122 Z", "#dfe5ea")
    s += c(30, 5, 6, "#e3b23c")
    s += T("body")
    # quiver on back
    s += p("M-30,-62 L-18,-66 L-10,-34 L-22,-30 Z", "#8a4b2c")
    s += p("M-31,-62 L-34,-74 M-27,-64 L-28,-77 M-23,-65 L-21,-77", "none", 'stroke-width="2.2"')
    s += legs("#6b3f2a", "#3a2418")
    # robe
    s += p("M-19,-48 Q-24,-24 -26,-8 L26,-8 Q24,-24 19,-48 Z", "#2f63ad")
    s += ns("M6,-48 L19,-48 Q24,-24 26,-8 L10,-8 Z", "#1f4685", 0.9)
    s += p("M-26,-8 L26,-8 L25,-15 L-25,-15 Z", "#e6b845")
    s += p("M-3,-46 L3,-46 L3,-15 L-3,-15 Z", "#e6b845", 'stroke-width="1.6"')
    for (x, y) in [(-13, -36), (12, -36), (-17, -24), (16, -24)]:
        s += c(x, y, 2.6, "#f1e6c8", 'stroke="none"')
    s += p("M-21,-33 L21,-33 L21,-28 L-21,-28 Z", "#8d2f26", 'stroke-width="2"')
    # spear arm
    s += e(25, -36, 7, 8, "#2f63ad")
    s += T("weapon") + c(29, -40, 5.5, SKIN) + T("body")
    # hood drape behind head
    s += p("M-26,-74 Q-30,-52 -20,-46 L20,-46 Q30,-52 26,-74 Z", "#efe3c6")
    # head
    s += c(0, -72, 23, SKIN)
    s += ns("M8,-93 A23,23 0 0 1 22,-62 Q14,-74 8,-93 Z", SKIN_SH, 0.8)
    # beard
    s += p("M-16,-68 Q-20,-46 0,-40 Q20,-46 16,-68 Q9,-60 0,-61 Q-9,-60 -16,-68 Z", "#2a1a14")
    for (x, y) in [(-9, -52), (0, -48), (9, -52), (-4, -57), (5, -57)]:
        s += c(x, y, 2.3, "#4b3429", 'stroke="none"')
    s += p("M-9,-62 Q0,-66 9,-62", "none", 'stroke-width="3.4"')
    s += eyes(-74)
    # tiara hood
    s += p("M-25,-73 Q-28,-104 0,-104 Q28,-104 25,-73 Q18,-84 0,-85 Q-18,-84 -25,-73 Z", "#efe3c6")
    s += ns("M6,-103 Q26,-100 25,-75 Q20,-82 10,-84 Z", "#d4c19a", 0.9)
    s += p("M-24,-79 Q0,-92 24,-79 L23,-74 Q0,-86 -23,-74 Z", "#e6b845", 'stroke-width="2"')
    # wicker shield (front)
    s += p("M-44,-60 Q-30,-66 -16,-60 L-16,-14 Q-30,-6 -44,-14 Z", "#cfa458")
    for yy in range(-54, -14, 7):
        s += f'<path d="M-43,{yy} Q-30,{yy-4} -17,{yy}" fill="none" stroke="#97712f" stroke-width="1.8"/>'
    s += '<path d="M-30,-63 L-30,-9" fill="none" stroke="#97712f" stroke-width="2.2"/>'
    s += p("M-44,-60 Q-30,-66 -16,-60 L-16,-14 Q-30,-6 -44,-14 Z", "none")
    return s


def varangian(gold=False):
    steel = "#e0b84a" if gold else "#b9c3cb"
    steel_sh = "#b8902a" if gold else "#8d99a3"
    s = T("shadow") + shadow() + T("weapon")
    # dane axe behind
    s += p("M23,-122 L29,-122 L25,2 L19,2 Z", "#6e4527")
    s += p("M28,-128 Q54,-124 54,-96 Q44,-104 28,-102 Z", "#d7dee4")
    s += ns("M30,-124 Q48,-120 50,-104 Q42,-108 30,-106 Z", "#fff", 0.45)
    s += T("body")
    # cloak behind
    s += p("M-24,-52 Q-34,-26 -30,-6 L30,-6 Q34,-26 24,-52 Z", "#a8322d")
    s += legs("#5b4a3a", "#3a2a1e")
    s += p("M-12,-10 L-3,-7 M-12,-6 L-3,-3 M3,-10 L12,-7 M3,-6 L12,-3", "none", 'stroke-width="1.5"')
    # mail tunic
    s += p("M-20,-50 L-23,-10 L23,-10 L20,-50 Z", "#a4adb5")
    s += ns("M6,-50 L20,-50 L23,-10 L9,-10 Z", "#7f8a94", 0.85)
    for yy in range(-44, -12, 6):
        for xx in range(-18, 20, 6):
            s += f'<path d="M{xx-2.5},{yy} Q{xx},{yy+3} {xx+2.5},{yy}" fill="none" stroke="#5e6870" stroke-width="1.1"/>'
    s += p("M-22,-30 L22,-30 L22,-25 L-22,-25 Z", "#6b3e22", 'stroke-width="2"')
    s += p("M-3,-31 L3,-31 L3,-24 L-3,-24 Z", "#e6b845", 'stroke-width="1.5"')
    # axe hand
    s += T("weapon") + c(25, -46, 6, SKIN) + T("body")
    # head
    s += c(0, -72, 23, "#e8b88e")
    s += ns("M8,-93 A23,23 0 0 1 22,-62 Q14,-74 8,-93 Z", "#c9946a", 0.8)
    # beard (braided, ginger)
    s += p("M-19,-70 Q-24,-46 -8,-36 L-6,-28 L0,-34 L6,-28 L8,-36 Q24,-46 19,-70 Q10,-60 0,-61 Q-10,-60 -19,-70 Z", "#d4862f")
    s += ns("M4,-60 Q16,-62 18,-66 Q20,-48 8,-38 Z", "#b06a20", 0.9)
    s += p("M-7,-45 L-6,-36 M7,-45 L6,-36", "none", 'stroke-width="1.6"')
    s += p("M-11,-62 Q-4,-58 0,-63 Q4,-58 11,-62 Q6,-67 0,-65 Q-6,-67 -11,-62 Z", "#c0752a", 'stroke-width="2"')
    s += eyes(-75, angry=True)
    # conical helmet
    s += p("M-25,-76 Q-22,-100 0,-114 Q22,-100 25,-76 Z", steel)
    s += ns("M0,-114 Q22,-100 25,-76 L8,-76 Q10,-98 0,-114 Z", steel_sh, 0.85)
    s += ns("M-6,-106 Q-16,-96 -18,-82 L-14,-82 Q-12,-96 -6,-106 Z", "#fff", 0.5)
    s += p("M-26,-80 L26,-80 L26,-74 L-26,-74 Z", steel_sh, 'stroke-width="2"')
    s += p("M-3.5,-76 L3.5,-76 L3,-62 L-3,-62 Z", steel, 'stroke-width="2"')
    # round shield (front)
    s += c(-27, -32, 21, "#ead9b0")
    s += ns("M-27,-32 L-27,-53 A21,21 0 0 0 -48,-32 Z", "#b23a2f")
    s += ns("M-27,-32 L-27,-11 A21,21 0 0 0 -6,-32 Z", "#b23a2f")
    s += c(-27, -32, 21, "none")
    s += c(-27, -32, 21, "none", 'stroke="#7d6c58" stroke-width="2"')
    s += c(-27, -32, 6.5, steel)
    s += c(-28.5, -33.5, 2, "#fff", 'stroke="none" opacity="0.7"')
    return s


def legionary():
    s = T("shadow") + shadow() + T("body")
    s += legs("#8a5a36", "#4a3020")
    # tunic skirt + pteruges
    s += p("M-21,-30 L-24,-12 L24,-12 L21,-30 Z", "#c0392b")
    for xx in range(-18, 20, 6):
        s += p(f"M{xx-2.4},-24 L{xx+2.4},-24 L{xx+2.4},-11 L{xx-2.4},-11 Z", "#7a4a26", 'stroke-width="1.4"')
    # segmentata
    s += p("M-21,-52 L-22,-28 L22,-28 L21,-52 Z", "#c3ccd3")
    s += ns("M8,-52 L21,-52 L22,-28 L10,-28 Z", "#8f9ba5", 0.85)
    for yy in (-46, -40, -34):
        s += f'<path d="M-21,{yy} Q0,{yy+3} 21,{yy}" fill="none" stroke-width="1.8"/>'
    s += '<path d="M0,-52 L0,-28" fill="none" stroke-width="1.6"/>'
    # sword arm + gladius
    s += T("weapon")
    s += p("M27,-74 L33,-74 L32,-44 L28,-44 Z", "#e3e8ec", 'stroke-width="2.2"')
    s += p("M24,-46 L36,-46 L36,-42 L24,-42 Z", "#e3b23c", 'stroke-width="2"')
    s += c(30, -38, 6, SKIN) + T("body")
    # head
    s += c(0, -72, 23, SKIN)
    s += ns("M8,-93 A23,23 0 0 1 22,-62 Q14,-74 8,-93 Z", SKIN_SH, 0.8)
    s += eyes(-71, angry=True)
    s += p("M-6,-56 Q0,-53 6,-56", "none", 'stroke-width="2.4"')
    # galea + cheek guards
    s += p("M-25,-74 Q-26,-102 0,-102 Q26,-102 25,-74 L20,-78 Q0,-88 -20,-78 Z", "#c9d1d7")
    s += ns("M6,-101 Q26,-98 25,-74 L20,-78 Q16,-84 12,-86 Z", "#929ea8", 0.85)
    s += p("M-24,-78 L-16,-78 L-14,-58 L-22,-60 Z", "#c9d1d7", 'stroke-width="2"')
    s += p("M24,-78 L16,-78 L14,-58 L22,-60 Z", "#aeb8c0", 'stroke-width="2"')
    s += p("M-26,-80 Q0,-92 26,-80", "none", 'stroke="#e3b23c" stroke-width="3"')
    # transverse crest
    s += p("M-32,-100 Q-30,-122 0,-124 Q30,-122 32,-100 Q0,-108 -32,-100 Z", "#c0392b")
    for xx in range(-24, 28, 8):
        s += f'<path d="M{xx},-106 L{xx*1.08:.1f},-118" fill="none" stroke="#7f1f17" stroke-width="1.6"/>'
    s += p("M-3,-102 L3,-102 L3,-108 L-3,-108 Z", "#e3b23c", 'stroke-width="1.6"')
    # scutum
    s += T("shield")
    s += p("M-48,-68 Q-30,-74 -10,-68 L-10,-6 Q-30,0 -48,-6 Z", "#b5302a")
    s += ns("M-22,-71 Q-14,-70 -10,-68 L-10,-6 Q-14,-4 -22,-3 Z", "#8a2019", 0.9)
    s += p("M-44,-63 Q-30,-68 -14,-63 L-14,-11 Q-30,-6 -44,-11 Z", "none", 'stroke="#e6b845" stroke-width="2"')
    s += p("M-42,-46 Q-36,-52 -29,-38 M-16,-46 Q-22,-52 -29,-38 M-42,-30 Q-36,-24 -29,-38 M-16,-30 Q-22,-24 -29,-38", "none", 'stroke="#e6b845" stroke-width="2.2"')
    s += c(-29, -38, 6, "#e3b23c", 'stroke-width="2"')
    return s


def samurai():
    s = T("shadow") + shadow() + T("body")
    # sashimono banner
    s += p("M-17,-148 L-13,-148 L-13,-50 L-17,-50 Z", "#4a3020", 'stroke-width="2"')
    s += p("M-13,-146 L12,-146 L12,-108 L-13,-108 Z", "#24345c")
    s += p("M-0.5,-136 L6,-127 L-0.5,-118 L-7,-127 Z", "#f3ead2", 'stroke-width="1.6"')
    s += legs("#24345c", "#2a1f18")
    # kusazuri skirt plates
    s += p("M-24,-30 L-26,-10 L-9,-10 L-8,-30 Z", "#b8342c")
    s += p("M-8,-30 L-9,-10 L9,-10 L8,-30 Z", "#c8443a")
    s += p("M8,-30 L9,-10 L26,-10 L24,-30 Z", "#9a2a23")
    for yy in (-24, -18):
        s += f'<path d="M-25,{yy} L25,{yy}" fill="none" stroke="#24345c" stroke-width="1.6"/>'
    # do (chest)
    s += p("M-20,-52 L-21,-28 L21,-28 L20,-52 Z", "#b8342c")
    s += ns("M7,-52 L20,-52 L21,-28 L9,-28 Z", "#8a221c", 0.9)
    for yy in (-46, -40, -34):
        s += f'<path d="M-20,{yy} L20,{yy}" fill="none" stroke="#24345c" stroke-width="1.8"/>'
    # sode (shoulder plates)
    s += p("M-30,-54 L-19,-54 L-18,-34 L-31,-36 Z", "#9a2a23")
    s += p("M30,-54 L19,-54 L18,-34 L31,-36 Z", "#9a2a23")
    for yy in (-48, -42):
        s += f'<path d="M-30,{yy} L-18,{yy} M18,{yy} L30,{yy}" fill="none" stroke="#24345c" stroke-width="1.4"/>'
    # katana
    s += T("weapon")
    s += p("M26,-40 Q44,-72 58,-108 L61,-106 Q48,-70 30,-38 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M22,-44 L32,-38", "none", 'stroke="#e3b23c" stroke-width="5"')
    s += p("M20,-30 L27,-41", "none", 'stroke="#24345c" stroke-width="5"')
    s += c(24, -36, 6, SKIN) + T("body")
    # head
    s += c(0, -72, 23, SKIN)
    s += ns("M8,-93 A23,23 0 0 1 22,-62 Q14,-74 8,-93 Z", SKIN_SH, 0.8)
    s += eyes(-74, angry=True)
    # menpo (lower mask)
    s += p("M-15,-66 Q-16,-50 0,-47 Q16,-50 15,-66 Q8,-60 0,-61 Q-8,-60 -15,-66 Z", "#7a1f19")
    s += p("M-8,-58 Q0,-62 8,-58", "none", 'stroke="#f3ead2" stroke-width="2"')
    # kabuto: shikoro + bowl
    s += '<g transform="translate(0,-9)">'
    s += p("M-34,-72 Q-34,-84 -22,-86 L22,-86 Q34,-84 34,-72 L26,-66 Q0,-74 -26,-66 Z", "#2d3240")
    s += f'<path d="M-30,-74 Q0,-82 30,-74" fill="none" stroke="#5a6172" stroke-width="1.6"/>'
    s += p("M-22,-84 Q-22,-106 0,-106 Q22,-106 22,-84 Z", "#3a4050")
    s += ns("M6,-105 Q22,-102 22,-85 L12,-85 Z", "#23272f", 0.9)
    for xx in (-12, -4, 4, 12):
        s += f'<path d="M{xx},-104 L{xx*1.3:.1f},-86" fill="none" stroke="#5a6172" stroke-width="1.3"/>'
    # maedate crescent
    s += p("M-26,-122 Q-10,-96 0,-96 Q10,-96 26,-122 Q8,-102 0,-102 Q-8,-102 -26,-122 Z", "#e6b845", 'stroke-width="2"')
    s += c(0, -95, 4, "#e6b845", 'stroke-width="1.8"')
    s += '</g>'
    return s


# ---------------------------------------------------------------- enemies

FUR = "#8d7558"
FUR_SH = "#6a553d"


def jackal(step=0):
    s = T("shadow") + shadow(24, 7) + T("weapon")
    # spear (behind, held forward)
    s += p("M-34,-100 L-30,-100 L-26,2 L-30,2 Z", "#6b4a2c", 'stroke-width="2"')
    s += p("M-32,-116 L-25,-98 L-37,-98 Z", "#7f8a8f", 'stroke-width="2"')
    s += p("M-35,-98 L-26,-96", "none", 'stroke="#c9b48a" stroke-width="3"')
    k = 0
    s += T("legL") + p(f"M-12,-14 L-12,{-3-k} L-4,{-3-k} L-4,-14 Z", FUR_SH) + e(-8, -2 - k, 6, 3.5, "#3b2c20")
    s += T("legR") + p(f"M4,-14 L4,{-3+k} L12,{-3+k} L12,-14 Z", FUR_SH) + e(8, -2 + k, 6, 3.5, "#3b2c20")
    s += T("body")
    # body hunched
    s += p("M-18,-50 Q-26,-30 -20,-12 L20,-12 Q26,-30 18,-50 Z", FUR)
    s += ns("M6,-50 L18,-50 Q26,-30 20,-12 L10,-12 Z", FUR_SH, 0.9)
    s += p("M-16,-46 L16,-46 L19,-22 L-19,-22 Z", "#7b3f26", 'stroke-width="2"')
    s += p("M-20,-22 L20,-22 L16,-8 L-16,-8 Z", "#5d3a22", 'stroke-width="2"')
    for xx in (-9, -3, 3, 9):
        s += f'<path d="M{xx},-47 L{xx},-41" fill="none" stroke="#efe6d2" stroke-width="3"/>'
    s += T("weapon") + c(-30, -40, 5.5, FUR) + T("body")
    # head
    s += p("M-12,-86 L-22,-114 L-2,-90 Z", FUR)
    s += p("M8,-90 L16,-116 L20,-84 Z", FUR)
    s += ns("M-12,-90 L-19,-108 L-6,-92 Z", "#c48a7a")
    s += ns("M10,-92 L15,-110 L17,-88 Z", "#c48a7a")
    s += c(2, -70, 20, FUR)
    s += ns("M10,-88 A20,20 0 0 1 22,-62 Q14,-72 10,-88 Z", FUR_SH, 0.9)
    # snout pointing left
    s += p("M-6,-72 Q-30,-74 -36,-64 Q-34,-56 -20,-56 Q-8,-56 -4,-60 Z", "#a88d6c")
    s += e(-35, -66, 4, 3.2, OUT, 'stroke="none"')
    s += p("M-30,-58 L-28,-54 L-25,-58 L-22,-54 L-19,-58", "#fff", 'stroke-width="1.4"')
    # war paint + eyes
    s += p("M-2,-80 L14,-84", "none", 'stroke="#b8342c" stroke-width="3"')
    s += f'<ellipse cx="-2" cy="-74" rx="4" ry="3" fill="#f6c431" stroke-width="1.6"/>'
    s += f'<ellipse cx="11" cy="-75" rx="4" ry="3" fill="#f6c431" stroke-width="1.6"/>'
    s += c(-3, -74, 1.4, OUT, 'stroke="none"') + c(10, -75, 1.4, OUT, 'stroke="none"')
    s += p("M-8,-81 L3,-78 M16,-80 L7,-78", "none", 'stroke-width="2.4"')
    # hide shield
    s += e(16, -32, 12, 15, "#b79466")
    s += e(16, -32, 8, 11, "none", 'stroke="#7b5a34" stroke-width="1.6" stroke-dasharray="3 3"')
    return s


CLAY = "#c56d3e"
CLAY_SH = "#93492a"
GLOW = "#ffc24a"


def golem():
    s = T("shadow") + shadow(46, 12)
    s += T("legL") + p("M-30,-40 L-30,-4 L-8,-4 L-8,-40 Z", CLAY)
    s += T("legR") + p("M8,-40 L8,-4 L30,-4 L30,-40 Z", CLAY_SH) + T("body")
    # arms
    s += p("M-60,-112 Q-70,-80 -64,-48 L-46,-46 Q-44,-80 -40,-106 Z", CLAY)
    s += c(-56, -42, 13, CLAY)
    s += p("M60,-112 Q70,-80 64,-48 L46,-46 Q44,-80 40,-106 Z", CLAY_SH)
    s += c(56, -42, 13, CLAY_SH)
    # torso
    s += p("M-46,-118 Q-50,-60 -34,-36 L34,-36 Q50,-60 46,-118 Q0,-128 -46,-118 Z", CLAY)
    s += ns("M14,-124 Q34,-122 46,-118 Q50,-60 34,-36 L18,-36 Q28,-80 14,-124 Z", CLAY_SH, 0.9)
    # meander band
    s += p("M-44,-96 L44,-96 L44,-84 L-44,-84 Z", "#2b1b14", 'stroke-width="1"')
    md = "M-42,-87 " + " ".join(f"L{x},-87 L{x},-93 L{x+6},-93 L{x+6},-90 L{x+3},-90" if False else f"L{x},-87 L{x},-93 L{x+5},-93 L{x+5},-90 L{x+2.5},-90 L{x+2.5},-87" for x in range(-40, 40, 8))
    s += f'<path d="{md}" fill="none" stroke="#e7a56b" stroke-width="1.6"/>'
    # cracks
    s += f'<path d="M-20,-78 L-12,-66 L-18,-56 L-8,-46" fill="none" stroke="{GLOW}" stroke-width="3"/>'
    s += f'<path d="M22,-110 L16,-100 L24,-92" fill="none" stroke="{GLOW}" stroke-width="3"/>'
    s += f'<path d="M-56,-90 L-50,-78 L-56,-70" fill="none" stroke="{GLOW}" stroke-width="2.6"/>'
    # head
    s += p("M-20,-150 Q-22,-118 -16,-114 L16,-114 Q22,-118 20,-150 Q0,-156 -20,-150 Z", CLAY)
    s += ns("M6,-153 Q20,-150 20,-150 Q22,-118 16,-114 L10,-114 Q14,-134 6,-153 Z", CLAY_SH, 0.9)
    s += p("M-13,-136 L-3,-132 L-3,-128 L-13,-130 Z", GLOW, 'stroke-width="2"')
    s += p("M13,-136 L3,-132 L3,-128 L13,-130 Z", GLOW, 'stroke-width="2"')
    s += p("M-8,-121 L8,-121", "none", 'stroke-width="2.4"')
    return s


# ---------------------------------------------------------------- buildings

STONE = "#d8cbb0"
STONE_SH = "#b3a487"
ROOF = "#c4553a"
ROOF_SH = "#963b27"


def archer_tower():
    s = shadow(46, 13)
    s += p("M-34,0 L-28,-78 L28,-78 L34,0 Q0,10 -34,0 Z", STONE)
    s += ns("M6,-78 L28,-78 L34,0 Q20,6 8,7 Z", STONE_SH, 0.9)
    for (y, off) in [(-64, 0), (-50, 8), (-36, 0), (-22, 8), (-8, 0)]:
        s += f'<path d="M-31,{y} Q0,{y+5} 31,{y}" fill="none" stroke="#8f8068" stroke-width="1.6"/>'
        for xx in (-18 + off, 2 + off, 22 + off - 8):
            s += f'<path d="M{xx},{y} L{xx},{y-12}" fill="none" stroke="#8f8068" stroke-width="1.4"/>'
    s += p("M-9,4 L-9,-14 Q0,-24 9,-14 L9,4 Q0,6 -9,4 Z", "#3a2a1e")
    # platform
    s += e(0, -80, 38, 12, "#9b6a3c")
    # archers behind front parapet
    for (x, col) in [(-14, "#2f63ad"), (14, "#2f63ad")]:
        s += c(x, -94, 9, SKIN, 'stroke-width="2.2"')
        s += p(f"M{x-9},-96 Q{x-9},-106 {x},-106 Q{x+9},-106 {x+9},-96 Z", "#efe3c6", 'stroke-width="2"')
        s += p(f"M{x+9},-110 Q{x+18},-96 {x+9},-82", "none", 'stroke="#6e4527" stroke-width="2.6"')
        s += p(f"M{x+9},-110 L{x+9},-82", "none", 'stroke="#efe6d2" stroke-width="1"')
    # crenellated parapet front
    s += p("M-38,-80 Q0,-66 38,-80 L38,-90 L30,-90 L30,-84 L18,-82 L18,-88 L6,-86 L6,-80 L-6,-80 L-6,-86 L-18,-88 L-18,-82 L-30,-84 L-30,-90 L-38,-90 Z", STONE)
    # flag
    s += p("M30,-130 L33,-130 L33,-90 L30,-90 Z", "#6e4527", 'stroke-width="2"')
    s += p("M33,-129 L54,-123 L33,-115 Z", "#c0392b", 'stroke-width="2"')
    return s


def persian_barracks():
    s = shadow(70, 16)
    # main block
    s += p("M-62,0 L-58,-58 L58,-58 L62,0 Z", "#dcbf8e")
    s += ns("M30,-58 L58,-58 L62,0 L32,0 Z", "#bf9f6c", 0.9)
    # stepped merlons
    m = "M-58,-58"
    for i in range(8):
        x = -58 + i * 14.5
        m += f" L{x},-64 L{x+3},-64 L{x+3},-70 L{x+6},-70 L{x+6},-76 L{x+9},-76 L{x+9},-70 L{x+12},-70 L{x+12},-64 L{x+14.5},-64"
    m += " L58,-58 Z"
    s += p(m, "#e8cfa2")
    # glazed tile band
    s += p("M-59,-50 L59,-50 L60,-38 L-60,-38 Z", "#2f6fb3")
    for xx in range(-52, 56, 12):
        s += c(xx, -44, 3.2, "#f1e6c8", 'stroke-width="1.2"')
        s += c(xx, -44, 1.2, "#e6b845", 'stroke="none"')
    # columns + door
    for xx in (-40, 40):
        s += p(f"M{xx-6},0 L{xx-6},-34 L{xx+6},-34 L{xx+6},0 Z", "#efe1c0", 'stroke-width="2"')
        s += p(f"M{xx-10},-38 L{xx+10},-38 L{xx+8},-33 L{xx-8},-33 Z", "#e6b845", 'stroke-width="2"')
    s += p("M-16,0 L-16,-24 Q0,-38 16,-24 L16,0 Z", "#3a2418")
    s += ns("M-12,0 L-12,-22 Q0,-33 12,-22 L12,0 Z", "#24160e")
    # banners
    for xx in (-70, 70):
        s += p(f"M{xx-2},-110 L{xx+2},-110 L{xx+2},0 L{xx-2},0 Z", "#6e4527", 'stroke-width="2"')
        s += p(f"M{xx+2},-108 L{xx+2 + (18 if xx<0 else -18)},-104 L{xx+2 + (14 if xx<0 else -14)},-88 L{xx+2 + (18 if xx<0 else -18)},-72 L{xx+2},-76 Z" if False else
               f"M{xx-12},-106 L{xx+12},-106 L{xx+12},-74 L{xx},-80 L{xx-12},-74 Z", "#8d2f26")
        s += c(xx, -93, 5, "#e6b845", 'stroke-width="1.6"')
        s += p(f"M{xx-10},-93 L{xx-5},-93 M{xx+5},-93 L{xx+10},-93", "none", 'stroke="#e6b845" stroke-width="2.6"')
    return s


def varangian_hall():
    s = shadow(64, 15)
    # walls
    s += p("M-54,0 L-54,-44 L54,-44 L54,0 Z", "#9a6334")
    s += ns("M24,-44 L54,-44 L54,0 L24,0 Z", "#764a24", 0.9)
    for xx in range(-46, 54, 9):
        s += f'<path d="M{xx},-42 L{xx},-2" fill="none" stroke="#5e3a1c" stroke-width="1.4"/>'
    # shields on wall
    for (xx, col) in [(-38, "#b23a2f"), (-20, "#e6b845"), (20, "#2f63ad"), (38, "#b23a2f")]:
        s += c(xx, -26, 7.5, col, 'stroke-width="2"')
        s += c(xx, -26, 2.4, "#b9c3cb", 'stroke-width="1.4"')
    s += p("M-10,0 L-10,-30 L10,-30 L10,0 Z", "#3a2418")
    # roof
    s += p("M-66,-40 L-38,-96 L38,-96 L66,-40 Z", "#5b3a26")
    s += ns("M12,-96 L38,-96 L66,-40 L30,-40 Z", "#43291a", 0.9)
    for i, yy in enumerate(range(-88, -42, 9)):
        w = 40 + (yy + 96) * 0.5
        s += f'<path d="M{-w:.0f},{yy} L{w:.0f},{yy}" fill="none" stroke="#2f1d12" stroke-width="1.3"/>'
    # dragon-head gable ends
    s += p("M-38,-96 Q-46,-112 -36,-120 Q-28,-122 -26,-114 Q-32,-112 -30,-106 Z", "#c0752a", 'stroke-width="2"')
    s += p("M38,-96 Q46,-112 36,-120 Q28,-122 26,-114 Q32,-112 30,-106 Z", "#c0752a", 'stroke-width="2"')
    return s


def fire_tower():
    s = shadow(40, 12)
    s += p("M-30,0 L-26,-52 L26,-52 L30,0 Q0,8 -30,0 Z", STONE)
    s += ns("M6,-52 L26,-52 L30,0 Q18,5 8,6 Z", STONE_SH, 0.9)
    for y in (-40, -26, -12):
        s += f'<path d="M-28,{y} Q0,{y+5} 28,{y}" fill="none" stroke="#8f8068" stroke-width="1.6"/>'
    # bronze tank
    s += e(0, -54, 30, 10, "#7a5a3a")
    s += p("M-20,-56 L-20,-82 Q0,-92 20,-82 L20,-56 Q0,-48 -20,-56 Z", "#c4883a")
    s += ns("M6,-88 Q20,-84 20,-82 L20,-56 Q14,-52 8,-52 Z", "#94602a", 0.9)
    s += p("M-20,-72 Q0,-64 20,-72", "none", 'stroke="#6e4527" stroke-width="2"')
    s += e(0, -86, 20, 6, "#d89b4a")
    # siphon nozzle (aims up-left in local space)
    s += p("M-14,-78 L-40,-98 L-36,-104 L-8,-86 Z", "#c4883a", 'stroke-width="2.4"')
    s += c(-39, -101, 5, "#6e4527", 'stroke-width="2"')
    # pump lever
    s += p("M12,-90 L26,-110", "none", 'stroke="#6e4527" stroke-width="4"')
    s += c(26, -110, 3.5, "#e6b845", 'stroke-width="1.6"')
    return s


def build_plot():
    s = e(0, 0, 40, 15, "#bfae8c")
    s += e(0, -2, 33, 11, "#d8c8a4", 'stroke="none"')
    for (x, y) in [(-18, -2), (-4, -5), (12, -3), (-10, 4), (8, 4), (22, 1)]:
        s += f'<path d="M{x-5},{y} L{x+5},{y}" fill="none" stroke="#a99673" stroke-width="1.4"/>'
    s += p("M-2,-6 L2,-6 L2,-34 L-2,-34 Z", "#6e4527", 'stroke-width="2"')
    s += p("M-14,-44 L14,-44 L14,-30 L-14,-30 Z", "#c9975a", 'stroke-width="2"')
    s += p("M-7,-33 L3,-41 M1,-43 L6,-38 L8,-40 L3,-45 Z", "#f3ead2", 'stroke-width="1.8"')
    return s


def cypress(h=1.0):
    s = shadow(12, 5)
    s += p(f"M0,{-96*h} Q16,{-60*h} 12,{-14*h} Q0,{-4*h} -12,{-14*h} Q-16,{-60*h} 0,{-96*h} Z", "#3f6b35")
    s += ns(f"M0,{-96*h} Q16,{-60*h} 12,{-14*h} Q6,{-10*h} 2,{-10*h} Q8,{-50*h} 0,{-96*h} Z", "#2c4f27", 0.9)
    s += ns(f"M-3,{-80*h} Q-9,{-56*h} -7,{-30*h} L-4,{-32*h} Q-6,{-56*h} -3,{-80*h} Z", "#6b9a52", 0.8)
    return s


def olive(sz=1.0):
    s = shadow(26 * sz, 8 * sz)
    s += p(f"M-3,0 L-2,{-24*sz} L2,{-24*sz} L4,0 Z", "#6b4a2c", 'stroke-width="2"')
    blobs = [(-14, -34, 15), (12, -36, 16), (0, -48, 17), (-4, -30, 14)]
    for (x, y, r) in blobs:
        s += c(x * sz, y * sz, r * sz, "#8ea267")
    for (x, y, r) in blobs:
        s += c(x * sz, y * sz, r * sz, "#8ea267", 'stroke="none"')
    s += ns(f"M{-8*sz},{-56*sz} Q{4*sz},{-64*sz} {12*sz},{-52*sz} Q{2*sz},{-56*sz} {-8*sz},{-56*sz} Z", "#b7c98e", 0.9)
    s += c(16 * sz, -30 * sz, 9 * sz, "#6f8550", 'stroke="none" opacity="0.8"')
    return s


def rock(sz=1.0):
    return (shadow(16 * sz, 5 * sz) +
            p(f"M{-16*sz},0 L{-12*sz},{-12*sz} L{-2*sz},{-17*sz} L{12*sz},{-12*sz} L{16*sz},0 Z", "#a89f91") +
            ns(f"M{2*sz},{-15*sz} L{12*sz},{-12*sz} L{16*sz},0 L{4*sz},0 Z", "#7f776b", 0.9))


def column(broken=0):
    top = -60 + broken
    s = shadow(14, 5)
    s += p(f"M-8,0 L-8,{top} L8,{top+ (6 if broken else 0)} L8,0 Z", "#efe6d2")
    for xx in (-4, 0, 4):
        s += f'<path d="M{xx},-4 L{xx},{top+4}" fill="none" stroke="#c9bea6" stroke-width="1.4"/>'
    s += p("M-12,0 L-12,-6 L12,-6 L12,0 Z", "#ddd2bb", 'stroke-width="2"')
    if not broken:
        s += p(f"M-13,{top} L13,{top} L11,{top-7} L-11,{top-7} Z", "#ddd2bb", 'stroke-width="2"')
    return s


def rally_flag():
    return (shadow(8, 3) + p("M-1.5,0 L1.5,0 L1.5,-34 L-1.5,-34 Z", "#6e4527", 'stroke-width="1.6"') +
            p("M1.5,-34 L18,-29 L1.5,-22 Z", "#e6b845", 'stroke-width="1.8"'))


def health_bar(x, y, w, frac, col="#7cc243"):
    return (f'<rect x="{x-w/2:.1f}" y="{y}" width="{w}" height="5" rx="1.5" fill="#5a1f17" stroke="{OUT}" stroke-width="1.4"/>'
            f'<rect x="{x-w/2+0.8:.1f}" y="{y+0.8}" width="{(w-1.6)*frac:.1f}" height="3.4" rx="1" fill="{col}"/>')


def dojo():
    s = shadow(62, 15)
    s += p("M-56,0 L-56,-12 L56,-12 L56,0 Z", "#a89f91")
    s += p("M-48,-12 L-48,-50 L48,-50 L48,-12 Z", "#efe6d2")
    s += ns("M20,-50 L48,-50 L48,-12 L20,-12 Z", "#d6cbb2", 0.9)
    for xx in range(-40, 48, 10):
        s += f'<path d="M{xx},-48 L{xx},-14" fill="none" stroke="#8a6a45" stroke-width="1.3"/>'
    for yy in (-38, -26):
        s += f'<path d="M-46,{yy} L46,{yy}" fill="none" stroke="#8a6a45" stroke-width="1.3"/>'
    for xx in (-50, -16, 16, 50):
        s += p(f"M{xx-4},-12 L{xx-4},-52 L{xx+4},-52 L{xx+4},-12 Z", "#b8342c", 'stroke-width="2"')
    s += p("M-10,-12 L-10,-40 L10,-40 L10,-12 Z", "#3a2418")
    # roof with upturned eaves
    s += p("M-74,-48 Q-60,-50 -50,-58 L-30,-84 L30,-84 L50,-58 Q60,-50 74,-48 Q62,-62 54,-60 L36,-90 L-36,-90 L-54,-60 Q-62,-62 -74,-48 Z", "#3a4050")
    s += p("M-70,-50 Q-58,-52 -50,-58 L-30,-82 L30,-82 L50,-58 Q58,-52 70,-50 Q40,-58 0,-58 Q-40,-58 -70,-50 Z", "#2d3240")
    s += p("M-38,-90 L38,-90 L36,-96 L-36,-96 Z", "#e6b845", 'stroke-width="2"')
    for xx in range(-26, 30, 8):
        s += f'<path d="M{xx},-84 L{xx*1.35:.0f},-60" fill="none" stroke="#5a6172" stroke-width="1.2"/>'
    # banner
    s += p("M58,-110 L62,-110 L62,0 L58,0 Z", "#4a3020", 'stroke-width="2"')
    s += p("M62,-108 L82,-108 L82,-70 L62,-70 Z", "#24345c")
    s += p("M72,-98 L77,-89 L72,-80 L67,-89 Z", "#f3ead2", 'stroke-width="1.4"')
    return s


def legion_camp():
    s = shadow(64, 14)
    for (x, sc, col, sh) in [(-30, 1.0, "#c9a46a", "#a7834e"), (28, 0.9, "#c9a46a", "#a7834e")]:
        s += (f'<g transform="translate({x},0) scale({sc})">' +
              p("M-30,0 L0,-46 L30,0 Z", col) + ns("M0,-46 L30,0 L8,0 Z", sh, 0.9) +
              p("M-7,0 L0,-24 L7,0 Z", "#3a2418") +
              '<path d="M0,-46 L0,-54" fill="none" stroke-width="2.4"/>' + '</g>')
    # standard
    s += p("M-2,-104 L2,-104 L2,6 L-2,6 Z", "#6e4527", 'stroke-width="2"')
    s += p("M-14,-84 L14,-84 L14,-60 L-14,-60 Z", "#b5302a", 'stroke-width="2"')
    s += p("M-12,-60 L-12,-54 M-4,-60 L-4,-54 M4,-60 L4,-54 M12,-60 L12,-54", "none", 'stroke="#e6b845" stroke-width="2"')
    s += p("M-16,-86 L16,-86", "none", 'stroke="#e6b845" stroke-width="3"')
    s += c(0, -96, 7, "#e6b845", 'stroke-width="2"')
    s += p("M-12,-100 Q-6,-92 0,-96 Q6,-92 12,-100", "none", 'stroke="#e6b845" stroke-width="3"')
    # shields stacked
    s += p("M44,2 L44,-20 Q50,-22 56,-20 L56,2 Z", "#b5302a", 'stroke-width="2"')
    s += c(50, -9, 2.4, "#e6b845", 'stroke-width="1.2"')
    return s


# ================================================================ European roster

def mail(x0, x1, y0, y1, col="#5e6870"):
    s = ""
    for yy in range(y0, y1, 6):
        for xx in range(x0, x1, 6):
            s += f'<path d="M{xx-2.5},{yy} Q{xx},{yy+3} {xx+2.5},{yy}" fill="none" stroke="{col}" stroke-width="1.1"/>'
    return s


def viking(jarl=False, horns=None):
    horns = jarl if horns is None else horns
    s = T("shadow") + shadow() + T("body")
    # fur cloak behind
    s += p("M-26,-52 Q-36,-26 -30,-6 L30,-6 Q36,-26 26,-52 Z", "#7a5536")
    s += legs("#5b4a3a", "#3a2a1e")
    s += p("M-12,-10 L-3,-7 M-12,-6 L-3,-3 M3,-10 L12,-7 M3,-6 L12,-3", "none", 'stroke-width="1.5"')
    # tunic
    tun = "#8d2f26" if jarl else "#2f5d7a"
    s += p("M-20,-50 L-23,-10 L23,-10 L20,-50 Z", tun)
    s += ns("M6,-50 L20,-50 L23,-10 L9,-10 Z", "#000", 0.2)
    s += p("M-23,-16 L23,-16 L23,-10 L-23,-10 Z", "#e6b845" if jarl else "#c9a46a", 'stroke-width="1.6"')
    s += p("M-22,-32 L22,-32 L22,-26 L-22,-26 Z", "#6b3e22", 'stroke-width="2"')
    s += p("M-4,-33 L4,-33 L4,-25 L-4,-25 Z", "#b9c3cb", 'stroke-width="1.5"')
    # fur collar
    s += p("M-24,-52 Q-20,-60 -8,-56 Q0,-62 8,-56 Q20,-60 24,-52 Q26,-44 16,-46 Q8,-42 0,-46 Q-8,-42 -16,-46 Q-26,-44 -24,-52 Z", "#c7a77a")
    # head
    s += c(0, -72, 23, "#e8b88e")
    s += ns("M8,-93 A23,23 0 0 1 22,-62 Q14,-74 8,-93 Z", "#c9946a", 0.8)
    beard = "#e0a03a" if not jarl else "#d9d2c4"
    s += p("M-19,-70 Q-24,-46 -10,-38 L-7,-26 L-1,-34 L1,-34 L7,-26 L10,-38 Q24,-46 19,-70 Q10,-60 0,-61 Q-10,-60 -19,-70 Z", beard)
    s += ns("M4,-60 Q16,-62 18,-66 Q20,-48 10,-40 Z", "#000", 0.15)
    s += p("M-8,-44 L-7,-34 M8,-44 L7,-34", "none", 'stroke-width="1.6"')
    s += p("M-11,-62 Q-4,-58 0,-63 Q4,-58 11,-62 Q6,-67 0,-65 Q-6,-67 -11,-62 Z", beard, 'stroke-width="2"')
    s += eyes(-75, angry=True)
    steel = "#e0b84a" if jarl else "#a9b3bb"
    steel_sh = "#b8902a" if jarl else "#7f8a94"
    if horns:
        # horns
        s += p("M-20,-88 Q-40,-92 -42,-114 Q-34,-100 -18,-98 Z", "#f1e6c8")
        s += p("M20,-88 Q40,-92 42,-114 Q34,-100 18,-98 Z", "#f1e6c8")
    s += p("M-24,-76 Q-24,-106 0,-106 Q24,-106 24,-76 Z", steel)
    s += ns("M6,-105 Q24,-102 24,-76 L10,-76 Q12,-96 6,-105 Z", steel_sh, 0.85)
    s += ns("M-8,-100 Q-18,-94 -19,-82 L-15,-82 Q-14,-94 -8,-100 Z", "#fff", 0.5)
    s += p("M-25,-80 L25,-80 L25,-74 L-25,-74 Z", steel_sh, 'stroke-width="2"')
    s += p("M-3,-106 L3,-106 L3,-80 L-3,-80 Z", steel_sh, 'stroke-width="1.6"')
    s += p("M-3.5,-76 L3.5,-76 L3,-63 L-3,-63 Z", steel, 'stroke-width="2"')
    # weapon: bearded axe (one-handed)
    s += T("weapon")
    big = 1.25 if jarl else 1.0
    s += f'<g transform="translate(26,-42) scale({big}) translate(-26,42)">'
    s += p("M23.5,-34 L28.5,-34 L28.5,-90 L23.5,-90 Z", "#6e4527", 'stroke-width="2.2"')
    s += p("M29,-90 Q44,-93 48,-80 Q44,-73 40,-71 Q38,-79 29,-77 Z", "#d7dee4", 'stroke-width="2.2"')
    s += ns("M31,-88 Q42,-89 45,-81 Q42,-78 40,-77 Q38,-83 31,-82 Z", "#fff", 0.5)
    s += '</g>'
    s += c(26, -40, 6, "#e8b88e")
    s += T("shield")
    sc1, sc2 = ("#e6b845", "#2f5d7a") if not jarl else ("#8d2f26", "#e6b845")
    s += c(-27, -32, 20, sc1)
    for a0 in range(0, 360, 90):
        import math
        x1, y1 = -27 + 20 * math.cos(math.radians(a0)), -32 + 20 * math.sin(math.radians(a0))
        x2, y2 = -27 + 20 * math.cos(math.radians(a0 + 45)), -32 + 20 * math.sin(math.radians(a0 + 45))
        s += f'<path d="M-27,-32 L{x1:.1f},{y1:.1f} A20,20 0 0 1 {x2:.1f},{y2:.1f} Z" fill="{sc2}" stroke="none"/>'
    s += c(-27, -32, 20, "none")
    s += c(-27, -32, 6, "#b9c3cb")
    s += c(-28.5, -33.5, 2, "#fff", 'stroke="none" opacity="0.7"')
    return s


def pirate(privateer=False):
    s = T("shadow") + shadow() + T("body")
    s += T("legL") + p("M-12,-14 L-12,-6 L-3,-6 L-3,-14 Z", "#2c3e66") + p("M-14,-8 L-2,-8 L-2,0 Q-8,2 -16,0 Z", "#5b3a26")
    s += T("legR") + p("M3,-14 L3,-6 L12,-6 L12,-14 Z", "#2c3e66") + p("M2,-8 L14,-8 L16,0 Q8,2 2,0 Z", "#5b3a26") + T("body")
    # striped shirt
    s += p("M-19,-50 L-21,-12 L21,-12 L19,-50 Z", "#f3ead2")
    for yy in (-44, -36, -28, -20):
        s += f'<path d="M-20,{yy} L20,{yy} L20,{yy+4} L-20,{yy+4} Z" fill="#c0392b" stroke="none"/>'
    s += p("M-19,-50 L-21,-12 L21,-12 L19,-50 Z", "none")
    # vest
    s += p("M-20,-50 L-21,-14 L-9,-14 L-6,-50 Z", "#24345c")
    s += p("M20,-50 L21,-14 L9,-14 L6,-50 Z", "#1b2847")
    s += p("M-22,-22 L22,-22 L23,-15 L-23,-15 Z", "#b8342c", 'stroke-width="2"')
    s += p("M-20,-18 L-28,-6 L-22,-6 L-16,-16 Z", "#b8342c", 'stroke-width="1.8"')
    if privateer:
        # flintlock pistol in the off hand
        s += p("M-26,-36 L-42,-38 L-42,-33 L-28,-31 Z", "#5b3a26", 'stroke-width="1.8"')
        s += p("M-42,-38 L-48,-37 L-48,-34 L-42,-33 Z", "#7f8a94", 'stroke-width="1.4"')
        s += c(-26, -33, 5.5, "#d6a06c")
    else:
        # hook hand
        s += c(-26, -34, 5, "#24345c")
        s += p("M-28,-30 Q-36,-26 -34,-18 Q-30,-14 -26,-18", "none", 'stroke="#2b1b14" stroke-width="4.5"')
        s += p("M-28,-30 Q-36,-26 -34,-18 Q-30,-14 -26,-18", "none", 'stroke="#d7dee4" stroke-width="2.4"')
    # head
    s += c(0, -72, 23, "#d6a06c")
    s += ns("M8,-93 A23,23 0 0 1 22,-62 Q14,-74 8,-93 Z", "#b57f50", 0.8)
    s += p("M-15,-62 Q-16,-48 0,-46 Q16,-48 15,-62 Q8,-56 0,-57 Q-8,-56 -15,-62 Z", "#2a1a14")
    s += p("M-9,-60 Q0,-64 9,-60", "none", 'stroke-width="3"')
    s += f'<ellipse cx="8" cy="-73" rx="3.4" ry="4" fill="{OUT}" stroke="none"/><circle cx="9" cy="-74.4" r="1.3" fill="#fff" stroke="none"/>'
    s += p("M3,-82 L13,-79", "none", 'stroke-width="2.4"')
    if privateer:
        s += f'<ellipse cx="-8" cy="-73" rx="3.4" ry="4" fill="{OUT}" stroke="none"/><circle cx="-7" cy="-74.4" r="1.3" fill="#fff" stroke="none"/>'
        s += p("M-13,-79 L-3,-82", "none", 'stroke-width="2.4"')
    else:
        s += p("M-22,-82 L14,-66", "none", 'stroke-width="2"')
        s += e(-8, -73, 6.5, 6, OUT)
    # bandana + tricorn
    s += p("M-22,-78 Q0,-88 22,-78 L20,-72 Q0,-80 -20,-72 Z", "#c0392b", 'stroke-width="2"')
    s += p("M20,-76 L30,-70 L26,-64 Z", "#c0392b", 'stroke-width="1.8"')
    s += p("M-34,-84 Q-20,-80 0,-82 Q20,-80 34,-84 Q30,-96 18,-98 Q8,-112 0,-112 Q-8,-112 -18,-98 Q-30,-96 -34,-84 Z", "#24201e")
    s += p("M-34,-84 Q-20,-80 0,-82 Q20,-80 34,-84", "none", 'stroke="#e6b845" stroke-width="2.4"')
    if not privateer:
        s += c(0, -96, 5, "#f3ead2", 'stroke-width="1.4"')
        s += p("M-2,-95 L-2,-95 M2,-95 L2,-95", "none", 'stroke-width="2.4"')
    # cutlass
    s += T("weapon")
    s += p("M22,-44 Q16,-70 26,-94 Q30,-92 30,-88 Q24,-70 28,-44 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M18,-46 Q25,-38 32,-46 L30,-42 Q25,-34 20,-42 Z", "#e6b845", 'stroke-width="2"')
    s += c(25, -38, 6, "#d6a06c")
    s += T("body")
    return s


def crusader():
    s = T("shadow") + shadow() + T("body")
    s += legs("#9aa3ab", "#4a4e5a")
    s += mail(-11, 13, -12, -4)
    # mail arms/body under surcoat
    s += p("M-21,-52 L-24,-12 L24,-12 L21,-52 Z", "#a4adb5")
    s += mail(-20, 22, -50, -14)
    # surcoat
    s += p("M-15,-52 L-19,-10 L19,-10 L15,-52 Z", "#f3ead2")
    s += ns("M5,-52 L15,-52 L19,-10 L8,-10 Z", "#d6cbb2", 0.9)
    s += p("M-3.5,-48 L3.5,-48 L3.5,-38 L11,-38 L11,-32 L3.5,-32 L3.5,-14 L-3.5,-14 L-3.5,-32 L-11,-32 L-11,-38 L-3.5,-38 Z", "#c0392b", 'stroke-width="1.6"')
    s += p("M-19,-26 L19,-26 L19,-22 L-19,-22 Z", "#6b3e22", 'stroke-width="1.6"')
    # great helm
    s += p("M-21,-98 L21,-98 L23,-56 Q0,-50 -23,-56 Z", "#c3ccd3")
    s += ns("M8,-98 L21,-98 L23,-56 Q16,-54 10,-53 Z", "#8f9ba5", 0.9)
    s += ns("M-14,-96 L-10,-96 L-12,-60 L-16,-60 Z", "#fff", 0.45)
    s += p("M-21,-98 L21,-98 L20,-103 Q0,-108 -20,-103 Z", "#aeb8c0", 'stroke-width="2"')
    s += p("M-19,-78 L19,-78", "none", 'stroke-width="4"')
    s += p("M-2,-90 L2,-90 L2,-58 L-2,-58 Z", "#e6b845", 'stroke-width="1.4"')
    s += p("M-18,-78 L-6,-78 M6,-78 L18,-78", "none", 'stroke="#2b1b14" stroke-width="4.4"')
    for yy in (-68, -63):
        s += p(f"M8,{yy} L8,{yy} M12,{yy} L12,{yy} M16,{yy} L16,{yy}", "none", 'stroke-width="2.2"')
    # sword
    s += T("weapon")
    s += p("M23,-46 L29,-46 L29,-96 L26,-102 L23,-96 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M17,-46 L35,-46 L35,-42 L17,-42 Z", "#8b6a3a", 'stroke-width="2"')
    s += c(26, -36, 6, "#9aa3ab")
    s += c(26, -30, 3, "#e6b845", 'stroke-width="1.4"')
    # heater shield
    s += T("shield")
    s += p("M-46,-64 L-14,-64 L-14,-40 Q-14,-18 -30,-8 Q-46,-18 -46,-40 Z", "#f3ead2")
    s += ns("M-30,-64 L-14,-64 L-14,-40 Q-14,-18 -30,-8 Z", "#d6cbb2", 0.8)
    s += p("M-33,-60 L-27,-60 L-27,-46 L-18,-46 L-18,-40 L-27,-40 L-27,-14 L-33,-14 L-33,-40 L-42,-40 L-42,-46 L-33,-46 Z", "#c0392b", 'stroke-width="1.6"')
    s += p("M-46,-64 L-14,-64 L-14,-40 Q-14,-18 -30,-8 Q-46,-18 -46,-40 Z", "none")
    return s


def paladin(dark=False):
    steel = "#4a4e5a" if dark else "#d3dae0"
    steel_sh = "#30333c" if dark else "#9aa6b0"
    tab = "#5a1414" if dark else "#2f63ad"
    plume = "#c0392b" if dark else "#f3ead2"
    plume2 = "#7a1f19" if dark else "#2f63ad"
    trim = "#9a8a6a" if dark else "#e6b845"
    s = T("shadow") + shadow() + T("body")
    s += legs(steel, steel_sh)
    s += p("M-12,-8 L-3,-8 M3,-8 L12,-8", "none", 'stroke-width="1.6"')
    # cuirass
    s += p("M-21,-54 L-23,-26 L23,-26 L21,-54 Z", steel)
    s += ns("M6,-54 L21,-54 L23,-26 L9,-26 Z", steel_sh, 0.9)
    s += ns("M-14,-50 L-9,-50 L-11,-30 L-16,-30 Z", "#fff", 0.35 if dark else 0.6)
    # tabard
    s += p("M-13,-40 L13,-40 L16,-8 L-16,-8 Z", tab)
    s += p("M-13,-40 L13,-40 L16,-8 L-16,-8 Z", "none", f'stroke="{trim}" stroke-width="1.8" transform="scale(0.86) translate(0,-3)"')
    s += p("M-6,-30 L0,-22 L6,-30 L6,-24 L0,-16 L-6,-24 Z", trim, 'stroke-width="1.4"')
    s += p("M-22,-28 L22,-28 L22,-24 L-22,-24 Z", "#5b3a26", 'stroke-width="1.6"')
    # pauldrons
    s += p("M-30,-46 Q-32,-58 -18,-58 L-14,-46 Q-22,-42 -30,-46 Z", steel)
    s += p("M30,-46 Q32,-58 18,-58 L14,-46 Q22,-42 30,-46 Z", steel_sh)
    # armet
    s += p("M-23,-74 Q-24,-102 0,-102 Q24,-102 23,-74 L20,-56 Q0,-50 -20,-56 Z", steel)
    s += ns("M8,-101 Q24,-98 23,-74 L20,-56 Q14,-53 10,-53 Q16,-80 8,-101 Z", steel_sh, 0.9)
    s += p("M-21,-80 Q0,-90 21,-80 L20,-70 Q0,-78 -20,-70 Z", steel_sh, 'stroke-width="2"')
    s += p("M-17,-76 Q0,-83 17,-76", "none", f'stroke="{"#ff4a2a" if dark else OUT}" stroke-width="3.4"')
    s += p("M0,-70 L0,-56", "none", 'stroke-width="1.6"')
    # plume
    s += p("M-2,-100 Q-10,-124 -30,-126 Q-16,-116 -12,-104 Q-24,-112 -36,-108 Q-18,-100 -4,-96 Z", plume)
    s += p("M2,-100 Q10,-122 26,-122 Q14,-112 8,-100 Z", plume2)
    # greatsword
    s += T("weapon")
    s += p("M21,-46 L28,-46 L28,-128 L24.5,-136 L21,-128 Z", "#e6ebef" if not dark else "#b9c0c8", 'stroke-width="2.2"')
    s += p("M24.5,-50 L24.5,-124", "none", 'stroke="#9aa6b0" stroke-width="1.2"')
    s += p("M12,-48 L37,-48 L37,-43 L12,-43 Z", trim, 'stroke-width="2"')
    s += p("M22,-43 L27,-43 L27,-30 L22,-30 Z", "#5b3a26", 'stroke-width="1.8"')
    s += c(24.5, -27, 3.4, trim, 'stroke-width="1.4"')
    s += c(24.5, -38, 6, steel)
    return s


def pirate_cove(privateer=False):
    s = shadow(60, 14)
    s += p("M-50,0 L-50,-44 L46,-44 L46,0 Z", "#9a6334")
    s += ns("M18,-44 L46,-44 L46,0 L18,0 Z", "#764a24", 0.9)
    for yy in range(-38, 0, 8):
        s += f'<path d="M-48,{yy} L44,{yy}" fill="none" stroke="#5e3a1c" stroke-width="1.4"/>'
    s += p("M-10,0 L-10,-30 L10,-30 L10,0 Z", "#3a2418")
    s += c(-30, -26, 7, "#f2c84b", 'stroke-width="2"')
    s += p("M-30,-33 L-30,-19 M-37,-26 L-23,-26", "none", 'stroke-width="1.6"')
    s += p("M-60,-40 L-40,-74 L50,-78 L58,-42 Z", "#6b4a2c")
    s += ns("M20,-77 L50,-78 L58,-42 L30,-41 Z", "#4f3520", 0.9)
    for xx in range(-40, 52, 12):
        s += f'<path d="M{xx},-76 L{xx+6},-41" fill="none" stroke="#3a2418" stroke-width="1.2"/>'
    # barrels
    for (x, y) in [(56, 2), (68, 4)]:
        s += f'<g transform="translate({x},{y})"><path d="M-8,0 L-9,-18 L9,-18 L8,0 Z" fill="#8b5a2b"/><path d="M-9,-13 L9,-13 M-8,-5 L8,-5" fill="none" stroke-width="1.6"/></g>'
    # black flag
    s += p("M-56,-120 L-52,-120 L-52,0 L-56,0 Z", "#4a3020", 'stroke-width="2"')
    if privateer:
        s += p("M-52,-118 L-22,-114 L-30,-103 L-22,-90 L-52,-92 Z", "#b8342c")
        s += c(-42, -104, 4.5, "#f3ead2", 'stroke-width="1.4"')
    else:
        s += p("M-52,-118 L-22,-114 L-26,-102 L-22,-90 L-52,-92 Z", "#24201e")
        s += c(-38, -106, 5.5, "#f3ead2", 'stroke-width="1.2"')
        s += p("M-45,-96 L-31,-100 M-45,-100 L-31,-96", "none", 'stroke="#f3ead2" stroke-width="2.4"')
    return s


def knights_keep(norman=False):
    s = shadow(66, 16)
    s += p("M-48,0 L-48,-66 L48,-66 L48,0 Z", STONE)
    s += ns("M18,-66 L48,-66 L48,0 L18,0 Z", STONE_SH, 0.9)
    for yy in range(-56, 0, 12):
        s += f'<path d="M-46,{yy} L46,{yy}" fill="none" stroke="#8f8068" stroke-width="1.4"/>'
    m = "M-52,-66"
    for i in range(7):
        x = -52 + i * 15
        m += f" L{x},-78 L{x+8},-78 L{x+8},-66 L{x+15},-66"
    m += " L52,-66 L52,-62 L-52,-62 Z"
    s += p(m, "#e7dcc4")
    s += p("M-16,0 L-16,-30 Q0,-48 16,-30 L16,0 Z", "#3a2418")
    for xx in (-10, -3, 4, 11):
        s += f'<path d="M{xx},0 L{xx},-36" fill="none" stroke="#7f8a94" stroke-width="2"/>'
    for yy in (-8, -18, -28):
        s += f'<path d="M-15,{yy} L15,{yy}" fill="none" stroke="#7f8a94" stroke-width="2"/>'
    # turret with cone roof
    s += p("M30,-66 L30,-100 L54,-100 L54,-66 Z", STONE)
    s += p("M26,-98 L42,-130 L58,-98 Z", "#2f5d7a")
    s += ns("M42,-130 L58,-98 L46,-98 Z", "#1f4058", 0.9)
    # banners
    for xx in (-34, 4):
        if norman:
            s += p(f"M{xx},-60 L{xx+16},-60 L{xx+16},-32 L{xx+8},-38 L{xx},-32 Z", "#2f5d7a")
            s += p(f"M{xx},-52 Q{xx+8},-46 {xx+16},-52 L{xx+16},-47 Q{xx+8},-41 {xx},-47 Z", "#e6b845", 'stroke-width="1.2"')
            continue
        s += p(f"M{xx},-60 L{xx+16},-60 L{xx+16},-32 L{xx+8},-38 L{xx},-32 Z", "#f3ead2")
        s += p(f"M{xx+6.5},-57 L{xx+9.5},-57 L{xx+9.5},-50 L{xx+14},-50 L{xx+14},-47 L{xx+9.5},-47 L{xx+9.5},-38 L{xx+6.5},-38 L{xx+6.5},-47 L{xx+2},-47 L{xx+2},-50 L{xx+6.5},-50 Z", "#c0392b", 'stroke-width="1.2"')
    return s


def pavilion():
    s = shadow(56, 14)
    s += p("M-40,0 L-40,-34 L40,-34 L40,0 Z", "#f3ead2")
    for xx in range(-34, 40, 14):
        s += f'<path d="M{xx},-34 L{xx},0 L{xx+7},0 L{xx+7},-34 Z" fill="#2f63ad" stroke="none"/>'
    s += p("M-40,0 L-40,-34 L40,-34 L40,0 Z", "none")
    s += p("M-8,0 L0,-26 L8,0 Z", "#24345c")
    s += p("M-46,-32 L0,-78 L46,-32 Q0,-24 -46,-32 Z", "#f3ead2")
    for (a, b) in [(-46, -30), (-14, 2), (18, 34)]:
        s += f'<path d="M0,-78 L{a},{-32 + (0 if a==-46 else 6)} L{b},{-30 + 4} Z" fill="#2f63ad" stroke="none"/>'
    s += p("M-46,-32 L0,-78 L46,-32 Q0,-24 -46,-32 Z", "none")
    s += p("M-46,-32 Q-38,-26 -30,-30 Q-22,-24 -14,-28 Q-6,-22 2,-27 Q10,-22 18,-27 Q26,-22 34,-28 Q40,-24 46,-32", "none", 'stroke="#e6b845" stroke-width="2.4"')
    s += p("M-1.5,-78 L1.5,-78 L1.5,-100 L-1.5,-100 Z", "#6e4527", 'stroke-width="1.6"')
    s += p("M1.5,-100 L22,-95 L1.5,-90 Z", "#e6b845", 'stroke-width="1.8"')
    return s


# ================================================================ historical roster

def norman():
    s = T("shadow") + shadow() + T("body")
    s += legs("#9aa3ab", "#4a3020")
    # long mail hauberk, split skirt
    s += p("M-20,-52 L-25,-8 L-2,-8 L0,-16 L2,-8 L25,-8 L20,-52 Z", "#a4adb5")
    s += ns("M6,-52 L20,-52 L25,-8 L9,-8 Z", "#7f8a94", 0.85)
    s += mail(-20, 22, -48, -10)
    s += p("M-21,-30 L21,-30 L21,-25 L-21,-25 Z", "#6b3e22", 'stroke-width="1.8"')
    s += p("M-3,-31 L3,-31 L3,-24 L-3,-24 Z", "#c9a46a", 'stroke-width="1.4"')
    # mail coif + face
    s += c(0, -72, 24, "#a4adb5")
    s += c(0, -70, 17, SKIN, 'stroke-width="2"')
    s += ns("M6,-84 A17,17 0 0 1 16,-62 Q12,-72 6,-84 Z", SKIN_SH, 0.8)
    s += eyes(-71, dx=7, angry=True)
    s += p("M-5,-58 Q0,-56 5,-58", "none", 'stroke-width="2.2"')
    # conical helm with nasal
    s += p("M-22,-80 Q-18,-100 0,-114 Q18,-100 22,-80 Z", "#b9c3cb")
    s += ns("M0,-114 Q18,-100 22,-80 L8,-80 Q8,-100 0,-114 Z", "#8d99a3", 0.85)
    s += ns("M-5,-106 Q-13,-96 -15,-84 L-11,-84 Q-10,-96 -5,-106 Z", "#fff", 0.5)
    s += p("M-23,-83 L23,-83 L23,-77 L-23,-77 Z", "#8d99a3", 'stroke-width="2"')
    s += p("M-3,-79 L3,-79 L2.5,-62 L-2.5,-62 Z", "#b9c3cb", 'stroke-width="1.8"')
    # sword
    s += T("weapon")
    s += p("M23,-46 L29,-46 L29,-94 L26,-100 L23,-94 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M17,-46 L35,-46 L35,-42 L17,-42 Z", "#6b4a2c", 'stroke-width="2"')
    s += c(26, -36, 6, "#9aa3ab")
    # kite shield
    s += T("shield")
    s += p("M-44,-70 Q-30,-76 -16,-70 L-16,-46 Q-18,-18 -30,0 Q-42,-18 -44,-46 Z", "#2f5d7a")
    s += ns("M-30,-74 Q-22,-74 -16,-70 L-16,-46 Q-18,-18 -30,0 Z", "#1f4058", 0.8)
    s += p("M-43,-50 Q-30,-40 -17,-50 L-17,-42 Q-30,-32 -42,-42 Z", "#e6b845", 'stroke-width="1.4"')
    s += p("M-43,-30 Q-30,-20 -19,-30 L-21,-23 Q-30,-14 -40,-23 Z", "#e6b845", 'stroke-width="1.4"')
    s += c(-30, -58, 4, "#b9c3cb", 'stroke-width="1.6"')
    s += p("M-44,-70 Q-30,-76 -16,-70 L-16,-46 Q-18,-18 -30,0 Q-42,-18 -44,-46 Z", "none")
    return s


def longbowman():
    s = T("shadow") + shadow() + T("body")
    s += legs("#6b4a2c", "#3a2418")
    # quiver at hip (behind)
    s += p("M14,-40 L24,-42 L28,-14 L18,-12 Z", "#8a4b2c")
    s += p("M18,-42 L14,-54 M21,-43 L20,-56 M24,-43 L26,-55", "none", 'stroke-width="2"')
    s += p("M12,-56 L16,-52 L18,-58 Z M18,-58 L22,-54 L24,-60 Z", "#f3ead2", 'stroke-width="1"')
    # padded gambeson
    s += p("M-19,-50 L-22,-10 L22,-10 L19,-50 Z", "#5b7a3a")
    s += ns("M6,-50 L19,-50 L22,-10 L9,-10 Z", "#435c2a", 0.9)
    for xx in (-12, -4, 4, 12):
        s += f'<path d="M{xx},-48 L{xx*1.1:.0f},-12" fill="none" stroke="#3d5426" stroke-width="1.3"/>'
    s += p("M-21,-28 L21,-28 L21,-23 L-21,-23 Z", "#6b3e22", 'stroke-width="1.8"')
    # head
    s += c(0, -72, 23, SKIN)
    s += ns("M8,-93 A23,23 0 0 1 22,-62 Q14,-74 8,-93 Z", SKIN_SH, 0.8)
    s += eyes(-72)
    s += p("M-6,-58 Q0,-55 6,-58", "none", 'stroke-width="2.2"')
    s += p("M-12,-60 Q-8,-56 -6,-60 M12,-60 Q8,-56 6,-60", "none", 'stroke="#8a5a36" stroke-width="2"')
    # hood with liripipe
    s += p("M-26,-66 Q-30,-104 0,-104 Q28,-104 26,-68 Q22,-86 0,-88 Q-22,-86 -26,-66 Z", "#4f6b32")
    s += p("M20,-98 Q34,-100 40,-86 Q42,-78 36,-74 Q36,-86 24,-90 Z", "#4f6b32", 'stroke-width="2"')
    s += p("M-28,-58 Q-26,-46 -14,-48 L14,-48 Q26,-46 28,-58 Q22,-52 12,-54 L-12,-54 Q-22,-52 -28,-58 Z", "#4f6b32", 'stroke-width="2"')
    # bow hand (front)
    s += T("weapon")
    s += p("M-24,-118 Q-46,-62 -24,-6", "none", 'stroke="#2b1b14" stroke-width="7"')
    s += p("M-24,-118 Q-46,-62 -24,-6", "none", 'stroke="#a8743a" stroke-width="3.6"')
    s += c(-34, -60, 6, SKIN)
    s += T("body")
    return s


def landsknecht(pike=False):
    s = T("shadow") + shadow() + T("body")
    # slashed puffy hose, two colours
    s += T("legL") + p("M-14,-16 Q-18,-8 -12,-4 L-3,-4 Q0,-10 -3,-16 Z", "#c0392b") + p("M-10,-14 L-9,-6", "none", 'stroke="#e6b845" stroke-width="2"') + e(-8, -1, 7, 4, "#3a2418")
    s += T("legR") + p("M3,-16 Q0,-10 3,-4 L12,-4 Q18,-8 14,-16 Z", "#e6b845") + p("M9,-14 L8,-6", "none", 'stroke="#c0392b" stroke-width="2"') + e(8, -1, 7, 4, "#3a2418") + T("body")
    # doublet
    s += p("M-18,-50 L-20,-16 L20,-16 L18,-50 Z", "#24345c")
    for xx in (-10, -2, 6, 14):
        s += f'<path d="M{xx-2},-46 L{xx-2},-22" fill="none" stroke="#e6b845" stroke-width="2"/>'
    s += p("M-20,-22 L20,-22 L20,-16 L-20,-16 Z", "#6b3e22", 'stroke-width="1.8"')
    # puffed slashed sleeves
    s += p("M-30,-50 Q-36,-40 -28,-28 Q-20,-30 -18,-42 Q-20,-52 -30,-50 Z", "#c0392b")
    s += p("M-30,-46 L-24,-34 M-26,-48 L-21,-38", "none", 'stroke="#e6b845" stroke-width="2"')
    s += p("M30,-50 Q36,-40 28,-28 Q20,-30 18,-42 Q20,-52 30,-50 Z", "#e6b845")
    s += p("M30,-46 L24,-34 M26,-48 L21,-38", "none", 'stroke="#c0392b" stroke-width="2"')
    # head + beard
    s += c(0, -70, 22, SKIN)
    s += ns("M8,-90 A22,22 0 0 1 21,-60 Q14,-72 8,-90 Z", SKIN_SH, 0.8)
    s += p("M-17,-66 Q-20,-46 0,-42 Q20,-46 17,-66 Q9,-58 0,-59 Q-9,-58 -17,-66 Z", "#8a4b2c")
    s += p("M-10,-60 Q-3,-56 0,-61 Q3,-56 10,-60", "none", 'stroke="#5e3a1c" stroke-width="3"')
    s += eyes(-71, angry=True)
    # floppy beret with feathers
    s += p("M-10,-96 Q-22,-122 -40,-118 Q-26,-112 -22,-100 Z", "#f3ead2", 'stroke-width="2"')
    s += p("M-4,-96 Q-4,-126 -20,-132 Q-12,-118 -14,-98 Z", "#c0392b", 'stroke-width="2"')
    s += p("M-32,-82 Q-34,-100 -10,-100 Q16,-104 32,-90 Q36,-80 26,-80 Q0,-90 -24,-78 Q-34,-76 -32,-82 Z", "#2b2a2e")
    s += ns("M8,-100 Q24,-98 32,-90 Q34,-84 28,-83 Q20,-92 8,-100 Z", "#4a4950")
    s += T("weapon")
    if pike:
        s += p("M22,-22 L27,-22 L27,-146 L22,-146 Z", "#8b5a2b", 'stroke-width="2"')
        s += p("M24.5,-162 L29,-146 L20,-146 Z", "#e6ebef", 'stroke-width="2"')
        s += p("M21,-146 L28,-146 L28,-140 L21,-140 Z", "#7f8a94", 'stroke-width="1.6"')
        s += c(24.5, -40, 6, SKIN)
        return s
    # zweihander
    s += p("M21,-48 L28,-48 L28,-134 L24.5,-142 L21,-134 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M24.5,-52 L24.5,-128", "none", 'stroke="#9aa6b0" stroke-width="1.2"')
    s += p("M19,-70 L15,-66 L19,-62 M30,-70 L34,-66 L30,-62", "none", 'stroke-width="2.2"')
    s += p("M10,-50 Q14,-46 24.5,-48 Q35,-46 39,-50 L38,-44 Q24.5,-42 11,-44 Z", "#7f8a94", 'stroke-width="2"')
    s += p("M22,-44 L27,-44 L27,-26 L22,-26 Z", "#5b3a26", 'stroke-width="1.8"')
    s += c(24.5, -23, 3.4, "#7f8a94", 'stroke-width="1.4"')
    s += c(24.5, -36, 6, SKIN)
    return s


def man_at_arms(dark=False):
    steel, steel_sh = ("#565b66", "#363a43") if dark else ("#d3dae0", "#9aa6b0")
    s = T("shadow") + shadow() + T("body")
    s += legs(steel, steel_sh)
    s += p("M-12,-9 L-3,-9 M3,-9 L12,-9", "none", 'stroke-width="1.6"')
    # fauld + cuirass with fluting
    s += p("M-20,-26 L-23,-12 L23,-12 L20,-26 Z", steel)
    s += p("M-22,-19 L22,-19", "none", 'stroke-width="1.4"')
    s += p("M-21,-56 L-22,-26 L22,-26 L21,-56 Z", steel)
    s += ns("M6,-56 L21,-56 L22,-26 L9,-26 Z", steel_sh, 0.9)
    s += ns("M-14,-52 L-9,-52 L-11,-30 L-16,-30 Z", "#fff", 0.6)
    for xx in (-6, 0, 6):
        s += f'<path d="M{xx},-52 L{xx*0.6:.1f},-30" fill="none" stroke="{steel_sh}" stroke-width="1.4"/>'
    s += p("M-22,-28 L22,-28 L22,-24 L-22,-24 Z", "#5b3a26", 'stroke-width="1.6"')
    # pauldrons
    s += p("M-31,-46 Q-33,-58 -18,-60 L-14,-46 Q-22,-42 -31,-46 Z", steel)
    s += p("M31,-46 Q33,-58 18,-60 L14,-46 Q22,-42 31,-46 Z", steel_sh)
    # sallet with visor + bevor
    s += p("M-20,-64 Q-6,-56 20,-62 L22,-54 Q0,-48 -20,-56 Z", steel_sh, 'stroke-width="2"')
    s += p("M-22,-72 Q-24,-102 2,-102 Q24,-100 26,-76 Q34,-70 36,-64 Q20,-70 -22,-68 Z", steel)
    s += ns("M8,-101 Q24,-98 26,-76 Q34,-70 36,-64 Q28,-68 14,-69 Q18,-84 8,-101 Z", steel_sh, 0.9)
    s += p("M-20,-80 Q0,-86 22,-80", "none", 'stroke-width="3.4"')
    s += p("M-2,-102 Q-6,-112 -14,-116 Q-8,-108 -8,-100 Z", "#2b2a2e" if dark else "#c0392b", 'stroke-width="1.8"')
    if dark:
        s += p("M-14,-80 L-6,-80 M6,-80 L14,-80", "none", 'stroke="#ff4a2a" stroke-width="2"')
    # longsword
    s += T("weapon")
    s += p("M21.5,-46 L27.5,-46 L27.5,-112 L24.5,-118 L21.5,-112 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M13,-48 L36,-48 L36,-43 L13,-43 Z", "#7f8a94", 'stroke-width="2"')
    s += p("M22,-43 L27,-43 L27,-30 L22,-30 Z", "#5b3a26", 'stroke-width="1.8"')
    s += c(24.5, -27, 3.4, "#7f8a94", 'stroke-width="1.4"')
    s += c(24.5, -38, 6, steel)
    return s


def archery_range():
    s = shadow(64, 14)
    # thatched hut
    s += p("M-50,0 L-50,-36 L10,-36 L10,0 Z", "#d9c49a")
    s += ns("M-14,-36 L10,-36 L10,0 L-14,0 Z", "#bfa87a", 0.9)
    for xx in (-50, -24, 10):
        s += f'<path d="M{xx},0 L{xx},-36" fill="none" stroke="#6b4a2c" stroke-width="3"/>'
    s += p("M-50,-20 L10,-20 M-50,-36 L-24,-20 M-24,-36 L10,-20", "none", 'stroke="#6b4a2c" stroke-width="2.4"')
    s += p("M-34,0 L-34,-18 L-24,-18 L-24,0 Z", "#3a2418")
    s += p("M-60,-32 Q-40,-70 -20,-72 Q0,-70 20,-32 Q-20,-40 -60,-32 Z", "#d9a84a")
    s += ns("M-20,-72 Q0,-70 20,-32 Q4,-34 -6,-35 Q-6,-56 -20,-72 Z", "#b8862e", 0.9)
    for xx in range(-50, 16, 8):
        s += f'<path d="M{xx},-34 L{xx+6},-44" fill="none" stroke="#a6782a" stroke-width="1.4"/>'
    # target
    s += p("M40,4 L46,-20 M58,4 L50,-20", "none", 'stroke="#6b4a2c" stroke-width="3"')
    s += e(48, -30, 14, 14, "#f3ead2")
    s += e(48, -30, 9.5, 9.5, "#c0392b", 'stroke-width="1.6"')
    s += e(48, -30, 4.5, 4.5, "#f3ead2", 'stroke-width="1.4"')
    s += p("M46,-31 L62,-40", "none", 'stroke-width="2"')
    return s


def brigand():
    s = T("shadow") + shadow(24, 7) + T("body")
    s += legs("#6b553d", "#3b2c20", top=-14)
    s += p("M-12,-12 L-4,-8 M4,-12 L12,-8", "none", 'stroke-width="1.4"')
    # patched tunic
    s += p("M-19,-48 Q-24,-30 -20,-12 L20,-12 Q24,-30 19,-48 Z", "#8a6a45")
    s += ns("M6,-48 L19,-48 Q24,-30 20,-12 L9,-12 Z", "#6b5236", 0.9)
    s += p("M-12,-38 L-4,-38 L-4,-30 L-12,-30 Z", "#a3895a", 'stroke-width="1.4"')
    s += p("M-11,-37 L-5,-31 M-5,-37 L-11,-31", "none", 'stroke-width="1"')
    s += p("M-20,-24 L20,-24 L20,-19 L-20,-19 Z", "#3b2c20", 'stroke-width="1.6"')
    # buckler
    s += c(-26, -32, 10, "#8b6a3a")
    s += c(-26, -32, 4, "#7f8a94", 'stroke-width="1.6"')
    # head: hood + face scarf
    s += c(0, -70, 21, SKIN)
    s += p("M-26,-62 Q-30,-102 0,-102 Q30,-102 26,-62 Q20,-84 0,-86 Q-20,-84 -26,-62 Z", "#5a4632")
    s += p("M-24,-62 Q-26,-46 0,-44 Q26,-46 24,-62 Q12,-58 0,-62 Q-12,-58 -24,-62 Z", "#7a3428")
    s += ns("M8,-84 Q20,-82 22,-66 Q16,-74 8,-84 Z", SKIN_SH, 0.7)
    s += eyes(-72, dx=7, angry=True)
    # club
    s += T("weapon")
    s += p("M23,-36 L28,-36 L31,-84 Q26,-92 20,-84 Z", "#7a4a2a", 'stroke-width="2.2"')
    s += c(24, -78, 2, "#3b2c20", 'stroke="none"') + c(28, -70, 2, "#3b2c20", 'stroke="none"')
    s += c(25, -38, 5.5, SKIN)
    return s


def siege_ram():
    s = T("shadow") + shadow(52, 12) + T("body")
    # frame + hide roof
    s += p("M-40,-18 L-40,-58 L44,-58 L44,-18 Z", "#8b5a2b")
    s += ns("M14,-58 L44,-58 L44,-18 L14,-18 Z", "#6b4320", 0.9)
    s += p("M-46,-52 L-30,-86 L48,-86 L52,-52 Z", "#9a7a52")
    s += ns("M20,-86 L48,-86 L52,-52 L26,-52 Z", "#7a5c3a", 0.9)
    for xx in range(-34, 46, 12):
        s += f'<path d="M{xx},-84 L{xx-6},-54" fill="none" stroke="#6b5236" stroke-width="1.4"/>'
    s += p("M-30,-86 L48,-86", "none", 'stroke-width="3"')
    # peeking feet of the crew
    for xx in (-26, -8, 10, 28):
        s += e(xx, -14, 4, 3, "#3b2c20", 'stroke-width="1.6"')
    # wheels
    s += T("legL") + c(-26, -14, 12, "#6b4320") + '<path d="M-26,-26 L-26,-2 M-38,-14 L-14,-14" fill="none" stroke-width="2"/>' + c(-26, -14, 3, "#7f8a94", 'stroke-width="1.4"')
    s += T("legR") + c(28, -14, 12, "#6b4320") + '<path d="M28,-26 L28,-2 M16,-14 L40,-14" fill="none" stroke-width="2"/>' + c(28, -14, 3, "#7f8a94", 'stroke-width="1.4"')
    # ram log
    s += T("weapon")
    s += p("M-62,-42 L30,-42 L30,-30 L-62,-30 Z", "#a8743a")
    s += p("M-74,-44 L-60,-44 L-60,-28 L-74,-28 Q-80,-36 -74,-44 Z", "#4a4e5a")
    s += p("M-20,-42 L-20,-30 M10,-42 L10,-30", "none", 'stroke-width="1.6"')
    s += T("body")
    s += p("M-40,-58 L-40,-18", "none", 'stroke-width="3"')
    return s


# ================================================================ commons + New World

def peasant():
    s = T("shadow") + shadow() + T("body")
    s += legs("#8a7a5a", "#4a3020")
    s += p("M-18,-48 L-22,-10 L22,-10 L18,-48 Z", "#a88d5c")
    s += ns("M6,-48 L18,-48 L22,-10 L9,-10 Z", "#8a7048", 0.9)
    s += p("M-14,-30 L-8,-30 L-8,-24 L-14,-24 Z", "#7a6040", 'stroke-width="1.2"')
    s += p("M-21,-26 Q0,-22 21,-26 L21,-21 Q0,-17 -21,-21 Z", "#6b4a2c", 'stroke-width="1.6"')
    s += c(0, -70, 22, SKIN)
    s += ns("M8,-90 A22,22 0 0 1 21,-60 Q14,-72 8,-90 Z", SKIN_SH, 0.8)
    s += eyes(-70)
    s += p("M-5,-57 Q0,-54 5,-57", "none", 'stroke-width="2"')
    s += p("M-10,-58 L-8,-56 M10,-58 L8,-56 M-3,-52 L-1,-50 M3,-52 L1,-50", "none", 'stroke="#8a5a36" stroke-width="1.6"')
    # straw hat
    s += p("M-36,-82 Q0,-90 36,-82 Q30,-76 0,-80 Q-30,-76 -36,-82 Z", "#e0c070")
    s += p("M-18,-84 Q-18,-104 0,-104 Q18,-104 18,-84 Z", "#e0c070")
    s += p("M-18,-88 Q0,-92 18,-88", "none", 'stroke="#a8743a" stroke-width="2.4"')
    s += T("weapon")
    s += p("M23,-24 L27,-24 L27,-108 L23,-108 Z", "#a8743a", 'stroke-width="2"')
    s += p("M17,-108 L33,-108 M17,-108 L17,-124 M25,-108 L25,-126 M33,-108 L33,-124", "none", 'stroke-width="4"')
    s += p("M17,-108 L33,-108 M17,-108 L17,-124 M25,-108 L25,-126 M33,-108 L33,-124", "none", 'stroke="#9aa3ab" stroke-width="2"')
    s += c(25, -40, 5.5, SKIN)
    return s


def militia():
    s = T("shadow") + shadow() + T("body")
    s += legs("#5b4a3a", "#3a2a1e")
    s += p("M-20,-50 L-23,-10 L23,-10 L20,-50 Z", "#c9b48a")
    s += ns("M6,-50 L20,-50 L23,-10 L9,-10 Z", "#a8936a", 0.9)
    for yy in (-42, -34, -26, -18):
        s += f'<path d="M-21,{yy} L21,{yy}" fill="none" stroke="#8f7a52" stroke-width="1.3"/>'
    s += p("M-6,-50 L6,-50 L6,-10 L-6,-10 Z", "#b8342c", 'stroke-width="1.6"')
    s += p("M-22,-28 L22,-28 L22,-23 L-22,-23 Z", "#5b3a26", 'stroke-width="1.6"')
    s += c(0, -70, 22, SKIN)
    s += ns("M8,-90 A22,22 0 0 1 21,-60 Q14,-72 8,-90 Z", SKIN_SH, 0.8)
    s += eyes(-70, angry=True)
    s += p("M-6,-56 L6,-56", "none", 'stroke-width="2.2"')
    # kettle hat
    s += p("M-34,-78 Q0,-88 34,-78 Q30,-72 0,-76 Q-30,-72 -34,-78 Z", "#9aa3ab")
    s += p("M-18,-80 Q-18,-104 0,-104 Q18,-104 18,-80 Z", "#b9c3cb")
    s += ns("M4,-103 Q18,-100 18,-80 L8,-80 Z", "#8d99a3", 0.85)
    # falchion
    s += T("weapon")
    s += p("M22,-44 L28,-44 L31,-86 Q26,-94 21,-90 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M16,-46 L34,-46 L34,-42 L16,-42 Z", "#6b4a2c", 'stroke-width="2"')
    s += c(25, -38, 5.5, SKIN)
    return s


NW_SKIN = "#b97a4e"
NW_SH = "#96603a"


def jaguar_warrior():
    s = T("shadow") + shadow() + T("body")
    Y, R = "#e8b440", "#2b1b14"
    s += legs(Y, "#7a4a2a")
    s += c(-8, -8, 1.6, R, 'stroke="none"') + c(8, -9, 1.6, R, 'stroke="none"')
    # pelt suit
    s += p("M-20,-50 L-22,-10 L22,-10 L20,-50 Z", Y)
    s += ns("M6,-50 L20,-50 L22,-10 L9,-10 Z", "#c48a26", 0.9)
    for (x, y) in [(-12, -42), (-2, -36), (10, -44), (-14, -24), (4, -22), (14, -30), (-6, -16)]:
        s += f'<circle cx="{x}" cy="{y}" r="2.6" fill="none" stroke="{R}" stroke-width="1.6"/><circle cx="{x}" cy="{y}" r="0.9" fill="{R}" stroke="none"/>'
    s += p("M-22,-14 L22,-14 L22,-8 L-22,-8 Z", "#f3ead2", 'stroke-width="1.6"')
    s += p("M-10,-14 L-6,-4 L-2,-14 M2,-14 L6,-4 L10,-14", "#f3ead2", 'stroke-width="1.4"')
    # face inside the jaguar helm
    s += p("M-28,-68 Q-30,-104 0,-106 Q30,-104 28,-68 Q24,-50 0,-48 Q-24,-50 -28,-68 Z", Y)
    s += c(0, -68, 16, NW_SKIN, 'stroke-width="2"')
    s += eyes(-69, dx=6, angry=True)
    s += p("M-4,-58 L4,-58", "none", 'stroke-width="2"')
    s += p("M-6,-63 L-2,-62 M6,-63 L2,-62", "none", 'stroke="#2f63ad" stroke-width="1.6"')
    # upper jaw + ears + teeth
    s += p("M-26,-82 Q0,-96 26,-82 Q24,-94 14,-100 Q0,-104 -14,-100 Q-24,-94 -26,-82 Z", Y)
    s += p("M-16,-84 L-13,-78 L-10,-84 M10,-84 L13,-78 L16,-84", "#f3ead2", 'stroke-width="1.4"')
    s += p("M-20,-100 L-24,-112 L-12,-104 Z M20,-100 L24,-112 L12,-104 Z", Y, 'stroke-width="2"')
    s += c(-9, -94, 2.6, "#f6c431", 'stroke-width="1.2"') + c(9, -94, 2.6, "#f6c431", 'stroke-width="1.2"')
    for (x, y) in [(-18, -92), (18, -92), (0, -100)]:
        s += f'<circle cx="{x}" cy="{y}" r="1.8" fill="{R}" stroke="none"/>'
    # macuahuitl
    s += T("weapon")
    s += p("M21,-40 L29,-40 L30,-100 Q25,-106 20,-100 Z", "#8b5a2b", 'stroke-width="2.2"')
    for yy in range(-96, -46, 9):
        s += f'<path d="M20,{yy} L15,{yy+3} L20,{yy+6} Z M30,{yy} L35,{yy+3} L30,{yy+6} Z" fill="#2d3240" stroke-width="1.2"/>'
    s += c(25, -38, 5.5, NW_SKIN)
    # chimalli shield with feather fringe
    s += T("shield")
    for a in range(0, 360, 30):
        import math
        x, y = -27 + 22 * math.cos(math.radians(a)), -32 + 22 * math.sin(math.radians(a))
        s += f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="4" ry="6" transform="rotate({a+90} {x:.1f} {y:.1f})" fill="{"#2e8b6a" if a % 60 else "#e0533a"}" stroke-width="1.2"/>'
    s += c(-27, -32, 18, "#f3ead2")
    s += p("M-27,-50 A18,18 0 0 1 -27,-14 Z", "#2f63ad", 'stroke="none"')
    s += c(-27, -32, 18, "none")
    s += c(-27, -32, 6, "#e6b845", 'stroke-width="1.6"')
    return s


def eagle_warrior():
    s = T("shadow") + shadow() + T("body")
    W_, B_ = "#f3ead2", "#7a5536"
    s += legs(W_, "#7a4a2a")
    # feathered suit
    s += p("M-20,-50 L-22,-10 L22,-10 L20,-50 Z", W_)
    s += ns("M6,-50 L20,-50 L22,-10 L9,-10 Z", "#d6cbb2", 0.9)
    for yy in (-44, -36, -28, -20):
        for xx in range(-16, 20, 8):
            s += f'<path d="M{xx-3},{yy} Q{xx},{yy+5} {xx+3},{yy}" fill="none" stroke="#b9a98a" stroke-width="1.2"/>'
    s += p("M-22,-14 L22,-14 L22,-8 L-22,-8 Z", "#b8342c", 'stroke-width="1.6"')
    # wings at shoulders
    s += p("M-20,-52 Q-36,-56 -40,-36 Q-32,-42 -26,-40 Q-30,-32 -28,-26 Q-22,-34 -20,-40 Z", B_)
    s += p("M20,-52 Q36,-56 40,-36 Q32,-42 26,-40 Q30,-32 28,-26 Q22,-34 20,-40 Z", B_)
    # face
    s += c(0, -68, 18, NW_SKIN)
    s += eyes(-68, dx=6, angry=True)
    s += p("M-4,-57 L4,-57", "none", 'stroke-width="2"')
    # eagle helm: crown + beak over the brow
    s += p("M-24,-70 Q-26,-102 0,-104 Q26,-102 24,-70 Q20,-82 0,-84 Q-20,-82 -24,-70 Z", B_)
    s += p("M-16,-88 Q0,-96 16,-88 Q10,-104 0,-104 Q-10,-104 -16,-88 Z", W_, 'stroke-width="2"')
    s += p("M-10,-86 Q0,-90 10,-86 Q6,-74 0,-70 Q-4,-76 -10,-86 Z", "#e6b845", 'stroke-width="2"')
    s += c(-9, -94, 2.4, "#f6c431", 'stroke-width="1.2"') + c(9, -94, 2.4, "#f6c431", 'stroke-width="1.2"')
    s += p("M-4,-104 Q-8,-120 -2,-126 Q2,-116 4,-104 Z", "#2e8b6a", 'stroke-width="1.6"')
    # tepoztopilli (spear with obsidian edge)
    s += T("weapon")
    s += p("M23,-24 L27,-24 L27,-112 L23,-112 Z", "#8b5a2b", 'stroke-width="2"')
    s += p("M25,-136 L31,-112 L19,-112 Z", "#8b5a2b", 'stroke-width="2"')
    for yy in (-128, -122, -116):
        s += f'<path d="M21,{yy} L17,{yy+2} L21,{yy+4} Z M29,{yy} L33,{yy+2} L29,{yy+4} Z" fill="#2d3240" stroke-width="1"/>'
    s += c(25, -40, 5.5, NW_SKIN)
    return s


def comanche():
    s = T("shadow") + shadow() + T("body")
    BK = "#c9a46a"
    s += legs("#a8834e", "#8a5a36")
    s += p("M-12,-12 L-14,-6 M12,-12 L14,-6", "none", 'stroke-width="1.6"')
    # buckskin shirt with fringe
    s += p("M-19,-50 L-22,-10 L22,-10 L19,-50 Z", BK)
    s += ns("M6,-50 L19,-50 L22,-10 L9,-10 Z", "#a8834e", 0.9)
    for xx in range(-20, 22, 4):
        s += f'<path d="M{xx},-10 L{xx},-5" fill="none" stroke="#8a5a36" stroke-width="1.4"/>'
    s += p("M-16,-44 Q0,-38 16,-44", "none", 'stroke="#2f63ad" stroke-width="3"')
    s += p("M-16,-44 Q0,-38 16,-44", "none", 'stroke="#f3ead2" stroke-width="1" stroke-dasharray="2 2"')
    s += p("M-22,-26 L22,-26 L22,-21 L-22,-21 Z", "#6b3e22", 'stroke-width="1.6"')
    # head: long braids, part line, two feathers tied at the back
    s += p("M-20,-66 Q-24,-40 -18,-26 L-14,-26 Q-18,-44 -14,-64 Z", "#2a1a14", 'stroke-width="2"')
    s += p("M20,-66 Q24,-40 18,-26 L14,-26 Q18,-44 14,-64 Z", "#2a1a14", 'stroke-width="2"')
    s += p("M-18,-36 L-14,-36 M18,-36 L14,-36", "none", 'stroke="#b8342c" stroke-width="3"')
    s += c(0, -70, 22, NW_SKIN)
    s += ns("M8,-90 A22,22 0 0 1 21,-60 Q14,-72 8,-90 Z", NW_SH, 0.8)
    s += p("M-22,-70 Q-24,-96 0,-96 Q24,-96 22,-70 Q18,-84 2,-86 L0,-80 L-2,-86 Q-18,-84 -22,-70 Z", "#2a1a14")
    s += eyes(-70, angry=True)
    s += p("M-5,-57 L5,-57", "none", 'stroke-width="2"')
    s += p("M12,-92 Q20,-112 26,-118 Q24,-104 16,-90 Z", "#f3ead2", 'stroke-width="1.6"')
    s += p("M23,-112 L26,-118 L24,-110 Z", "#2a1a14", 'stroke="none"')
    # lance with pennant feathers
    s += T("weapon")
    s += p("M23,-22 L27,-22 L27,-138 L23,-138 Z", "#a8743a", 'stroke-width="2"')
    s += p("M25,-156 L29,-138 L21,-138 Z", "#b9c3cb", 'stroke-width="1.8"')
    s += p("M27,-130 Q34,-126 33,-118 M27,-120 Q33,-116 32,-108", "none", 'stroke="#f3ead2" stroke-width="3"')
    s += c(25, -40, 5.5, NW_SKIN)
    # painted buffalo-hide shield
    s += T("shield")
    s += c(-27, -32, 19, "#e8d6ae")
    s += p("M-27,-51 A19,19 0 0 0 -46,-32 L-27,-32 Z", "#2f63ad", 'stroke="none"')
    s += p("M-38,-28 L-27,-40 L-16,-28", "none", 'stroke="#b8342c" stroke-width="3"')
    s += c(-27, -32, 19, "none")
    for (x, y) in [(-40, -14), (-27, -11), (-14, -14)]:
        s += p(f"M{x},{y} L{x-1},{y+10} L{x+2},{y+10} Z", "#f3ead2", 'stroke-width="1.2"')
    return s


def aztec_temple():
    s = shadow(64, 15)
    for i, (w, h) in enumerate([(60, 0), (48, -16), (36, -32)]):
        s += p(f"M{-w},{h} L{-w+6},{h-16} L{w-6},{h-16} L{w},{h} Z", "#d8cbb0" if i % 2 == 0 else "#cbbd9e")
        s += ns(f"M{w//3},{h} L{w//3},{h-16} L{w-6},{h-16} L{w},{h} Z", "#b3a487", 0.8)
    s += p("M-8,0 L-8,-48 L8,-48 L8,0 Z", "#c4553a")
    for yy in range(-44, 0, 6):
        s += f'<path d="M-8,{yy} L8,{yy}" fill="none" stroke="#963b27" stroke-width="1.4"/>'
    s += p("M-20,-48 L-20,-72 L20,-72 L20,-48 Z", "#efe6d2")
    s += p("M-6,-48 L-6,-62 L6,-62 L6,-48 Z", "#3a2418")
    s += p("M-24,-72 L24,-72 L18,-86 L-18,-86 Z", "#2f63ad")
    for xx in (-14, -6, 2, 10):
        s += f'<path d="M{xx},-84 L{xx+4},-84 L{xx+4},-90 L{xx},-90 Z" fill="#efe6d2" stroke-width="1.4"/>'
    s += p("M-20,-66 L20,-66", "none", 'stroke="#e0533a" stroke-width="2.4"')
    return s


def tipi():
    s = shadow(40, 11)
    s += p("M-34,0 L-4,-74 L4,-74 L34,0 Z", "#e8d6ae")
    s += ns("M2,-74 L34,0 L12,0 Z", "#c9b48a", 0.9)
    s += p("M-28,-14 L28,-14 L26,-20 L-26,-20 Z", "#b8342c", 'stroke="none"')
    s += p("M-20,-34 L20,-34 L18,-38 L-18,-38 Z", "#2f63ad", 'stroke="none"')
    s += p("M-34,0 L-4,-74 L4,-74 L34,0 Z", "none")
    s += p("M-8,0 L0,-26 L8,0 Z", "#6b4a2c")
    s += p("M-4,-74 L-12,-92 M4,-74 L12,-92 M0,-74 L0,-94", "none", 'stroke="#6b4320" stroke-width="2.4"')
    return s
