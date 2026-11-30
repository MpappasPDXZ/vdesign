import os, sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cage_eyebolts import eyebolts, count as eb_count

EB = eyebolts()
EB_N = eb_count(EB)

IN = 2.54
# Batting cage inside netting corners (cm), from the saved plan
X_W, X_E = 50.165, 507.565
Z_N, Z_S = 40.005, 1224.835
CAGE_W = X_E - X_W              # 457.40  (15'-0.1")
CAGE_L = Z_S - Z_N              # 1184.83 (38'-10.5")
TURF_TOP = -88.4
CABLE_Y = 212.09                # N-S cable / ceiling net line
CAGE_H = CABLE_Y - TURF_TOP     # 300.49  (9'-10.3")
EAST_BOT = TURF_TOP - 12 * IN       # east net 12 in below turf
EAST_H = CABLE_Y - EAST_BOT         # 330.97
VINYL_BOT = TURF_TOP - 6 * IN      # 6 in past turf, piles on the floor
EW_Y = 218.44                   # N/S vinyl top at the E-W eye hook

# Panel sizes (what you order)
NS_PANEL_W = CAGE_W + 3 * IN    # 465.02
NS_PANEL_H = EW_Y - VINYL_BOT   # 276.36
W_PANEL_H = CABLE_Y - VINYL_BOT # 270.01
CM2_PER_FT2 = 929.0304

