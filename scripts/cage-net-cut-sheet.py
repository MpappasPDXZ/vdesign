import os, sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cage_eyebolts import eyebolts, count as eb_count

EB = eyebolts()
EB_N = eb_count(EB)

# Model values (cm), from the saved basement plan
EW_N_Z, EW_S_Z = 40.005, 1224.835
NS1_X, NS2_X = 50.165, 507.565
ANCHOR_Y = 212.09      # N-S eye hook
EW_Y = 218.44          # E-W eye hook (2.5 in higher)
TURF_TOP = -88.4
VINYL_BOT = TURF_TOP - 6 * 2.54  # 6 in below turf (extra pile on floor)
NS_WRAP = 7.62         # 3 in

ENCL_D = EW_S_Z - EW_N_Z          # 1184.83
ENCL_W = NS2_X - NS1_X            # 457.4
NS_W = ENCL_W + NS_WRAP           # 465.02
W_VINYL_H = ANCHOR_Y - VINYL_BOT  # 270.01
NS_VINYL_H = EW_Y - VINYL_BOT     # 276.36
NET_BOT = TURF_TOP - 12 * 2.54        # 12 in below turf
NET_H = ANCHOR_Y - NET_BOT            # 330.97

CM2_PER_FT2 = 929.0304


def ft_in(cm):
    total_in = cm / 2.54
    ft = int(total_in // 12)
    inch = total_in - ft * 12
    return f"{ft}'-{inch:.1f}\""


def area(w, h):
    return w * h / CM2_PER_FT2


pieces = [
    dict(n=1, title="Vinyl mesh: NORTH", company="Practice Sports, NetShield vinyl mesh",
         w=NS_W, h=NS_VINYL_H, top="E-W eye hook"),
    dict(n=2, title="Vinyl mesh: SOUTH", company="Practice Sports, NetShield vinyl mesh",
         w=NS_W, h=NS_VINYL_H, top="E-W eye hook"),
    dict(n=3, title="Vinyl mesh: WEST", company="Practice Sports, NetShield vinyl mesh",
         w=ENCL_D, h=W_VINYL_H, top="N-S eye hook"),
    dict(n=4, title="Batting cage net: EAST", company="Just For Nets, black square cable netting",
         w=ENCL_D, h=NET_H, top="N-S eye hook"),
    dict(n=5, title="Ceiling net: E-W runs between N-S cables", company="Just For Nets, black square cable netting",
         w=ENCL_W, h=ENCL_D, top="cable line, 212 cm"),
]

W, H = 1024, 960
BG = (255, 255, 255)
BLACK = (20, 20, 20)
GREY = (80, 80, 80)
RED = (190, 30, 30)
BLUE = (37, 99, 235)
ORANGE = (194, 90, 20)
GREEN = (22, 140, 60)
PURPLE = (110, 70, 160)

F = "/System/Library/Fonts/Supplemental/Arial"
f_title = ImageFont.truetype(F + " Bold.ttf", 24)
f_sub = ImageFont.truetype(F + ".ttf", 14)
f_head = ImageFont.truetype(F + " Bold.ttf", 18)
f_desc = ImageFont.truetype(F + " Bold.ttf", 15)
f_body = ImageFont.truetype(F + ".ttf", 14)
f_num = ImageFont.truetype(F + " Bold.ttf", 14)
f_foot = ImageFont.truetype(F + ".ttf", 13)

img = Image.new("RGBA", (W, H), BG + (255,))
d = ImageDraw.Draw(img)


def text(xy, s, font, fill=BLACK, anchor="la"):
    d.text(xy, s, font=font, fill=fill, anchor=anchor)


def badge(cx, cy, n):
    r = 12
    d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=RED)
    d.text((cx, cy), str(n), font=f_num, fill=(255, 255, 255), anchor="mm")


# Title
text((30, 20), "2713-S-224th | basement batting cage | net and mesh cut sheet", f_title)
text((30, 50), "One panel per piece at model size. Vinyl hangs to 6 in below turf (pile on floor). East net goes to 12 in below turf.", f_sub, GREY)
text((30, 66), "Net is 14 in black square cable netting. Eye bolts anchor the net bottoms.", f_sub, GREY)

# Plan: E-W 457.4 cm across, N-S 1184.8 cm long
X0, X1 = 180, 352
Y0, Y1 = 140, 585

# ceiling net hatch
ov = Image.new("RGBA", (W, H), (0, 0, 0, 0))
od = ImageDraw.Draw(ov)
od.rectangle((X0, Y0, X1, Y1), fill=(110, 70, 160, 28))
y = Y0 + 10
while y < Y1:
    od.line((X0, y, X1, y), fill=(110, 70, 160, 170), width=1)
    y += 14
img = Image.alpha_composite(img, ov)
d = ImageDraw.Draw(img)

