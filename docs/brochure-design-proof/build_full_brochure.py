from pathlib import Path
import base64

ROOT = Path(__file__).resolve().parents[2]
OUT = Path(__file__).resolve().parent

def uri(rel):
    p = ROOT / rel
    ext = p.suffix.lower()
    mime = ".png" if ext == ".png" else ".jpeg" if ext in (".jpg", ".jpeg") else ".webp"
    return f"data:image/{mime.lstrip('.')};base64,{base64.b64encode(p.read_bytes()).decode('ascii')}"

assets = {
    "logo": uri("docs/brochure-design-proof/brand-logo-cropped.png"),
    "couple": uri("public/assets/home-carrd-1.png"),
    "detail": uri("public/assets/home-card-2.jpg"),
    "photo": uri("docs/brochure-design-proof/photography.png"),
    "venue": uri("docs/brochure-design-proof/venue.png"),
    "flower": uri("public/images/vendor-covers/florist.webp"),
}

defs = '''<defs>
<filter id="shadow" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="12" stdDeviation="18" flood-color="#321e2a" flood-opacity=".13"/></filter>
<clipPath id="heroCircle"><circle cx="1190" cy="496" r="282"/></clipPath>
<clipPath id="circleB"><circle cx="1370" cy="692" r="126"/></clipPath>
<clipPath id="circleC"><circle cx="1340" cy="435" r="120"/></clipPath>
<clipPath id="circleD"><circle cx="1340" cy="690" r="120"/></clipPath>
<clipPath id="platformPhoto"><rect x="918" y="214" width="554" height="550" rx="277"/></clipPath>
</defs>'''

def page(body):
    return f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="1600" height="900" viewBox="0 0 1600 900">{defs}{body}</svg>'

cover = (OUT / "cover-editable.svg").read_text(encoding="utf-8")
cover = cover.replace("COMPANY PROFILE · DESIGN PROOF", "COMPANY PROFILE")
cover = cover.replace('</svg>', f'<text x="92" y="858" fill="#7b5966" font-family="Arial,sans-serif" font-size="13" letter-spacing="1.4">yessplanner@gmail.com</text></svg>')
pages = [cover]

