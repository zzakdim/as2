"""More code-drawn sprites for Muster v0.4: new warbands, heroes, foes and buildings.
Same kit and conventions as art.py: drawn around the feet at (0,0), forward is -x,
<!--part:X--> markers split animation layers."""
from art import *  # noqa


# ---------------------------------------------------------------- soldiers

def crossbowman():
    s = T("shadow") + shadow() + T("body")
    # pavise slung on the back
    s += p("M8,-70 L34,-66 L32,-14 L10,-12 Z", "#3d6a8a")
    s += p("M14,-62 L28,-60 L27,-22 L15,-20 Z", "none", 'stroke="#e6b845" stroke-width="2"')
    s += p("M21,-58 L21,-26 M15,-42 L27,-41", "none", 'stroke="#f3ead2" stroke-width="3"')
    s += legs("#7a2a24", "#3a2418")
    # padded jack, quartered
    s += p("M-19,-50 L-22,-10 L22,-10 L19,-50 Z", "#f3ead2")
    s += ns("M0,-50 L19,-50 L22,-10 L0,-10 Z", "#b8342c", 0.95)
    s += p("M0,-50 L0,-10", "none", 'stroke-width="1.6"')
    for yy in (-42, -34, -26, -18):
        s += f'<path d="M-20,{yy} L20,{yy}" fill="none" stroke="#2b1b14" stroke-width="1" opacity="0.35"/>'
    s += p("M-21,-28 L21,-28 L21,-23 L-21,-23 Z", "#5b3a26", 'stroke-width="1.8"')
    s += p("M14,-26 L22,-26 L24,-8 L16,-8 Z", "#7a4a26", 'stroke-width="1.6"')  # bolt case
    # head
    s += c(0, -72, 22, SKIN)
    s += ns("M8,-92 A22,22 0 0 1 21,-62 Q14,-74 8,-92 Z", SKIN_SH, 0.8)
    s += eyes(-72)
    s += p("M-6,-58 L6,-58", "none", 'stroke-width="2.2"')
    s += p("M-13,-62 Q0,-54 13,-62", "none", 'stroke="#5a3a24" stroke-width="2.6"')  # moustache
    # kettle hat
    s += p("M-34,-80 Q0,-90 34,-80 Q30,-74 0,-78 Q-30,-74 -34,-80 Z", "#aeb8c0")
    s += p("M-21,-80 Q-22,-102 0,-102 Q22,-102 21,-80 Z", "#c3ccd3")
    s += ns("M6,-101 Q22,-98 21,-80 L10,-80 Z", "#8f9ba5", 0.9)
    # crossbow, held level in front
    s += T("weapon")
    s += p("M-42,-46 L-4,-42 L-4,-38 L-42,-42 Z", "#8a5a30", 'stroke-width="2"')
    s += p("M-40,-60 Q-46,-44 -40,-28", "none", 'stroke="#2b1b14" stroke-width="6"')
    s += p("M-40,-60 Q-46,-44 -40,-28", "none", 'stroke="#9aa3ab" stroke-width="3"')
    s += p("M-40,-60 L-30,-44 L-40,-28", "none", 'stroke="#efe6d2" stroke-width="1.4"')
    s += p("M-30,-46 L-50,-46", "none", 'stroke="#2b1b14" stroke-width="2.4"')
    s += c(-10, -40, 6, SKIN)
    s += T("body")
    return s


def centurion():
    s = legionary()
    # gold-trimmed cuirass, silver phalerae and a taller crest: the officer of the legion
    s = s.replace('"#c3ccd3"', '"#d7b25a"').replace('"#8f9ba5"', '"#a8842e"')
    s = s.replace("M-32,-100 Q-30,-122 0,-124 Q30,-122 32,-100 Q0,-108 -32,-100 Z",
                  "M-36,-98 Q-34,-132 0,-134 Q34,-132 36,-98 Q0,-108 -36,-98 Z")
    return s