def ft_in(cm):
    total_in = cm / 2.54
    ft = int(total_in // 12)
    inch = total_in - ft * 12
    return f"{ft}'-{inch:.1f}\""

def sqft(w, h):
    return w * h / CM2_PER_FT2

S = 0.5                          # px per cm
W, H = 1100, 1110
BG = (255, 255, 255)
BLACK = (20, 20, 20)
GREY = (80, 80, 80)
RED = (190, 30, 30)
BLUE = (37, 99, 235)
ORANGE = (194, 90, 20)
GREEN = (22, 140, 60)
PURPLE = (110, 70, 160)
VINYL_FILL = (236, 238, 243)
NET_FILL = (243, 239, 252)

F = "/System/Library/Fonts/Supplemental/Arial"
f_title = ImageFont.truetype(F + " Bold.ttf", 22)
f_sub = ImageFont.truetype(F + ".ttf", 14)
f_face_t = ImageFont.truetype(F + " Bold.ttf", 15)
f_body = ImageFont.truetype(F + ".ttf", 13)
f_head = ImageFont.truetype(F + " Bold.ttf", 17)
f_foot = ImageFont.truetype(F + ".ttf", 13)

img = Image.new("RGB", (W, H), BG)
d = ImageDraw.Draw(img)

def text(xy, s, font, fill=BLACK, anchor="la"):
    d.text(xy, s, font=font, fill=fill, anchor=anchor)

# Unfolded layout: ceiling in the middle, walls folded out around it
x0, y0 = 300, 220
w = CAGE_W * S                  # ceiling width (E-W)
h = CAGE_L * S                  # ceiling length (N-S)
hw = CAGE_H * S                 # wall height

faces = {
    "N": (x0, y0 - hw, x0 + w, y0),
    "S": (x0, y0 + h, x0 + w, y0 + h + hw),
    "W": (x0 - hw, y0, x0, y0 + h),
    "E": (x0 + w, y0, x0 + w + EAST_H * S, y0 + h),
    "C": (x0, y0, x0 + w, y0 + h),
}

def grid(box, step=12, col=(190, 170, 215)):
    x1, y1, x2, y2 = box
    x = x1 + step
    while x < x2:
        d.line((x, y1, x, y2), fill=col, width=1)
        x += step
    y = y1 + step
    while y < y2:
        d.line((x1, y, x2, y), fill=col, width=1)
        y += step

def face(key, fill, lines, title, edge, net=False):
    box = faces[key]
    d.rectangle(box, fill=fill)
    if net:
        grid(box)
    d.rectangle(box, outline=GREY, width=1)
    x1, y1, x2, y2 = box
    if key == "N":
        d.line((x1, y2, x2, y2), fill=edge, width=5)
    elif key == "S":
        d.line((x1, y1, x2, y1), fill=edge, width=5)
    elif key == "W":
        d.line((x2, y1, x2, y2), fill=edge, width=5)
    elif key == "E":
        d.line((x1, y1, x1, y2), fill=edge, width=5)
    cx = (x1 + x2) / 2
    allines = [(t, f_face_t) for t in title] + [(t, f_body) for t in lines]
    lh = 19
    total = len(allines) * lh
    cy = (y1 + y2) / 2 - total / 2
    for t, f in allines:
        # white backing so net grid lines do not cut through the text
        tw = d.textlength(t, font=f)
        d.rectangle((cx - tw / 2 - 4, cy - 1, cx + tw / 2 + 4, cy + lh - 3), fill=fill)
        text((cx, cy), t, f, BLACK, "ma")
        cy += lh

# Panels
face("N", VINYL_FILL,
     ["Practice Sports NetShield", f"{ft_in(NS_PANEL_W)} W x {ft_in(NS_PANEL_H)} H",
      f"{sqft(NS_PANEL_W, NS_PANEL_H):.0f} sq ft"],
     ["1  Vinyl mesh: NORTH"], GREEN)
face("S", VINYL_FILL,
     ["Practice Sports NetShield", f"{ft_in(NS_PANEL_W)} W x {ft_in(NS_PANEL_H)} H",
      f"{sqft(NS_PANEL_W, NS_PANEL_H):.0f} sq ft"],
     ["2  Vinyl mesh: SOUTH"], GREEN)
face("W", VINYL_FILL,
     ["Practice Sports", "NetShield", f"{ft_in(CAGE_L)} W", f"{ft_in(W_PANEL_H)} H",
      f"{sqft(CAGE_L, W_PANEL_H):.0f} sq ft"],
     ["3  Vinyl mesh:", "WEST"], BLUE)
face("E", NET_FILL,
     ["Just For Nets", "black square netting", f"{ft_in(CAGE_L)} W", f"{ft_in(EAST_H)} H",
      f"{sqft(CAGE_L, EAST_H):.0f} sq ft"],
     ["4  Batting cage net:", "EAST"], ORANGE, net=True)
face("C", NET_FILL,
     ["Just For Nets", "black square netting", f"{ft_in(CAGE_W)} W x {ft_in(CAGE_L)} L",
      f"{sqft(CAGE_W, CAGE_L):.0f} sq ft"],
     ["5  Ceiling net: E-W runs", "between N-S cables"], PURPLE, net=True)

# Eye bolts on the floor edge of each face
for side, pts in (("N", EB["N"]), ("S", EB["S"]), ("W", EB["W"]), ("E", EB["E"])):
    x1, y1, x2, y2 = faces[side]
    for (ex, ez) in pts:
        px = x0 + (ex - X_W) * S
        pz = y0 + (ez - Z_N) * S
        if side == "N": cx_, cy_ = px, y1
        elif side == "S": cx_, cy_ = px, y2
        elif side == "W": cx_, cy_ = x1, pz
        else: cx_, cy_ = x2, pz
        d.ellipse((cx_ - 5, cy_ - 5, cx_ + 5, cy_ + 5), fill=BLACK, outline=(255, 255, 255), width=2)

# Title
text((30, 18), "2713-S-224th | basement batting cage | five-sided box", f_title)
text((30, 48), "Box = inside netting corners. Each face labeled with its panel: description, company, W x H, sq ft.", f_sub, GREY)

# Right-hand summary
RX = 760
text((RX, 90), "Box = batting cage inside netting", f_head)
rows = [
    f"E-W  {ft_in(CAGE_W)}   ({CAGE_W:.1f} cm)",
    f"N-S  {ft_in(CAGE_L)}   ({CAGE_L:.1f} cm)",
    f"Height to cable line  {ft_in(CAGE_H)}   ({CAGE_H:.1f} cm above turf)",
]
ry = 118
for r in rows:
    text((RX, ry), r, f_body)
    ry += 20
ry += 10
text((RX, ry), "Inside corners (plan, cm)", f_head)
ry += 28
for r in [
    f"NW  x {X_W:.1f}, z {Z_N:.1f}",
    f"NE  x {X_E:.1f}, z {Z_N:.1f}",
    f"SE  x {X_E:.1f}, z {Z_S:.1f}",
    f"SW  x {X_W:.1f}, z {Z_S:.1f}",
]:
    text((RX, ry), r, f_body)
    ry += 20
ry += 14
text((RX, ry), "Face colours", f_head)
ry += 28
for col, lab in [(GREEN, "North / South: vinyl mesh"), (BLUE, "West: vinyl mesh"),
                 (ORANGE, "East: batting cage net"), (PURPLE, "Ceiling: batting cage net")]:
    d.rectangle((RX, ry + 3, RX + 18, ry + 15), fill=col)
    text((RX + 28, ry), lab, f_body)
    ry += 22
d.ellipse((RX + 2, ry + 3, RX + 16, ry + 17), fill=BLACK)
text((RX + 28, ry), f"Eye bolts, {EB_N} (floor edge of each face)", f_body)
ry += 22
ry += 14
total = sqft(NS_PANEL_W, NS_PANEL_H) * 2 + sqft(CAGE_L, W_PANEL_H) + sqft(CAGE_L, EAST_H) + sqft(CAGE_W, CAGE_L)
text((RX, ry), f"Total, five panels: {total:,.0f} sq ft", f_head)

# Footnotes
notes = [
    "North and south vinyl wrap 3 in past the east net, so each is 3 in wider than the cage face (15'-3.1\" vs 15'-0.1\").",
    "North and south vinyl tops sit at the E-W eye hook (2.5 in above the N-S cable line). West vinyl tops sit at the N-S cable line.",
    "Vinyl bottoms sit 6 in below the turf surface (extra pile on the floor). East net bottom 12 in below turf. Ceiling net runs between the N-S cables.",
    f"Eye bolts: {EB_N} total, 5 ft on centre along the net bottoms (N and S {len(EB['N'])} each, W and E {len(EB['W'])} each, corners shared).",
]
ny = 1000
for n in notes:
    text((30, ny), n, f_foot, GREY)
    ny += 22

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
img.save(os.path.join(ROOT, "docs/drawings/cage-box-five-sides.png"))
print("saved; total sq ft", round(total, 1))