pages.append(page(f'''
<rect width="1600" height="900" fill="#FBF7F2"/><rect x="0" y="0" width="1600" height="195" fill="#552B42"/>
<path d="M0 193C300 260 571 240 800 187C1111 114 1360 128 1600 196V250H0Z" fill="#754356" opacity=".75"/>
<image x="72" y="40" width="250" height="68" preserveAspectRatio="xMidYMid meet" xlink:href="{assets['logo']}"/>
<text x="80" y="310" fill="#8A4D60" font-family="Arial,sans-serif" font-size="15" font-weight="700" letter-spacing="3.1">ABOUT YES PLANNER</text>
<text x="76" y="386" fill="#552B42" font-family="Georgia,serif" font-size="57">A thoughtful place</text>
<text x="76" y="450" fill="#552B42" font-family="Georgia,serif" font-size="57">for the whole journey.</text>
<text x="80" y="515" fill="#62555A" font-family="Arial,sans-serif" font-size="20">Yes Planner brings couples and wedding professionals</text>
<text x="80" y="546" fill="#62555A" font-family="Arial,sans-serif" font-size="20">together in one organised online experience.</text>
<text x="80" y="602" fill="#62555A" font-family="Arial,sans-serif" font-size="18">Couples coordinate the details of their celebration while</text>
<text x="80" y="630" fill="#62555A" font-family="Arial,sans-serif" font-size="18">vendors and venues present their services and connect with</text>
<text x="80" y="658" fill="#62555A" font-family="Arial,sans-serif" font-size="18">people planning weddings.</text>
<text x="80" y="686" fill="#62555A" font-family="Arial,sans-serif" font-size="18">English and French support across desktop, tablet and mobile.</text>
<rect x="850" y="286" width="650" height="492" rx="34" fill="#EFE3DF"/>
<text x="895" y="349" fill="#8A4D60" font-family="Arial,sans-serif" font-size="13" font-weight="700" letter-spacing="2.5">OUR MISSION</text>
<text x="895" y="398" fill="#552B42" font-family="Georgia,serif" font-size="30">Make planning more manageable</text>
<text x="895" y="434" fill="#62555A" font-family="Arial,sans-serif" font-size="16">with a clear place for decisions, and help</text>
<text x="895" y="460" fill="#62555A" font-family="Arial,sans-serif" font-size="16">wedding professionals reach couples.</text>
<path d="M895 494H1450" stroke="#D7B9B4" stroke-width="2"/>
<text x="895" y="544" fill="#8A4D60" font-family="Arial,sans-serif" font-size="13" font-weight="700" letter-spacing="2.5">OUR VISION</text>
<text x="895" y="592" fill="#552B42" font-family="Georgia,serif" font-size="30">A trusted, accessible experience</text>
<text x="895" y="629" fill="#62555A" font-family="Arial,sans-serif" font-size="16">that helps every couple shape a celebration</text>
<text x="895" y="655" fill="#62555A" font-family="Arial,sans-serif" font-size="16">that reflects them, wherever they are planning.</text>
<circle cx="1427" cy="718" r="42" fill="#552B42"/><text x="1412" y="735" fill="#FFF" font-family="Georgia,serif" font-size="43">Y</text>
<text x="80" y="753" fill="#8A4D60" font-family="Arial,sans-serif" font-size="13" font-weight="700" letter-spacing="2.3">WHAT MAKES US DIFFERENT</text>
<text x="80" y="791" fill="#552B42" font-family="Georgia,serif" font-size="23">One connected workspace</text>
<text x="80" y="819" fill="#62555A" font-family="Arial,sans-serif" font-size="14">Planning tools and professionals together.</text>
<text x="380" y="791" fill="#552B42" font-family="Georgia,serif" font-size="23">Built for three audiences</text>
<text x="380" y="819" fill="#62555A" font-family="Arial,sans-serif" font-size="14">Distinct experiences for couples, vendors and venues.</text>
<text x="80" y="874" fill="#806A70" font-family="Arial,sans-serif" font-size="11" letter-spacing="2">02 · ABOUT YES PLANNER</text>
'''))