def shieldmaiden():
    s = T("shadow") + shadow() + T("body")
    # long braid behind
    s += p("M14,-74 Q30,-60 26,-34 Q24,-28 20,-32 Q24,-52 10,-68 Z", "#e0b04a")
    for yy in (-58, -48, -40):
        s += f'<path d="M{18 + (yy + 58) * 0.25:.0f},{yy} l7,3" fill="none" stroke="#a87a26" stroke-width="1.6"/>'
    s += p("M-24,-52 Q-34,-26 -30,-6 L30,-6 Q34,-26 24,-52 Z", "#2f6a5a")  # cloak
    s += legs("#5b4a3a", "#3a2a1e")
    s += p("M-19,-50 L-22,-10 L22,-10 L19,-50 Z", "#a4adb5")
    s += ns("M6,-50 L19,-50 L22,-10 L9,-10 Z", "#7f8a94", 0.85)
    s += mail(-18, 20, -44, -14)
    s += p("M-21,-30 L21,-30 L21,-25 L-21,-25 Z", "#6b3e22", 'stroke-width="2"')
    s += p("M-3,-31 L3,-31 L3,-24 L-3,-24 Z", "#e6b845", 'stroke-width="1.5"')
    # sword hand
    s += T("weapon")
    s += p("M23,-46 L28,-46 L28,-90 L25.5,-96 L23,-90 Z", "#e6ebef", 'stroke-width="2.2"')
    s += p("M18,-46 L33,-46 L33,-42 L18,-42 Z", "#6b4a2c", 'stroke-width="2"')
    s += c(25.5, -37, 6, "#efc39c")
    s += T("body")
    # head
    s += c(0, -72, 22, "#efc39c")
    s += ns("M8,-92 A22,22 0 0 1 21,-62 Q14,-74 8,-92 Z", "#d29e78", 0.8)
    s += eyes(-71, dx=7.5, r=3.0)
    s += p("M-5,-58 Q0,-55 5,-58", "none", 'stroke-width="2.2"')
    s += p("M-9,-64 L-5,-65 M9,-64 L5,-65", "none", 'stroke="#c06a50" stroke-width="2.4" opacity="0.6"')
    # fringe and helm band
    s += p("M-22,-74 Q-22,-96 0,-96 Q22,-96 22,-74 Q14,-84 0,-84 Q-14,-84 -22,-74 Z", "#e0b04a")
    s += p("M-23,-84 Q-22,-104 0,-106 Q22,-104 23,-84 Q0,-94 -23,-84 Z", "#b9c3cb")
    s += ns("M6,-105 Q22,-102 23,-84 L10,-88 Z", "#8d99a3", 0.85)
    s += p("M-23,-86 Q0,-96 23,-86", "none", 'stroke="#e6b845" stroke-width="3"')
    # round shield, green and gold
    s += T("shield")
    s += c(-27, -34, 22, "#2f6a5a")
    s += ns("M-27,-34 L-27,-56 A22,22 0 0 0 -49,-34 Z", "#e6b845")
    s += ns("M-27,-34 L-27,-12 A22,22 0 0 0 -5,-34 Z", "#e6b845")
    s += c(-27, -34, 22, "none")
    s += c(-27, -34, 6.5, "#b9c3cb")
    return s


