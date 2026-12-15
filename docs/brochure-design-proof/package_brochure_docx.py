"""Build the six-page, text-editable Yes Planner company profile DOCX."""

from pathlib import Path
import os
from zipfile import ZIP_DEFLATED, ZipFile
from xml.sax.saxutils import escape

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
ART = Path(__file__).resolve().parent
DEST = Path(os.environ.get("BROCHURE_OUTPUT", ROOT / "docs" / "Yes Planner Company Profile Brochure.docx"))

EMU = 914400
PAGE_W, PAGE_H = 16838, 11906
MARGIN = 600
CONTENT_W = PAGE_W - MARGIN * 2
HALF_W = CONTENT_W // 2

COLORS = {
    "ink": "30232B",
    "plum": "552B42",
    "rose": "8A4D60",
    "pale": "EFE3DF",
    "dust": "E1C5C4",
    "ivory": "FBF7F2",
    "white": "FFFFFF",
    "line": "D7B9B4",
}


def prepared_jpeg(source: Path, name: str) -> Path:
    target = ART / name
    with Image.open(source) as image:
        image = image.convert("RGB")
        image.thumbnail((1600, 1600))
        image.save(target, "JPEG", quality=86, optimize=True)
    return target


logo = ART / "brand-logo-cropped.png"
photos = {
    "couple": prepared_jpeg(ROOT / "public/assets/home-carrd-1.png", "couple-brochure.jpg"),
    "professional": prepared_jpeg(ART / "photography.png", "professional-brochure.jpg"),
    "venue": prepared_jpeg(ART / "venue.png", "venue-brochure.jpg"),
}