pages.append(page(f'''
<rect width="1600" height="900" fill="#FBF7F2"/><rect x="0" y="0" width="1600" height="182" fill="#EFE3DF"/>
<image x="72" y="38" width="250" height="68" preserveAspectRatio="xMidYMid meet" xlink:href="{assets['logo']}"/>
<text x="78" y="242" fill="#8A4D60" font-family="Arial,sans-serif" font-size="15" font-weight="700" letter-spacing="3">THE PLATFORM</text>
<text x="74" y="316" fill="#552B42" font-family="Georgia,serif" font-size="59">Products for every</text><text x="74" y="382" fill="#552B42" font-family="Georgia,serif" font-size="59">part of the plan.</text>
<text x="78" y="426" fill="#62555A" font-family="Arial,sans-serif" font-size="18">Digital tools for the stages of planning and delivering a wedding.</text>
<rect x="74" y="475" width="690" height="106" rx="24" fill="#552B42"/><text x="110" y="516" fill="#E7C4B5" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2.2">FOR COUPLES</text><text x="110" y="552" fill="#FFF" font-family="Georgia,serif" font-size="28">Couple planning workspace</text><text x="465" y="522" fill="#FFF" font-family="Arial,sans-serif" font-size="14">Guests, budgets, tasks, seating, timelines,</text><text x="465" y="546" fill="#FFF" font-family="Arial,sans-serif" font-size="14">bookings, documents and wedding website.</text>
<rect x="74" y="600" width="690" height="82" rx="22" fill="#F0E5E1"/><text x="110" y="633" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2.2">FOR PROFESSIONALS</text><text x="110" y="661" fill="#552B42" font-family="Georgia,serif" font-size="23">Vendor and Venue profiles</text><text x="425" y="646" fill="#62555A" font-family="Arial,sans-serif" font-size="14">Business details, selected portfolio, discovery</text><text x="425" y="667" fill="#62555A" font-family="Arial,sans-serif" font-size="14">and couple connection requests.</text>
<rect x="74" y="701" width="690" height="82" rx="22" fill="#E8D6D7"/><text x="110" y="734" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2.2">AI PLANNING SUPPORT</text><text x="110" y="762" fill="#552B42" font-family="Georgia,serif" font-size="23">Sapphire</text><text x="260" y="747" fill="#62555A" font-family="Arial,sans-serif" font-size="14">Wedding-planning help and practical next steps.</text><text x="260" y="768" fill="#62555A" font-family="Arial,sans-serif" font-size="14">Optional for Couples; included with Vendor/Venue plans.</text>
<circle cx="1190" cy="496" r="300" fill="#D7B1B7"/><circle cx="1190" cy="496" r="284" fill="#FBF7F2"/><image x="908" y="214" width="564" height="564" preserveAspectRatio="xMidYMid slice" xlink:href="{assets['couple']}" clip-path="url(#heroCircle)"/>
<text x="78" y="833" fill="#552B42" font-family="Arial,sans-serif" font-size="16" font-weight="700">Monthly plans</text><text x="255" y="833" fill="#62555A" font-family="Arial,sans-serif" font-size="15">Couple tools free</text><text x="420" y="833" fill="#62555A" font-family="Arial,sans-serif" font-size="15">Couple AI $5</text><text x="545" y="833" fill="#62555A" font-family="Arial,sans-serif" font-size="15">Vendor $15</text><text x="655" y="833" fill="#62555A" font-family="Arial,sans-serif" font-size="15">Venue $20</text>
<text x="78" y="861" fill="#806A70" font-family="Arial,sans-serif" font-size="12">Vendor and Venue plans include a 30-day trial. Monthly prices are shown in USD; PayFast checkout presents ZAR.</text>
<text x="78" y="888" fill="#806A70" font-family="Arial,sans-serif" font-size="11" letter-spacing="2">03 · PRODUCTS</text>
'''))