def chieftain():
    """The Chieftain: a Celtic war-leader with a long spear and a war horn. Red braids,
    blue woad on the cheeks, a bronze torc and a checked cloak."""
    s = T("shadow") + shadow() + T("body")
    # two red braids behind
    for x0, sg in ((-12, -1), (12, 1)):
        s += p(f"M{x0},-72 Q{x0 + sg * 14},-56 {x0 + sg * 10},-30 Q{x0 + sg * 8},-24 {x0 + sg * 4},-28 Q{x0 + sg * 8},-50 {x0 - sg * 2},-66 Z", "#c0582a")
        for yy in (-58, -48, -38):
            s += f'<path d="M{x0 + sg * (10 + (yy + 58) * 0.05):.0f},{yy} l{sg * 6},3" fill="none" stroke="#8a3a1a" stroke-width="1.6"/>'
    # checked cloak
    s += p("M-24,-52 Q-34,-26 -30,-6 L30,-6 Q34,-26 24,-52 Z", "#3f6b3a")
    for xx in (-20, -8, 4, 16):
        s += f'<path d="M{xx},-50 L{xx + 2},-8" fill="none" stroke="#c9a54a" stroke-width="2" opacity="0.7"/>'
    for yy in (-40, -26, -14):
        s += f'<path d="M-28,{yy} L28,{yy}" fill="none" stroke="#2a4a26" stroke-width="2" opacity="0.7"/>'
    s += legs("#7a5a3a", "#3a2a1e")
    # tunic with a woven belt
    s += p("M-19,-50 L-22,-10 L22,-10 L19,-50 Z", "#b0823e")
    s += ns("M6,-50 L19,-50 L22,-10 L9,-10 Z", "#8a6328", 0.85)
    s += p("M-21,-30 L21,-30 L21,-25 L-21,-25 Z", "#5b2f1e", 'stroke-width="2"')
    for xx in (-15, -7, 1, 9, 17):
        s += f'<path d="M{xx},-30 l3,5" fill="none" stroke="#e6b845" stroke-width="1.4"/>'
    # war horn on a cord at the hip
    s += p("M-26,-22 Q-30,-8 -16,-6 L-14,-10 Q-24,-12 -21,-22 Z", "#efe3c6", 'stroke-width="2"')
    s += p("M-26,-22 L-20,-23", "none", 'stroke="#b8862a" stroke-width="3"')
    # long spear held upright
    s += T("weapon")
    s += p("M23,-140 L27,-140 L27,4 L23,4 Z", "#7a4a2a", 'stroke-width="2"')
    s += p("M25,-164 L31,-140 L25,-134 L19,-140 Z", "#d9b36a", 'stroke-width="2.2"')
    s += p("M21,-138 L29,-138 L29,-134 L21,-134 Z", "#5b2f1e", 'stroke-width="1.6"')
    s += c(25, -37, 6, "#f1c6a2")
    s += T("body")
    # head
    s += c(0, -72, 22, "#f1c6a2")
    s += ns("M8,-92 A22,22 0 0 1 21,-62 Q14,-74 8,-92 Z", "#d39d7a", 0.8)
    s += eyes(-71, dx=7.5, r=3.0)
    s += p("M-5,-58 Q0,-55 5,-58", "none", 'stroke-width="2.2"')
    # blue woad: a small chevron on each cheek
    for sg in (-1, 1):
        s += p(f"M{sg * 10},-65 l{sg * 4},-3 l{sg * 4},3", "none", 'stroke="#3a6fb4" stroke-width="2.4" opacity="0.85"')
    # red hair, a fringe swept to one side
    s += p("M-23,-72 Q-24,-98 0,-98 Q24,-98 23,-72 Q16,-86 4,-86 Q-8,-80 -23,-72 Z", "#c0582a")
    s += p("M-10,-96 Q-2,-90 6,-92 M2,-97 Q10,-92 16,-92", "none", 'stroke="#8a3a1a" stroke-width="1.6"')
    # bronze torc at the neck
    s += p("M-13,-50 Q0,-44 13,-50", "none", 'stroke="#2b1b14" stroke-width="6"')
    s += p("M-13,-50 Q0,-44 13,-50", "none", 'stroke="#d9a43a" stroke-width="3.4"')
    s += c(-13, -50, 3, "#d9a43a", 'stroke-width="1.6"') + c(13, -50, 3, "#d9a43a", 'stroke-width="1.6"')
    return s


# ---------------------------------------------------------------- foes