def circular_photo(source: Path, name: str) -> Path:
    target = ART / name
    size, border, inset = 1200, 72, 18
    with Image.open(source) as original:
        original = original.convert("RGB")
        width, height = original.size
        edge = min(width, height)
        left = (width - edge) // 2
        top = max(0, min(height - edge, int((height - edge) * 0.2)))
        photo = original.crop((left, top, left + edge, top + edge)).resize((size - border * 2, size - border * 2), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    draw.ellipse((0, 0, size - 1, size - 1), fill=f"#{COLORS['dust']}")
    inner = size - border * 2
    draw.ellipse((border, border, border + inner - 1, border + inner - 1), fill=f"#{COLORS['white']}")
    mask = Image.new("L", (inner, inner), 0)
    ImageDraw.Draw(mask).ellipse((inset, inset, inner - inset - 1, inner - inset - 1), fill=255)
    canvas.paste(photo, (border, border), mask)
    canvas.save(target, "PNG", optimize=True)
    return target


def wave_banner() -> Path:
    target = ART / "word-wave-banner.png"
    width, height = 1800, 160
    banner = Image.new("RGBA", (width, height), (0, 0, 0, 0))
    points = [(0, 0), (width, 0), (width, 110)]
    points.extend((x, int(110 + 28 * (x / width) + 14 * __import__("math").sin(x / width * __import__("math").pi * 2))) for x in range(width, -1, -12))
    points.append((0, 0))
    ImageDraw.Draw(banner).polygon(points, fill=f"#{COLORS['plum']}")
    with Image.open(logo) as mark:
        mark = mark.convert("RGBA")
        mark.thumbnail((310, 92), Image.Resampling.LANCZOS)
        banner.alpha_composite(mark, (56, 20))
    banner.save(target, "PNG", optimize=True)
    return target


circle_images = {
    "couple_circle": circular_photo(photos["couple"], "couple-circle.png"),
    "professional_circle": circular_photo(photos["professional"], "professional-circle.png"),
    "venue_circle": circular_photo(photos["venue"], "venue-circle.png"),
}
media = {"logo": logo, **photos, **circle_images, "banner": wave_banner()}
rel_ids = {key: f"rId{index + 1}" for index, key in enumerate(media)}
media_names = {key: f"image{index + 1}{path.suffix.lower()}" for index, (key, path) in enumerate(media.items())}


def run(text, *, size=22, color="ink", font="Verdana", bold=False, italic=False):
    flags = ("<w:b/>" if bold else "") + ("<w:i/>" if italic else "")
    chunks = escape(text).split("\n")
    content = "<w:br/>".join(f'<w:t xml:space="preserve">{chunk}</w:t>' for chunk in chunks)
    return (
        "<w:r><w:rPr>"
        f'<w:rFonts w:ascii="{font}" w:hAnsi="{font}"/>{flags}'
        f'<w:color w:val="{COLORS.get(color, color)}"/><w:sz w:val="{size}"/>'
        f"</w:rPr>{content}</w:r>"
    )


def paragraph(*runs, before=0, after=120, align=None, keep=False):
    ppr = "<w:keepNext/>" if keep else ""
    ppr += f'<w:spacing w:before="{before}" w:after="{after}" w:line="270" w:lineRule="auto"/>'
    if align:
        ppr += f'<w:jc w:val="{align}"/>'
    return f"<w:p><w:pPr>{ppr}</w:pPr>{''.join(runs)}</w:p>"


def textp(text, *, size=22, color="ink", font="Verdana", bold=False, italic=False, before=0, after=120, align=None, keep=False):
    return paragraph(run(text, size=size, color=color, font=font, bold=bold, italic=italic), before=before, after=after, align=align, keep=keep)


def label(text, *, color="rose", before=0, after=100):
    return textp(text.upper(), size=18, color=color, bold=True, before=before, after=after, keep=True)


def imagep(key, width_in, *, after=100, align="center"):
    path = media[key]
    # PNG stores dimensions at a fixed header offset, but JPEG does not. Read
    # both formats through Pillow so drawing dimensions stay valid in Word.
    with Image.open(path) as image:
        width_px, height_px = image.size
    cx = int(width_in * EMU)
    cy = int(cx * height_px / width_px)
    rid = rel_ids[key]
    docid = list(media).index(key) + 1
    drawing = f'''<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="{cx}" cy="{cy}"/><wp:docPr id="{docid}" name="{escape(key.title())} image" descr="Yes Planner company profile photograph or logo"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="{docid}" name="{escape(key.title())} image"/><pic:cNvPicPr><a:picLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" r:embed="{rid}"/><a:stretch xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:off x="0" y="0"/><a:ext cx="{cx}" cy="{cy}"/></a:xfrm><a:prstGeom xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>'''
    return paragraph(drawing, after=after, align=align)


def cell(content, width, fill=None, *, valign="top"):
    shade = f'<w:shd w:fill="{COLORS[fill]}" w:val="clear"/>' if fill else ""
    margins = '<w:tcMar><w:top w:w="145" w:type="dxa"/><w:start w:w="190" w:type="dxa"/><w:bottom w:w="145" w:type="dxa"/><w:end w:w="190" w:type="dxa"/></w:tcMar>'
    return f'<w:tc><w:tcPr><w:tcW w:w="{width}" w:type="dxa"/>{shade}{margins}<w:vAlign w:val="{valign}"/></w:tcPr>{content}</w:tc>'


def table(rows, widths, fills=None):
    fills = fills or [[None] * len(widths) for _ in rows]
    grid = "".join(f'<w:gridCol w:w="{width}"/>' for width in widths)
    table_xml = f'<w:tblPr><w:tblW w:w="{sum(widths)}" w:type="dxa"/><w:tblBorders><w:top w:val="nil"/><w:left w:val="nil"/><w:bottom w:val="nil"/><w:right w:val="nil"/><w:insideH w:val="nil"/><w:insideV w:val="nil"/></w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr>'
    table_xml += f"<w:tblGrid>{grid}</w:tblGrid>"
    for row_index, row in enumerate(rows):
        table_xml += "<w:tr><w:trPr><w:cantSplit/></w:trPr>"
        row_fills = fills[row_index] if row_index < len(fills) else [None] * len(widths)
        table_xml += "".join(cell(content, widths[i], row_fills[i]) for i, content in enumerate(row))
        table_xml += "</w:tr>"
    return f"<w:tbl>{table_xml}</w:tbl>"


def page_break():
    return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>'


def card(eyebrow, heading, body, *, dark=False, heading_size=34, body_size=24):
    color = "white" if dark else "ink"
    heading_color = "white" if dark else "plum"
    return label(eyebrow, color="dust" if dark else "rose", after=130) + textp(heading, size=heading_size, color=heading_color, font="Georgia", after=160, keep=True) + textp(body, size=body_size, color=color, after=0)


pages = []

# 1 — Cover: a strong split composition with an editable title and a large image.
cover_left = (
    imagep("logo", 2.15, after=500, align="left")
    + label("A wedding planning platform", color="dust", after=240)
    + textp("Plan your wedding.\nFind your people.", size=64, color="white", font="Georgia", after=300)
    + textp("Your day, thoughtfully organised.", size=26, color="white", after=600)
    + textp("YES-PLANNER.COM", size=20, color="dust", bold=True, after=100)
    + textp("yessplanner@gmail.com", size=20, color="white", after=0)
)
cover_right = (
    imagep("couple_circle", 3.85, after=300)
    + label("Company profile", color="rose", after=100)
    + textp("Planning, people and possibility.", size=34, color="plum", font="Georgia", align="center", after=0)
)
pages.append(table([[cover_left, cover_right]], [7600, CONTENT_W - 7600], [["plum", "ivory"]]))

# Interior pages use the same compact branded wave, roomy two-column grids,
# and editable copy. Images are supporting assets rather than page backgrounds.
def interior_header(section, title, subtitle):
    return (
        imagep("banner", 10.82, after=80)
        + label(section, after=65)
        + textp(title, size=48, color="plum", font="Georgia", after=80, keep=True)
        + textp(subtitle, size=23, color="rose", after=180)
    )

# 2 — About the company
pages.append(
    interior_header("02  /  About Yes Planner", "A thoughtful place for the whole journey.",
                    "Yes Planner brings couples and wedding professionals together in one organised online experience.")
    + table([[ 
        card("Our mission", "Make planning more manageable", "Give couples a clear place for decisions, and help wedding professionals reach people looking for their services.", heading_size=36, body_size=25),
        card("Our vision", "A trusted, accessible experience", "Help couples shape a celebration that reflects them, wherever they are planning.", heading_size=36, body_size=25),
    ]], [HALF_W, CONTENT_W - HALF_W], [["pale", "dust"]])
    + label("What makes us different", before=280, after=125)
    + table([[
        card("One connected workspace", "Plan in one place", "Guests, budgets, tasks, seating, timelines and wedding details stay together.", heading_size=31, body_size=22),
        card("For the whole team", "Couples meet professionals", "Distinct experiences help couples, vendors and venues work toward the same celebration.", heading_size=31, body_size=22),
        card("Made for more people", "English and French", "A bilingual experience helps more couples and professionals feel at home.", heading_size=31, body_size=22),
    ]], [CONTENT_W // 3, CONTENT_W // 3, CONTENT_W - 2 * (CONTENT_W // 3)], [["ivory", "ivory", "ivory"]])
)

# 3 — Products
pages.append(
    interior_header("03  /  Products", "Digital tools for every part of the plan.",
                    "A wedding workspace for couples, and business profiles that help professionals be discovered.")
    + table([[
        card("For couples", "Wedding workspace", "Guests and RSVPs, budgets, tasks, seating, timelines, bookings, documents and a wedding website.", heading_size=36, body_size=24),
        card("For professionals", "Business profiles", "Business details, selected portfolio images, marketplace discovery and couple connection requests.", heading_size=36, body_size=24),
    ]], [HALF_W, CONTENT_W - HALF_W], [["pale", "dust"]])
    + table([[
        imagep("couple_circle", 3.0, after=0),
        label("Sapphire  /  AI planning support", after=110)
        + textp("A helpful planning companion for practical questions and next steps.", size=31, color="plum", font="Georgia", after=150)
        + textp("Optional for Couples; included with paid Vendor and Venue plans.", size=23, after=0),
        label("Monthly plans", color="dust", after=120)
        + textp("Couple AI   $5 / month\nVendor   $15 / month\nVenue   $20 / month", size=26, color="white", after=0),
    ]], [4300, 5600, CONTENT_W - 9900], [["ivory", "ivory", "plum"]])
    + textp("Vendor and Venue plans include a 30-day trial. Prices are displayed in USD; PayFast checkout presents ZAR.", size=19, color="rose", before=120, after=0)
)

# 4 — Services
pages.append(
    interior_header("04  /  Services", "One platform. Three connected experiences.",
                    "Support for the people planning the day and the professionals who help make it happen.")
    + table([[
        card("01  /  Couples", "Plan with confidence", "Organise guests and RSVPs, budgets, tasks, seating, timelines and guest-facing details. Discover businesses and send connection requests from the workspace.", heading_size=39, body_size=26),
        card("02  /  Vendors", "Be discovered", "Present services and selected portfolio images, receive couple requests and continue relevant conversations through in-app messages.", heading_size=39, body_size=26),
        card("03  /  Venues", "Showcase your space", "Present venue details to couples, respond to relevant enquiries and manage business information in one place.", heading_size=39, body_size=26),
    ]], [CONTENT_W // 3, CONTENT_W // 3, CONTENT_W - 2 * (CONTENT_W // 3)], [["pale", "dust", "plum"]])
    + table([[
        label("Who we serve", after=100)
        + textp("Engaged couples and the wedding professionals who help bring their plans to life.", size=27, color="plum", font="Georgia", after=0),
        imagep("venue_circle", 2.45, after=0),
        textp("Photography  ·  Catering  ·  Floristry  ·  Entertainment  ·  Transport  ·  Rentals  ·  Venues", size=24, after=0),
    ]], [4700, 4400, CONTENT_W - 9100], [["ivory", "ivory", "ivory"]])
)

# 5 — Portfolio / platform experience; explicitly avoids invented client work.
pages.append(
    interior_header("05  /  Platform experience", "A clearer way to bring the details together.",
                    "Selected imagery illustrates the Yes Planner platform experience; it is not a client endorsement or project claim.")
    + table([[
        card("01  /  Organise", "Keep the plan in view", "Bring wedding tasks and key information into a shared planning workspace.", heading_size=35, body_size=24),
        card("02  /  Discover", "Find the right people", "Explore marketplace profiles and send connection requests to businesses.", heading_size=35, body_size=24),
    ]], [HALF_W, CONTENT_W - HALF_W], [["pale", "dust"]])
    + table([[
        card("03  /  Share", "Bring guests along", "Create a wedding website to share selected event details and provide a secure RSVP handoff.", heading_size=34, body_size=23),
        imagep("professional_circle", 3.15, after=0),
        textp("Thoughtfully connected tools for the decisions, details and people behind a wedding day.", size=30, color="plum", font="Georgia", after=0),
    ]], [4300, 5000, CONTENT_W - 9300], [["ivory", "ivory", "ivory"]])
)

# 6 — Contact
pages.append(
    interior_header("06  /  Contact", "Plan your wedding. Find your people.",
                    "Explore the platform or contact the Yes Planner team.")
    + table([[
        label("Website") + textp("yes-planner.com", size=38, color="plum", font="Georgia", after=280)
        + label("Email") + textp("yessplanner@gmail.com", size=27, after=280)
        + label("Service") + textp("Online wedding planning and marketplace platform.", size=25, after=0),
        imagep("couple_circle", 3.45, after=0),
    ]], [HALF_W, CONTENT_W - HALF_W], [["pale", "dust"]])
    + table([[
        label("Online service", color="dust", after=100)
        + textp("Yes Planner provides digital wedding planning and marketplace services. No physical products are shipped.", size=25, color="white", after=0)
    ]], [CONTENT_W], [["plum"]])
)

body = page_break().join(pages)
body += '<w:sectPr><w:pgSz w:w="16838" w:h="11906"/><w:pgMar w:top="420" w:right="600" w:bottom="420" w:left="600" w:header="300" w:footer="300" w:gutter="0"/></w:sectPr>'

document = f'''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><w:body>{body}</w:body></w:document>'''

content_types = ['''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="png" ContentType="image/png"/>
<Default Extension="jpg" ContentType="image/jpeg"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>''']

root_rels = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>'''

doc_rels = ['''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">''']
for key, path in media.items():
    doc_rels.append(f'<Relationship Id="{rel_ids[key]}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/{media_names[key]}"/>')
doc_rels.append('</Relationships>')

styles = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Verdana" w:hAnsi="Verdana"/><w:lang w:val="en-US"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="280" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
</w:styles>'''

core = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>Yes Planner Company Profile</dc:title><dc:subject>Company profile brochure</dc:subject><dc:creator>Yes Planner</dc:creator></cp:coreProperties>'''

app = '''<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office Word</Application><Pages>6</Pages><Company>Yes Planner</Company></Properties>'''

with ZipFile(DEST, "w", ZIP_DEFLATED) as package:
    package.writestr("[Content_Types].xml", "".join(content_types))
    package.writestr("_rels/.rels", root_rels)
    package.writestr("word/document.xml", document)
    package.writestr("word/_rels/document.xml.rels", "".join(doc_rels))
    package.writestr("word/styles.xml", styles)
    package.writestr("docProps/core.xml", core)
    package.writestr("docProps/app.xml", app)
    for key, path in media.items():
        package.write(path, f"word/media/{media_names[key]}")

print(DEST)