pages.append(page(f'''
<rect width="1600" height="900" fill="#FBF7F2"/><path d="M0 0H1600V215C1320 140 1050 147 800 209C500 286 220 283 0 218Z" fill="#552B42"/>
<image x="72" y="42" width="250" height="68" preserveAspectRatio="xMidYMid meet" xlink:href="{assets['logo']}"/>
<text x="78" y="303" fill="#8A4D60" font-family="Arial,sans-serif" font-size="15" font-weight="700" letter-spacing="3">SERVICES</text>
<text x="74" y="372" fill="#552B42" font-family="Georgia,serif" font-size="58">One platform. Three</text><text x="74" y="438" fill="#552B42" font-family="Georgia,serif" font-size="58">connected experiences.</text>
<text x="78" y="482" fill="#62555A" font-family="Arial,sans-serif" font-size="18">Support for the people planning the day and the professionals who make it happen.</text>
<rect x="74" y="535" width="456" height="250" rx="28" fill="#F0E5E1"/><circle cx="128" cy="592" r="30" fill="#D7B1B7"/><text x="119" y="603" fill="#552B42" font-family="Georgia,serif" font-size="28">1</text><text x="180" y="600" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2">COUPLES</text><text x="110" y="655" fill="#552B42" font-family="Georgia,serif" font-size="29">Plan with confidence</text><text x="110" y="693" fill="#62555A" font-family="Arial,sans-serif" font-size="16">Organise guests and RSVPs, budgets, tasks, seating,</text><text x="110" y="720" fill="#62555A" font-family="Arial,sans-serif" font-size="16">timelines and details for guests. Discover businesses</text><text x="110" y="747" fill="#62555A" font-family="Arial,sans-serif" font-size="16">and send connection requests from the workspace.</text>
<rect x="572" y="535" width="456" height="250" rx="28" fill="#552B42"/><circle cx="626" cy="592" r="30" fill="#8B5265"/><text x="617" y="603" fill="#FFF" font-family="Georgia,serif" font-size="28">2</text><text x="678" y="600" fill="#E8C3B2" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2">VENDORS</text><text x="608" y="655" fill="#FFF" font-family="Georgia,serif" font-size="29">Be discovered</text><text x="608" y="693" fill="#F7EDEF" font-family="Arial,sans-serif" font-size="16">Present services and selected portfolio images,</text><text x="608" y="720" fill="#F7EDEF" font-family="Arial,sans-serif" font-size="16">receive couple requests, and continue relevant</text><text x="608" y="747" fill="#F7EDEF" font-family="Arial,sans-serif" font-size="16">conversations through in-app messages.</text>
<rect x="1070" y="535" width="456" height="250" rx="28" fill="#E1C5C4"/><circle cx="1124" cy="592" r="30" fill="#C6989F"/><text x="1115" y="603" fill="#552B42" font-family="Georgia,serif" font-size="28">3</text><text x="1176" y="600" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2">VENUES</text><text x="1106" y="655" fill="#432A35" font-family="Georgia,serif" font-size="29">Show your setting</text><text x="1106" y="693" fill="#5B4B50" font-family="Arial,sans-serif" font-size="16">Present venue details to couples, respond to</text><text x="1106" y="720" fill="#5B4B50" font-family="Arial,sans-serif" font-size="16">relevant enquiries and manage your business</text><text x="1106" y="747" fill="#5B4B50" font-family="Arial,sans-serif" font-size="16">information in one place.</text>
<text x="78" y="833" fill="#552B42" font-family="Georgia,serif" font-size="22">Customers and industries</text><text x="350" y="833" fill="#62555A" font-family="Arial,sans-serif" font-size="15">Engaged couples, planners, photographers, caterers, florists, entertainers, transport, rentals and venues.</text>
<text x="78" y="883" fill="#806A70" font-family="Arial,sans-serif" font-size="11" letter-spacing="2">04 · SERVICES</text>
'''))

pages.append(page(f'''
<rect width="1600" height="900" fill="#F7F0E9"/><rect x="0" y="0" width="1600" height="900" fill="#FBF7F2"/>
<image x="72" y="36" width="250" height="68" preserveAspectRatio="xMidYMid meet" xlink:href="{assets['logo']}"/>
<text x="78" y="204" fill="#8A4D60" font-family="Arial,sans-serif" font-size="15" font-weight="700" letter-spacing="3">INSIDE THE PLATFORM</text><text x="74" y="278" fill="#552B42" font-family="Georgia,serif" font-size="58">A clearer way to bring</text><text x="74" y="344" fill="#552B42" font-family="Georgia,serif" font-size="58">the details together.</text>
<text x="78" y="392" fill="#62555A" font-family="Arial,sans-serif" font-size="18">Product capabilities, shown through real Yes Planner project imagery.</text>
<rect x="74" y="452" width="680" height="120" rx="24" fill="#F0E5E1"/><text x="112" y="494" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2">01 · ORGANISE THE CELEBRATION</text><text x="112" y="535" fill="#552B42" font-family="Georgia,serif" font-size="25">Keep guests, budgets and plans in view.</text>
<rect x="74" y="591" width="680" height="120" rx="24" fill="#552B42"/><text x="112" y="633" fill="#E8C3B2" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2">02 · DISCOVER PROFESSIONALS</text><text x="112" y="674" fill="#FFF" font-family="Georgia,serif" font-size="25">Explore services and connect in-app.</text>
<rect x="74" y="730" width="680" height="96" rx="24" fill="#E1C5C4"/><text x="112" y="770" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2">03 · SHARE GUEST INFORMATION</text><text x="112" y="805" fill="#432A35" font-family="Georgia,serif" font-size="23">Create a wedding website with RSVP handoff.</text>
<rect x="900" y="196" width="590" height="586" rx="295" fill="#D7B1B7"/><rect x="918" y="214" width="554" height="550" rx="277" fill="#FBF7F2"/><image x="918" y="214" width="554" height="550" preserveAspectRatio="xMidYMid slice" xlink:href="{assets['photo']}" clip-path="url(#platformPhoto)"/>
<circle cx="1370" cy="692" r="143" fill="#FBF7F2" filter="url(#shadow)"/><image x="1244" y="566" width="252" height="252" preserveAspectRatio="xMidYMid slice" xlink:href="{assets['venue']}" clip-path="url(#circleB)"/>
<text x="78" y="875" fill="#806A70" font-family="Arial,sans-serif" font-size="11" letter-spacing="2">05 · PLATFORM EXPERIENCE · CAPABILITIES, NOT CLIENT ENDORSEMENTS</text>
'''))