def harpy():
    """Carrion harpy: a jackal-faced vulture. Wings are the legL/legR layers so the walk
    cycle flaps them. Drawn at ground level; the renderer lifts flyers."""
    s = T("shadow") + shadow(22, 6)
    s += T("legL")
    s += p("M-2,-58 Q-30,-96 -58,-92 Q-48,-84 -50,-76 Q-40,-80 -36,-70 Q-28,-76 -22,-64 Q-12,-66 -6,-52 Z", "#5a4636")
    s += p("M-50,-84 L-36,-74 M-40,-86 L-26,-70", "none", 'stroke="#3a2c22" stroke-width="1.6"')
    s += T("legR")
    s += p("M4,-58 Q30,-100 60,-98 Q50,-88 52,-80 Q42,-84 38,-74 Q30,-80 24,-66 Q14,-68 8,-52 Z", "#4a382a")
    s += T("body")
    # body: ragged feathers
    s += p("M-16,-62 Q-22,-34 -8,-22 L8,-22 Q22,-34 16,-62 Q0,-70 -16,-62 Z", "#6e5642")
    s += ns("M4,-66 Q18,-62 16,-40 Q14,-28 8,-22 L4,-22 Z", "#4f3c2e", 0.9)
    s += p("M-10,-26 L-12,-12 M-4,-24 L-4,-10 M4,-24 L4,-10 M10,-26 L12,-12", "none", 'stroke="#3a2c22" stroke-width="2"')
    # talons
    s += p("M-8,-22 L-10,-10 L-14,-6 M-10,-10 L-6,-6 M8,-22 L10,-10 L6,-6 M10,-10 L14,-6", "none", 'stroke="#d9b45a" stroke-width="2.4"')
    # bald neck + jackal head
    s += p("M-6,-62 Q-8,-72 -4,-78 L6,-78 Q8,-70 6,-62 Z", "#c48a7a")
    s += p("M-10,-86 L-18,-104 L-2,-90 Z", "#6e5642")
    s += p("M6,-90 L12,-106 L16,-86 Z", "#6e5642")
    s += c(2, -80, 13, "#7a6048")
    s += p("M-6,-82 Q-24,-84 -28,-76 Q-24,-70 -14,-72 Q-6,-72 -4,-76 Z", "#9a7c5e")
    s += p("M-28,-78 Q-30,-74 -26,-72", "none", 'stroke="#d9b45a" stroke-width="3"')
    s += f'<ellipse cx="-2" cy="-84" rx="3.6" ry="2.6" fill="#e8f25a" stroke-width="1.4"/>'
    s += c(-3, -84, 1.3, OUT, 'stroke="none"')
    s += p("M-8,-89 L2,-87", "none", 'stroke-width="2.2"')
    return s


def scarab():
    """Bronze scarab: a huge armored beetle. Legs scuttle via legL/legR."""
    s = T("shadow") + shadow(34, 8)
    s += T("legL")
    s += p("M-20,-14 L-30,-4 L-34,0 M-6,-12 L-10,-2 L-14,0 M10,-12 L14,-2 L12,0", "none", 'stroke="#3a2a14" stroke-width="4"')
    s += T("legR")
    s += p("M-14,-14 L-22,-6 L-24,0 M2,-12 L4,-4 L2,0 M18,-14 L26,-4 L30,0", "none", 'stroke="#2a1e0e" stroke-width="4"')
    s += T("body")
    # shell
    s += p("M-34,-20 Q-36,-56 0,-58 Q36,-56 34,-20 Q20,-10 0,-10 Q-20,-10 -34,-20 Z", "#b0782c")
    s += ns("M2,-58 Q36,-56 34,-20 Q20,-10 4,-10 Z", "#8a5a1e", 0.9)
    s += ns("M-24,-50 Q-18,-54 -10,-54 Q-20,-46 -24,-36 Z", "#f1d28a", 0.55)
    s += p("M0,-58 L0,-10", "none", 'stroke-width="2.2"')
    s += p("M-30,-30 Q0,-24 30,-30", "none", 'stroke="#6a4414" stroke-width="1.8"')
    s += c(-16, -40, 4, "#3fa6a0", 'stroke-width="1.6"')
    s += c(16, -40, 4, "#3fa6a0", 'stroke-width="1.6"')
    # head with horn
    s += p("M-34,-22 Q-48,-26 -50,-34 Q-46,-44 -32,-40 Z", "#5e3e16")
    s += p("M-46,-38 Q-62,-56 -52,-70 Q-52,-54 -40,-42 Z", "#c9963c")
    s += c(-42, -32, 2.2, "#ff6a3a", 'stroke="none"')
    return s


# ---------------------------------------------------------------- buildings

