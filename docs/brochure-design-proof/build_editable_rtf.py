from pathlib import Path
import struct
from PIL import Image

root = Path(__file__).resolve().parents[2]
art = Path(__file__).resolve().parent
destination = art / "editable-company-profile.rtf"

COLORS = "{\\colortbl;\\red48\\green35\\blue43;\\red85\\green43\\blue66;\\red138\\green77\\blue96;\\red239\\green227\\blue223;\\red225\\green197\\blue196;\\red251\\green247\\blue242;\\red255\\green255\\blue255;\\red215\\green185\\blue180;}"
FONT_TABLE = "{\\fonttbl{\\f0 Georgia;}{\\f1 Verdana;}}"
HEADER = "{\\rtf1\\ansi\\deff0\\uc1" + FONT_TABLE + COLORS + "\\paperw11906\\paperh16838\\margl720\\margr720\\margt620\\margb620\\viewkind4\\widowctrl\\lang1033\n"


def esc(value):
    out = []
    for char in value:
        if char in "\\{}":
            out.append("\\" + char)
        elif char == "\n":
            out.append("\\line ")
        elif ord(char) > 127:
            signed = ord(char) if ord(char) < 32768 else ord(char) - 65536
            out.append(f"\\u{signed}?")
        else:
            out.append(char)
    return "".join(out)


def para(text="", size=20, font=1, color=1, bold=False, italic=False, before=0, after=100, align="left", shade=None):
    flags = "\\b" if bold else ""
    ital = "\\i" if italic else ""
    shading = f"\\cbpat{shade}" if shade else ""
    alignment = {"left": "\\ql", "center": "\\qc", "right": "\\qr"}[align]
    return f"\\pard{alignment}\\sb{before}\\sa{after}\\f{font}\\fs{size}\\cf{color}{flags}{ital}{shading} {esc(text)}\\par\n"


def image(path, width_twips, after=140):
    data = path.read_bytes()
    w, h = struct.unpack(">II", data[16:24])
    height_twips = int(width_twips * h / w)
    hexdata = data.hex()
    kind = "\\jpegblip" if path.suffix.lower() in (".jpg", ".jpeg") else "\\pngblip"
    return (f"\\pard\\qc\\sa{after} {{\\pict{kind}\\picw{w}\\pich{h}"
            f"\\picwgoal{width_twips}\\pichgoal{height_twips}\n{hexdata}}}\\par\n")


def table(cells, widths, fills=None):
    fills = fills or [None] * len(cells)
    row = "\\trowd\\trgaph180\\trleft0\\trkeep\n"
    cursor = 0
    for width, fill in zip(widths, fills):
        if fill:
            row += f"\\clcbpat{fill}\\clpadl180\\clpadr180\\clpadt160\\clpadb160 "
        else:
            row += "\\clpadl140\\clpadr140\\clpadt120\\clpadb120 "
        cursor += width
        row += f"\\cellx{cursor}\n"
    for cell in cells:
        cell = cell.replace("\\pard", "\\pard\\intbl")
        row += "\\pard\\intbl\\f1\\fs18\\cf1 " + cell + "\\cell\n"
    row += "\\row\n"
    return row


logo = art / "brand-logo-cropped.png"

def prepare_photo(source, name):
    target = art / name
    with Image.open(source) as im:
        im = im.convert("RGB")
        im.thumbnail((1800, 1800))
        im.save(target, "JPEG", quality=86, optimize=True)
    return target

couple = prepare_photo(root / "public/assets/home-carrd-1.png", "couple-brochure.jpg")
professional = prepare_photo(art / "photography.png", "professional-brochure.jpg")
venue = prepare_photo(art / "venue.png", "venue-brochure.jpg")

pages = []

# 1 — Cover
pages.append(
    para("YES PLANNER  |  COMPANY PROFILE", 16, 1, 3, True, before=220, after=180)
    + image(couple, 3500, 140)
    + para("Plan your wedding. Find your people.", 60, 0, 2, True, after=130)
    + para("A thoughtful online home for wedding planning and discovery.", 22, 1, 1, after=300)
    + para("YES-PLANNER.COM   ·   yessplanner@gmail.com", 15, 1, 3, True, after=80)
)

# 2 — About
pages.append(
    image(logo, 2600, 140)
    + para("02  /  ABOUT YES PLANNER", 15, 1, 3, True, after=180)
    + para("A thoughtful place for the whole journey.", 34, 0, 2, after=200)
    + para("Yes Planner brings couples and wedding professionals together in one organised online experience. Couples can coordinate the details of their celebration while vendors and venues present their services and connect with people planning weddings.", 20, 1, 1, after=220)
    + table([
        para("OUR MISSION", 14, 1, 3, True, after=100) + para("Make planning more manageable", 24, 0, 2, after=100) + para("Give couples a clear place for decisions, and help wedding professionals reach people looking for their services.", 17, 1, 1, after=30),
        para("OUR VISION", 14, 1, 3, True, after=100) + para("A trusted, accessible experience", 24, 0, 2, after=100) + para("Help every couple shape a celebration that reflects them, wherever they are planning.", 17, 1, 1, after=30),
    ], [5200, 5200], [4, 5])
    + para("WHAT MAKES US DIFFERENT", 14, 1, 3, True, before=250, after=120)
    + para("One connected workspace  ·  Distinct experiences for Couples, Vendors and Venues  ·  English and French experiences", 18, 1, 1, after=100)
)

