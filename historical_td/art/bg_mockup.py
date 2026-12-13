import sys, random
sys.path.insert(0, '/home/claude/td')
from art import *

W, H = 1280, 600
rnd = random.Random(7)
PATH = "M1310,160 C1160,140 1040,130 990,200 C940,280 905,352 780,370 C660,388 560,362 470,300 C385,242 300,232 240,300 C190,360 140,425 -20,432"
RIVER = "M705,-20 C690,80 600,120 612,200 C624,290 700,330 650,420 C610,490 560,540 595,620"

o = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">']
o.append('''<defs>
<linearGradient id="fire" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff3b0"/><stop offset="0.45" stop-color="#ffb02e"/><stop offset="1" stop-color="#e0451f"/></linearGradient>
<radialGradient id="vig" cx="0.5" cy="0.5" r="0.75"><stop offset="0.6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#2b1b14" stop-opacity="0.35"/></radialGradient>
</defs>''')
# ground
o.append(f'<rect width="{W}" height="{H}" fill="#97b356"/>')
for _ in range(38):
    x, y = rnd.uniform(0, W), rnd.uniform(0, H)
    rx, ry = rnd.uniform(40, 120), rnd.uniform(20, 50)
    col = rnd.choice(["#a6c163", "#8aa64c", "#a3bd5e"])
    o.append(f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{rx:.0f}" ry="{ry:.0f}" fill="{col}" opacity="0.8"/>')
# grass tufts
for _ in range(120):
    x, y = rnd.uniform(0, W), rnd.uniform(0, H)
    o.append(f'<path d="M{x:.0f},{y:.0f} l-3,-7 M{x:.0f},{y:.0f} l0,-9 M{x:.0f},{y:.0f} l3,-7" stroke="#6f8c3a" stroke-width="1.6" stroke-linecap="round" fill="none"/>')
# flowers
for _ in range(50):
    x, y = rnd.uniform(0, W), rnd.uniform(0, H)
    col = rnd.choice(["#f3ead2", "#f2c84b", "#e0736b"])
    o.append(f'<circle cx="{x:.0f}" cy="{y:.0f}" r="2.4" fill="{col}"/>')

# river
o.append(f'<path d="{RIVER}" fill="none" stroke="{OUT}" stroke-width="64" stroke-linecap="round"/>')
o.append(f'<path d="{RIVER}" fill="none" stroke="#c9b07c" stroke-width="58" stroke-linecap="round"/>')
o.append(f'<path d="{RIVER}" fill="none" stroke="#3f8fc2" stroke-width="46" stroke-linecap="round"/>')
o.append(f'<path d="{RIVER}" fill="none" stroke="#5aaad6" stroke-width="28" stroke-linecap="round"/>')
o.append(f'<path d="{RIVER}" fill="none" stroke="#bfe3f2" stroke-width="3" stroke-dasharray="14 40" stroke-linecap="round" transform="translate(-6,0)"/>')
o.append(f'<path d="{RIVER}" fill="none" stroke="#bfe3f2" stroke-width="3" stroke-dasharray="8 52" stroke-dashoffset="20" stroke-linecap="round" transform="translate(8,0)"/>')

# road
o.append(f'<path d="{PATH}" fill="none" stroke="{OUT}" stroke-width="80" stroke-linecap="round"/>')
o.append(f'<path d="{PATH}" fill="none" stroke="#b8894f" stroke-width="74" stroke-linecap="round"/>')
o.append(f'<path d="{PATH}" fill="none" stroke="#ddb77c" stroke-width="60" stroke-linecap="round"/>')
o.append(f'<path d="{PATH}" fill="none" stroke="#c99f63" stroke-width="2.4" stroke-dasharray="22 16" transform="translate(0,-12)" opacity="0.8"/>')
o.append(f'<path d="{PATH}" fill="none" stroke="#c99f63" stroke-width="2.4" stroke-dasharray="18 22" transform="translate(0,12)" opacity="0.8"/>')
for _ in range(0):
    pass

# bridge over river where road crosses (~x 610-700)
o.append(f'<path d="M604,352 Q655,372 706,374 L706,392 Q655,390 604,370 Z" fill="#ddb77c" stroke="none"/>')
o.append(g(f'<path d="M596,331 Q652,352 712,350 L712,358 Q652,360 596,339 Z" fill="#d8cbb0"/>'
           f'<path d="M596,392 Q652,410 712,404 L712,414 Q652,420 596,402 Z" fill="#d8cbb0"/>'
           + ''.join(f'<path d="M{x},{336 + (x-596)*0.2:.0f} l0,6" fill="none" stroke-width="1.4"/>' for x in range(608, 712, 14)), lw=2.4))

# entrance chevrons
for i, (x, y) in enumerate([]):
    o.append(f'<path d="M{x},{y-12} l-12,12 l12,12" fill="none" stroke="#7a1f19" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" opacity="{0.9-i*0.3}"/>')

# ---- sprite list sorted by y for depth
spr = []
o_peb = []
o_extra = []
def add(y, svg):
    spr.append((y, svg))

# trees / decor
for (x, y, h) in [(40, 60, 1.0), (70, 90, 0.8), (118, 60, 1.1), (520, 120, 0.9), (548, 136, 0.7), (760, 120, 1.0),
                  (790, 100, 0.8), (870, 70, 0.95), (1160, 520, 1.0),
                  (40, 560, 1.0), (72, 586, 0.8), (380, 560, 0.9), (720, 560, 1.0), (750, 586, 0.8), (1255, 420, 1.0)]:
    add(y, g(cypress(h), x, y, 0.62, lw=3.4))
for (x, y, sz) in [(230, 40, 1.1), (330, 140, 1.0), (980, 60, 1.2), (1100, 40, 0.9), (1240, 560, 1.1), (860, 560, 1.0),
                   (480, 580, 1.0), (180, 520, 0.9), (1010, 410, 0.9), (580, 70, 0.8)]:
    add(y, g(olive(sz), x, y, 0.75, lw=3.0))
for (x, y, sz) in [(140, 230, 1.0), (560, 240, 0.8), (1150, 252, 0.9), (930, 540, 1.1), (290, 470, 0.8), (1210, 480, 0.7)]:
    add(y, g(rock(sz), x, y, 0.9, lw=2.6))
# ruins
add(220, g(column(0), 175, 220, 0.62, lw=3.4))
add(232, g(column(22), 200, 232, 0.62, lw=3.4))
add(245, g('<path d="M-14,0 L14,0 L12,-9 L-12,-9 Z" fill="#efe6d2"/>', 222, 245, 0.8, lw=2.4))

# city gate at left exit
gate = (f'<path d="M-40,40 L-40,-70 L60,-70 L60,40 Z" fill="{STONE}"/>'
        f'<path d="M-6,40 L-6,-6 Q10,-26 26,-6 L26,40 Z" fill="#3a2418"/>'
        f'<path d="M-46,-70 L66,-70 L66,-82 L-46,-82 Z" fill="#e7dcc4"/>'
        + ''.join(f'<path d="M{x},-82 l0,-10 l10,0 l0,10" fill="#e7dcc4"/>' for x in range(-44, 64, 18))
        + f'<path d="M-36,-40 Q10,-34 56,-40 M-36,-14 Q10,-8 56,-14 M-36,14 Q10,18 56,14" fill="none" stroke="#8f8068" stroke-width="1.6"/>')
add(380, g(gate, 34, 372, 0.95, lw=3))
add(370, g('<path d="M-2,0 L2,0 L2,-56 L-2,-56 Z" fill="#6e4527"/><path d="M2,-54 L26,-48 L2,-38 Z" fill="#7a2bb0"/>', 76, 292, 0.9, lw=2.4))

# towers
add(310, g(archery_range(), 1060, 318, 0.95, lw=3.0))
add(150, g(varangian_hall(), 405, 150, 0.95, lw=3.2))
add(505, g(knights_keep(True), 830, 505, 0.9, lw=3.2))
add(470, g(aztec_temple(), 935, 476, 0.9, lw=3.0))
add(330, g(pirate_cove(True), 1190, 330, 0.9, lw=3.2))
add(395, g(pavilion(), 300, 395, 0.95, lw=3.0))
add(230, g(tipi(), 700, 236, 0.9, lw=3.0))

add(396, g(rally_flag(), 742, 396, 1.0, lw=1.8))
add(326, g(rally_flag(), 418, 330, 1.0, lw=1.8))
add(200, g(rally_flag(), 1165, 186, 1.0, lw=1.8))
add(330, g(rally_flag(), 222, 340, 1.0, lw=1.8))
add(372, g(rally_flag(), 905, 376, 1.0, lw=1.8))
add(318, g(rally_flag(), 585, 316, 1.0, lw=1.8))
add(462, g(rally_flag(), 150, 462, 1.0, lw=1.8))
# ---- extra detail
import math
def cubic(p0,p1,p2,p3,t):
    return tuple((1-t)**3*a+3*(1-t)**2*t*b+3*(1-t)*t*t*c+t**3*d for a,b,c,d in zip(p0,p1,p2,p3))
SEGS=[((1310,160),(1160,140),(1040,130),(990,200)),((990,200),(940,280),(905,352),(780,370)),((780,370),(660,388),(560,362),(470,300)),((470,300),(385,242),(300,232),(240,300)),((240,300),(190,360),(140,425),(-20,432))]
road=[]
for sg in SEGS:
    for i in range(60):
        road.append(cubic(*sg,i/60))
# pebbles on road
for _ in range(160):
    x,y=rnd.choice(road)
    if 600<x<715: continue
    x+=rnd.uniform(-24,24); y+=rnd.uniform(-20,20)
    r=rnd.uniform(1.6,3.4)
    o_peb.append(f'<ellipse cx="{x:.0f}" cy="{y:.0f}" rx="{r:.1f}" ry="{r*0.7:.1f}" fill="{rnd.choice(["#c4a06a","#b48e58","#e8cc98"])}"/>')
# grass tufts hugging the road edge
for _ in range(90):
    x,y=rnd.choice(road)
    ang=rnd.uniform(0,6.28); x+=math.cos(ang)*rnd.uniform(47,56); y+=math.sin(ang)*rnd.uniform(45,54)
    if 590<x<720: continue
    o_peb.append(f'<path d="M{x:.0f},{y:.0f} l-3,-8 M{x:.0f},{y:.0f} l0,-10 M{x:.0f},{y:.0f} l3,-8" stroke="#5f7d30" stroke-width="2" stroke-linecap="round" fill="none"/>')
# bushes
for (x,y) in [(880,420),(1000,330),(360,330),(520,200),(250,180),(140,330),(1060,560),(620,500),(300,560)]:
    add(y, g(f'<path d="M-16,0 Q-22,-12 -10,-16 Q-6,-26 6,-20 Q18,-22 18,-8 Q22,0 14,2 Z" fill="#6f9340"/><path d="M-8,-14 Q0,-20 8,-14" fill="none" stroke="#a3c063" stroke-width="2" />', x, y, 0.9, lw=2.2))
# training dummy + weapon rack by the Persian barracks
add(540, g('<path d="M-1.5,0 L1.5,0 L1.5,-40 L-1.5,-40 Z" fill="#6e4527"/><path d="M-14,-30 L14,-30" stroke-width="4"/><path d="M-14,-30 L14,-30" stroke="#6e4527" stroke-width="2"/><ellipse cx="0" cy="-22" rx="9" ry="12" fill="#d9b86a"/><circle cx="0" cy="-42" r="7" fill="#d9b86a"/><path d="M-6,-24 L6,-20 M-6,-18 L6,-22" stroke-width="1.4" fill="none"/>', 985, 540, 0.9, lw=2.2))
add(525, g('<path d="M-18,0 L-18,-30 M18,0 L18,-30 M-20,-26 L20,-26" fill="none" stroke-width="3"/><path d="M-18,0 L-18,-30 M18,0 L18,-30 M-20,-26 L20,-26" fill="none" stroke="#8b5a2b" stroke-width="1.6"/>' + ''.join(f'<path d="M{x},2 L{x+2},-42" fill="none" stroke-width="1.6"/><path d="M{x+2},-42 l-2,-6 l4,0 z" fill="#dfe5ea" stroke-width="1"/>' for x in (-12,-4,4,12)), 1060, 525, 0.9, lw=2))
# fence along the hall
add(190, g(''.join(f'<path d="M{x},0 L{x},-14" stroke-width="3" fill="none"/><path d="M{x},0 L{x},-14" stroke="#8b5a2b" stroke-width="1.6" fill="none"/>' for x in range(-60,64,15)) + '<path d="M-62,-10 L62,-10" fill="none" stroke-width="3"/><path d="M-62,-10 L62,-10" fill="none" stroke="#8b5a2b" stroke-width="1.6"/>', 405, 190, 0.9, lw=1.6))
# reeds and lily pads in the river
for (x,y) in [(660,120),(612,250),(686,300),(590,520),(628,470)]:
    o_peb.append(f'<ellipse cx="{x}" cy="{y}" rx="6" ry="3.5" fill="#6f9340" stroke="#2b1b14" stroke-width="1.2"/>')
for (x,y) in [(735,90),(572,180),(722,330),(560,560),(668,440)]:
    o_peb.append(f'<path d="M{x},{y} l-3,-14 M{x+3},{y} l1,-16 M{x+6},{y} l4,-12" stroke="#4d6b2a" stroke-width="2" stroke-linecap="round" fill="none"/><ellipse cx="{x+1}" cy="{y-15}" rx="1.6" ry="4" fill="#7a4a2a"/>')
# draw sprites
spr.sort(key=lambda t: t[0])
body = [s for _, s in spr]
o.extend(o_peb)
o.extend(body)
o.extend(o_extra)

o.append(f'<rect width="{W}" height="{H}" fill="url(#vig)"/>')
o.append('</svg>')
open('/home/claude/td/bg.svg', 'w').write('\n'.join(o))
print(len('\n'.join(o)))