def trebuchet():
    s = shadow(62, 14)
    # base frame
    s += p("M-50,0 L-44,-12 L44,-12 L50,0 Z", "#7a5536")
    s += p("M-50,0 L-44,-12 L44,-12 L50,0 Z", "none")
    for xx in (-36, 36):
        s += c(xx, -4, 8, "#5e3e22")
        s += c(xx, -4, 3, "#c9a46a", 'stroke-width="1.4"')
    # A-frame uprights
    s += p("M-30,-12 L-6,-84 L-2,-84 L-22,-12 Z", "#8a6038")
    s += p("M30,-12 L6,-84 L2,-84 L22,-12 Z", "#6e4a2a")
    s += p("M-18,-46 L18,-46", "none", 'stroke="#5e3e22" stroke-width="5"')
    # throwing arm, cocked back
    s += p("M-56,-118 L4,-86 L2,-80 L-58,-112 Z", "#9a6c3e")
    s += p("M-56,-118 L-64,-96", "none", 'stroke="#d9c49a" stroke-width="2"')
    s += e(-66, -92, 6, 5, "#8a8478")
    # counterweight box
    s += p("M8,-86 L30,-74 L30,-50 L8,-50 Z", "#5e4a3a")
    s += p("M10,-66 L28,-66", "none", 'stroke="#3a2a1e" stroke-width="1.6"')
    s += c(0, -84, 5, "#c9a46a", 'stroke-width="2"')
    # stone pile
    for (x, y, r) in [(40, -16, 7), (52, -14, 6), (46, -24, 6)]:
        s += c(x, y, r, "#a39985", 'stroke-width="2"')
    return s


def crossbow_post():
    s = shadow(58, 13)
    # timber guard post
    s += p("M-40,0 L-40,-40 L20,-40 L20,0 Z", "#b9875a")
    s += ns("M-4,-40 L20,-40 L20,0 L-4,0 Z", "#946642", 0.9)
    for yy in (-30, -20, -10):
        s += f'<path d="M-38,{yy} L18,{yy}" fill="none" stroke="#6b4a2c" stroke-width="1.6"/>'
    s += p("M-48,-36 L-10,-62 L28,-36 Z", "#b8342c")
    s += ns("M-10,-62 L28,-36 L8,-36 Z", "#8a221c", 0.9)
    s += p("M-20,0 L-20,-22 L-6,-22 L-6,0 Z", "#3a2418")
    # three pavises standing in front
    for i, x in enumerate((28, 44, 60)):
        s += p(f"M{x - 8},4 L{x - 7},-30 Q{x},-34 {x + 7},-30 L{x + 8},4 Z", "#3d6a8a" if i % 2 == 0 else "#f3ead2")
        s += p(f"M{x},-28 L{x},2 M{x - 6},-14 L{x + 6},-14", "none", f'stroke="{"#f3ead2" if i % 2 == 0 else "#b8342c"}" stroke-width="2.4"')
    return s


def byzantine_guardhouse():
    s = shadow(62, 14)
    s += p("M-48,0 L-48,-52 L48,-52 L48,0 Z", "#e7dcc4")
    s += ns("M18,-52 L48,-52 L48,0 L18,0 Z", "#c4b69a", 0.9)
    for yy in (-40, -24, -8):
        s += f'<path d="M-46,{yy} L46,{yy}" fill="none" stroke="#c0392b" stroke-width="3" opacity="0.65"/>'
    s += p("M-14,0 L-14,-28 Q0,-44 14,-28 L14,0 Z", "#3a2418")
    # dome with gilt cross
    s += p("M-34,-52 Q-34,-92 0,-94 Q34,-92 34,-52 Z", "#6a4a8a")
    s += ns("M2,-94 Q34,-92 34,-52 L14,-52 Q18,-80 2,-94 Z", "#4a3266", 0.9)
    s += p("M0,-94 L0,-112 M-6,-106 L6,-106", "none", 'stroke="#e6b845" stroke-width="3.4"')
    # banner with double-headed eagle stand-in: gold on purple
    s += p("M30,-50 L46,-50 L46,-20 L38,-26 L30,-20 Z", "#6a4a8a", 'stroke-width="2"')
    s += c(38, -38, 4, "#e6b845", 'stroke-width="1.4"')
    return s


def preceptory():
    return knights_keep(False)