# 3 — Products
pages.append(
    image(logo, 2600, 120)
    + para("03  /  PRODUCTS", 15, 1, 3, True, after=150)
    + para("Tools for every part of the plan.", 34, 0, 2, after=120)
    + para("Digital products that help couples plan and professionals present their businesses.", 19, 1, 1, after=210)
    + table([
        para("FOR COUPLES", 13, 1, 3, True, after=90) + para("Wedding workspace", 23, 0, 2, after=100) + para("Guests and RSVPs, budgets, tasks, seating, timelines, bookings, documents and a wedding website.", 17, 1, 1, after=20),
        para("FOR PROFESSIONALS", 13, 1, 3, True, after=90) + para("Business profiles", 23, 0, 2, after=100) + para("Business details, selected portfolio, marketplace discovery and couple connection requests.", 17, 1, 1, after=20),
    ], [5200, 5200], [4, 5])
    + para("SAPPHIRE  /  AI PLANNING SUPPORT", 13, 1, 3, True, before=240, after=100)
    + para("Wedding-planning help and practical next steps. Optional for Couples and included with paid Vendor and Venue plans.", 18, 1, 1, after=190)
    + table([
        para("MONTHLY PLANS", 13, 1, 7, True, after=90) + para("Couple AI   $5 / month\nVendor   $15 / month\nVenue   $20 / month", 19, 1, 7, after=90),
        para("PLAN DETAILS", 13, 1, 3, True, after=90) + para("Vendor and Venue plans include a 30-day trial. Prices are displayed in USD; PayFast checkout presents ZAR.", 16, 1, 1, after=20),
    ], [5200, 5200], [2, 4])
)

# 4 — Services
pages.append(
    image(logo, 2600, 120)
    + para("04  /  SERVICES", 15, 1, 3, True, after=150)
    + para("One platform. Three connected experiences.", 32, 0, 2, after=130)
    + para("Support for the people planning the day and the professionals who help make it happen.", 18, 1, 1, after=170)
    + image(couple, 3200, 80)
    + table([
        para("01  ·  COUPLES", 13, 1, 3, True, after=90) + para("Plan with confidence", 21, 0, 2, after=80) + para("Organise guests and RSVPs, budgets, tasks, seating, timelines and guest-facing details. Discover businesses and send connection requests from the workspace.", 15, 1, 1, after=10),
        para("02  ·  VENDORS", 13, 1, 7, True, after=90) + para("Be discovered", 21, 0, 7, after=80) + para("Present services and selected portfolio images, receive couple requests and continue relevant conversations through in-app messages.", 15, 1, 7, after=10),
    ], [5200, 5200], [4, 2])
    + para("VENUES", 13, 1, 3, True, before=190, after=80)
    + para("Present venue details to couples, respond to relevant enquiries and manage business information in one place.", 17, 1, 1, after=140)
    + para("CUSTOMERS  /  Engaged couples, planners, photographers, caterers, florists, entertainers, transport, rentals and venues.", 14, 1, 3, True, after=50)
)

# 5 — Portfolio / platform experience
pages.append(
    image(logo, 2600, 120)
    + para("05  /  PLATFORM EXPERIENCE", 15, 1, 3, True, after=150)
    + para("A clearer way to bring the details together.", 32, 0, 2, after=100)
    + para("Selected imagery illustrating product context. These are platform capabilities, not client endorsements.", 16, 1, 1, after=180)
    + image(professional, 3600, 80)
    + table([
        para("01  ·  ORGANISE", 12, 1, 3, True, after=70) + para("Keep guests, budgets and plans in view.", 18, 0, 2, after=40) + para("Bring wedding tasks and key information into a shared planning workspace.", 14, 1, 1, after=10),
        para("02  ·  DISCOVER", 12, 1, 3, True, after=70) + para("Explore services and connect in-app.", 18, 0, 2, after=40) + para("Review marketplace profiles and send connection requests to businesses.", 14, 1, 1, after=10),
    ], [5200, 5200], [4, 5])
    + para("03  ·  SHARE", 12, 1, 3, True, before=170, after=70)
    + para("Create a wedding website to share selected event details and provide a secure RSVP handoff.", 16, 1, 1, after=50)
)

# 6 — Contact
pages.append(
    image(logo, 2600, 140)
    + para("06  /  CONTACT", 15, 1, 3, True, after=180)
    + para("Plan your wedding. Find your people.", 36, 0, 2, after=140)
    + para("Explore the platform or contact the Yes Planner team.", 19, 1, 1, after=240)
    + table([
        para("WEBSITE", 13, 1, 3, True, after=80) + para("yes-planner.com", 24, 0, 2, after=180) + para("EMAIL", 13, 1, 3, True, after=80) + para("yessplanner@gmail.com", 18, 1, 1, after=160) + para("SERVICE", 13, 1, 3, True, after=80) + para("Online wedding planning and marketplace platform.", 16, 1, 1, after=20),
        image(couple, 3200, 10),
    ], [5200, 5200], [4, 5])
    + para("ONLINE SERVICE", 13, 1, 7, True, before=250, after=80, shade=2)
    + para("Yes Planner provides digital wedding planning and marketplace services. No physical products are shipped.", 17, 1, 7, after=100, shade=2)
    + para("YES-PLANNER.COM   ·   yessplanner@gmail.com", 14, 1, 3, True, before=220, after=50)
)

destination.write_text(HEADER + "\\page\n".join(pages) + "}", encoding="ascii")
print(destination)