d.line((X0, Y0, X0, Y1), fill=BLUE, width=5)
d.line((X1, Y0, X1, Y1), fill=ORANGE, width=5)
d.line((X0, Y0, X1 + 6, Y0), fill=GREEN, width=5)
d.line((X0, Y1, X1 + 6, Y1), fill=GREEN, width=5)

# eye bolts on the plan
SX = (X1 - X0) / ENCL_W
SY = (Y1 - Y0) / ENCL_D
for side in "NSWE":
    for (ex, ez) in EB[side]:
        px = X0 + (ex - NS1_X) * SX
        py = Y0 + (ez - EW_N_Z) * SY
        d.ellipse((px - 5, py - 5, px + 5, py + 5), fill=(20, 20, 20), outline=(255, 255, 255), width=2)

# leader lines and badges
d.line((X0 + (X1 - X0) / 2, 96, X0 + (X1 - X0) / 2, Y0), fill=BLACK, width=1)
badge(X0 + (X1 - X0) / 2, 96, 1)
d.line((X0 + (X1 - X0) / 2, Y1, X0 + (X1 - X0) / 2, 612), fill=BLACK, width=1)
badge(X0 + (X1 - X0) / 2, 612, 2)
d.line((X0, (Y0 + Y1) / 2, 128, (Y0 + Y1) / 2), fill=BLACK, width=1)
badge(116, (Y0 + Y1) / 2, 3)
d.line((X1, (Y0 + Y1) / 2, 404, (Y0 + Y1) / 2), fill=BLACK, width=1)
badge(416, (Y0 + Y1) / 2, 4)
badge(X0 + (X1 - X0) / 2, 300, 5)

# dimension labels on the plan
text(((X0 + X1) / 2, 652), "Cage plan: " + ft_in(ENCL_W) + " E-W x " + ft_in(ENCL_D) + " N-S", f_body, GREY, "ma")
d.ellipse((X0 - 4, 676, X0 + 6, 686), fill=(20, 20, 20))
text((X0 + 16, 674), f"Eye bolt ({EB_N})", f_body, GREY)

# parts list
LX = 470
text((LX, 92), "Net and mesh: cut list", f_head)
text((LX, 116), "Area = panel width x height (sq ft). Quantity: one panel each.", f_body, GREY)

y = 148
for p in pieces:
    badge(LX + 12, y + 12, p["n"])
    text((LX + 34, y), p["title"], f_desc)
    text((LX + 34, y + 22), "Company: " + p["company"], f_body)
    w_s = ft_in(p["w"])
    h_s = ft_in(p["h"])
    a = area(p["w"], p["h"])
    text((LX + 34, y + 42),
         f"Qty 1 panel  |  {w_s} W x {h_s} H  |  {a:.0f} sq ft  |  top at {p['top']}",
         f_body)
    d.line((LX, y + 74, 1000, y + 74), fill=(200, 200, 200), width=1)
    y += 86

total = sum(area(p["w"], p["h"]) for p in pieces)
text((LX, y + 6), f"Total area, all five panels: {total:,.0f} sq ft", f_head)

# eye bolt schedule
y += 40
badge(LX + 12, y + 12, 6)
text((LX + 34, y), "Eye bolt anchors", f_desc)
text((LX + 34, y + 22), "3/8 in eye bolt, drilled into the slab, through a cut in the turf", f_body)
text((LX + 34, y + 42),
     f"Qty {EB_N}  |  N and S {len(EB['N'])} each at {ft_in(EB['spacing_ns_cm'])}  |  W and E {len(EB['W'])} each at {ft_in(EB['spacing_we_cm'])}",
     f_body)
text((LX + 34, y + 62), "Eye 1 in above turf. A carabiner clips each net bottom to its eye.", f_body)

# footnotes
notes = [
    "Vinyl top at the N-S eye hook (212 cm) on the west, and at the E-W eye hook (218 cm) on the north and south.",
    "Vinyl bottom sits 6 in below turf (-103.6 cm), extra pile on the floor. East net bottom 12 in below turf (-118.9 cm).",
    "North and south vinyl wrap 3 in onto the ends of the east net.",
    "Net: black square cable netting, 14 in openings, 35% opacity in the model.",
    "Eye bolts: 5 ft on centre along the net bottoms, shared at the corners. Net bottoms hang past them, so the carabiner clips the net to the eye.",
    "Ceiling net: E-W runs hung between the N-S cables, spanning the cage between the E-W cables.",
]
ny = 800
for n in notes:
    text((30, ny), n, f_foot, GREY)
    ny += 22

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
img.convert("RGB").save(os.path.join(ROOT, "docs/drawings/cable-net-bom.png"))
print("saved; total sq ft", round(total, 1))
for p in pieces:
    print(p["n"], ft_in(p["w"]), ft_in(p["h"]), round(area(p["w"], p["h"]), 1))