pages.append(page(f'''
<rect width="1600" height="900" fill="#FBF7F2"/><path d="M0 0H1600V230C1260 160 1040 157 790 219C492 292 230 282 0 228Z" fill="#552B42"/>
<image x="72" y="42" width="250" height="68" preserveAspectRatio="xMidYMid meet" xlink:href="{assets['logo']}"/>
<text x="78" y="310" fill="#8A4D60" font-family="Arial,sans-serif" font-size="15" font-weight="700" letter-spacing="3">LET’S CONNECT</text><text x="74" y="382" fill="#552B42" font-family="Georgia,serif" font-size="61">Plan your wedding.</text><text x="74" y="450" fill="#552B42" font-family="Georgia,serif" font-size="61">Find your people.</text>
<text x="78" y="501" fill="#62555A" font-family="Arial,sans-serif" font-size="19">Explore the platform or contact the Yes Planner team.</text>
<rect x="74" y="559" width="692" height="216" rx="28" fill="#EFE3DF"/>
<text x="112" y="610" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2.2">WEBSITE</text><text x="112" y="650" fill="#552B42" font-family="Georgia,serif" font-size="30">yes-planner.com</text>
<path d="M112 676H720" stroke="#D4B8B2" stroke-width="2"/><text x="112" y="718" fill="#8A4D60" font-family="Arial,sans-serif" font-size="12" font-weight="700" letter-spacing="2.2">EMAIL</text><text x="112" y="753" fill="#552B42" font-family="Georgia,serif" font-size="24">yessplanner@gmail.com</text>
<circle cx="1184" cy="506" r="293" fill="#D7B1B7"/><circle cx="1184" cy="506" r="276" fill="#FBF7F2"/><image x="908" y="230" width="552" height="552" preserveAspectRatio="xMidYMid slice" xlink:href="{assets['couple']}" clip-path="url(#heroCircle)"/>
<rect x="74" y="800" width="1452" height="62" rx="18" fill="#552B42"/><text x="110" y="838" fill="#FFF" font-family="Arial,sans-serif" font-size="15" font-weight="700">ONLINE SERVICE</text><text x="312" y="838" fill="#F7EDEF" font-family="Arial,sans-serif" font-size="14">Yes Planner provides digital wedding planning and marketplace services. No physical products are shipped.</text>
<text x="78" y="888" fill="#806A70" font-family="Arial,sans-serif" font-size="11" letter-spacing="2">06 · CONTACT</text>
'''))

for idx, content in enumerate(pages, start=1):
    (OUT / f"brochure-page-{idx}.svg").write_text(content, encoding="utf-8")
