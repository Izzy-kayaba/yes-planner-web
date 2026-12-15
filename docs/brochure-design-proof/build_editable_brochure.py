from pathlib import Path
import shutil

root = Path(__file__).resolve().parents[2]
out = Path(__file__).resolve().parent

assets = {
    "brand-logo.png": out / "brand-logo-cropped.png",
    "couple-photo.png": root / "public/assets/home-carrd-1.png",
    "professional-photo.png": out / "photography.png",
    "venue-photo.png": out / "venue.png",
}
for name, source in assets.items():
    if source.resolve() != (out / name).resolve():
        shutil.copyfile(source, out / name)

html = r'''<!doctype html>
<html><head><meta charset="utf-8"><title>Yes Planner Company Profile</title>
<style>
@page { size: A4 portrait; margin: 0.55in; }
body { margin:0; color:#30232b; font-family:Verdana,Arial,sans-serif; }
.page { page-break-after:always; }
.page:last-child { page-break-after:auto; }
table { border-collapse:collapse; border-spacing:0; }
.logo { width:155pt; height:auto; }
.eyebrow { color:#8a4d60; font-size:8pt; font-weight:bold; letter-spacing:1.8pt; }
h1,h2,h3,p { margin:0; }
h1 { color:#552b42; font:30pt Georgia,serif; line-height:1.08; }
h2 { color:#552b42; font:20pt Georgia,serif; line-height:1.1; }
h3 { color:#552b42; font:14pt Georgia,serif; line-height:1.15; }
p { font-size:9pt; line-height:1.4; color:#62555a; }
.small { font-size:7.5pt; }
.label { color:#8a4d60; font-size:7.5pt; font-weight:bold; letter-spacing:1.2pt; }
.footer { margin-top:14pt; color:#806a70; font-size:7pt; letter-spacing:1.3pt; }
.card { padding:14pt; }
.plum { background:#552b42; color:#fff; }
.plum h2,.plum h3,.plum p { color:#fff; }
.rose { background:#efe3df; }
.dust { background:#e1c5c4; }
.cream { background:#fbf7f2; }
.cover-left { background:#552b42; color:#fff; padding:28pt 22pt; vertical-align:middle; }
.cover-left h1 { color:#fff; font-size:34pt; }
.cover-left p { color:#f7edef; }
.cover-photo { width:255pt; height:390pt; object-fit:cover; }
.feature-photo { width:100%; height:150pt; object-fit:cover; }
.circle-photo { width:260pt; height:260pt; object-fit:cover; border:7pt solid #d7b1b7; }
.line { border-top:1pt solid #d7b9b4; }
.spacer { height:12pt; }
</style></head><body>
<section class="page" style="background:#fbf7f2">
<table width="100%"><tr>
<td width="56%" class="cover-left">
<img class="logo" src="brand-logo.png"><br><br><br>
<div class="eyebrow" style="color:#e8c3b2">A WEDDING PLANNING PLATFORM</div><br>
<h1>Plan your wedding.<br>Find your people.</h1><br>
<p style="font-size:12pt">Your day, thoughtfully organised.</p><br><br>
<div style="height:2pt;background:#d7b1b7;width:42pt"></div><br><br>
<div style="color:#fff;font-size:8pt;font-weight:bold;letter-spacing:1.4pt">YES-PLANNER.COM</div>
<p class="small" style="color:#f7edef">yessplanner@gmail.com</p>
</td>
<td width="44%" style="padding:12pt;vertical-align:middle;text-align:center">
<img src="couple-photo.png" class="cover-photo"><br><br>
<span class="label">COMPANY PROFILE</span>
</td></tr></table>
</section>

<section class="page">
<table width="100%"><tr><td><img class="logo" src="brand-logo.png"></td><td align="right" class="eyebrow">ABOUT YES PLANNER</td></tr></table>
<br><br><h1>A thoughtful place for<br>the whole journey.</h1><br>
<table width="100%"><tr>
<td width="49%" valign="top" style="padding-right:18pt">
<p style="font-size:11pt">Yes Planner brings couples and wedding professionals together in one organised online experience.</p><br>
<p>Couples can coordinate the details of their celebration while vendors and venues present their services and connect with people planning weddings.</p><br>
<p>Designed for desktop, tablet and mobile, the platform supports English and French experiences.</p>
</td>
<td width="51%" valign="top" class="card rose">
<div class="label">OUR MISSION</div><br><h3>Make planning more manageable</h3><br><p>Give couples a clear place for decisions, and help wedding professionals reach couples looking for their services.</p><br>
<div class="line"></div><br><div class="label">OUR VISION</div><br><h3>A trusted, accessible experience</h3><br><p>Help every couple shape a celebration that reflects them, wherever they are planning.</p>
</td></tr></table>
<br><br><div class="label">WHAT MAKES US DIFFERENT</div><br>
<table width="100%"><tr><td width="50%"><h3>One connected workspace</h3><p>Planning tools and professionals together.</p></td><td width="50%"><h3>Built for three audiences</h3><p>Distinct experiences for couples, vendors and venues.</p></td></tr></table>
<div class="footer">02 · ABOUT YES PLANNER</div>
</section>

<section class="page">
<table width="100%"><tr><td><img class="logo" src="brand-logo.png"></td><td align="right" class="eyebrow">PRODUCTS</td></tr></table>
<br><h1>Products for every<br>part of the plan.</h1><br><p>Digital tools for planning and delivering a wedding.</p><br>
<table width="100%"><tr>
<td width="50%" class="card plum" valign="top"><div class="label" style="color:#e8c3b2">FOR COUPLES</div><br><h2>Couple planning workspace</h2><br><p>Guests and RSVPs, budgets, tasks, seating, timelines, bookings, documents and a wedding website.</p></td>
<td width="50%" class="card rose" valign="top"><div class="label">FOR PROFESSIONALS</div><br><h2>Vendor and Venue profiles</h2><br><p>Business details, selected portfolio, discovery and couple connection requests.</p></td>
</tr></table><br>
<table width="100%"><tr><td width="60%" class="card dust" valign="top"><div class="label">AI PLANNING SUPPORT</div><br><h2>Sapphire</h2><p>Wedding-planning help and practical next steps. Optional for Couples; included with paid Vendor and Venue plans.</p></td>
<td width="40%" class="card plum" valign="top"><div style="color:#e8c3b2;font-size:7.5pt;font-weight:bold;letter-spacing:1pt">MONTHLY PLANS</div><br><p style="color:#fff"><b>Couple AI</b> &nbsp; $5 / month<br><b>Vendor</b> &nbsp; $15 / month<br><b>Venue</b> &nbsp; $20 / month</p><br><p class="small" style="color:#f7edef">Vendor and Venue plans include a 30-day trial. Prices are displayed in USD; PayFast checkout presents ZAR.</p></td></tr></table>
<div class="footer">03 · PRODUCTS</div>
</section>

<section class="page">
<table width="100%"><tr><td><img class="logo" src="brand-logo.png"></td><td align="right" class="eyebrow">SERVICES</td></tr></table>
<br><h1>One platform. Three<br>connected experiences.</h1><br><p>Support for the people planning the day and the professionals who make it happen.</p><br>
<table width="100%"><tr>
<td width="33%" class="card rose" valign="top"><div class="label">01 · COUPLES</div><br><h2>Plan with confidence</h2><br><img class="feature-photo" src="couple-photo.png"><br><br><p>Organise guests and RSVPs, budgets, tasks, seating, timelines and guest-facing details. Discover businesses and send connection requests from the workspace.</p></td>
<td width="2%"></td>
<td width="33%" class="card plum" valign="top"><div class="label" style="color:#e8c3b2">02 · VENDORS</div><br><h2>Be discovered</h2><br><img class="feature-photo" src="professional-photo.png"><br><br><p>Present services and selected portfolio images, receive couple requests and continue relevant conversations through in-app messages.</p></td>
<td width="2%"></td>
<td width="30%" class="card dust" valign="top"><div class="label">03 · VENUES</div><br><h2>Show your setting</h2><br><img class="feature-photo" src="venue-photo.png"><br><br><p>Present venue details to couples, respond to relevant enquiries and manage business information in one place.</p></td>
</tr></table><br>
<div class="label">CUSTOMERS AND INDUSTRIES</div><p>Engaged couples, planners, photographers, caterers, florists, entertainers, transport, rentals and venues.</p>
<div class="footer">04 · SERVICES</div>
</section>

<section class="page">
<table width="100%"><tr><td><img class="logo" src="brand-logo.png"></td><td align="right" class="eyebrow">PLATFORM EXPERIENCE</td></tr></table>
<br><h1>A clearer way to bring<br>the details together.</h1><br><p>Product capabilities, shown with Yes Planner project imagery.</p><br>
<table width="100%"><tr>
<td width="53%" valign="top" style="padding-right:14pt">
<div class="card rose"><div class="label">01 · ORGANISE THE CELEBRATION</div><br><h3>Keep guests, budgets and plans in view.</h3><p>Bring wedding tasks and key information into a shared planning workspace.</p></div><br>
<div class="card plum"><div class="label" style="color:#e8c3b2">02 · DISCOVER PROFESSIONALS</div><br><h3>Explore services and connect in-app.</h3><p>Review marketplace profiles and send connection requests to businesses.</p></div><br>
<div class="card dust"><div class="label">03 · SHARE GUEST INFORMATION</div><br><h3>Create a wedding website.</h3><p>Share selected event details and provide a secure RSVP handoff.</p></div>
</td><td width="47%" valign="middle" align="center"><img src="professional-photo.png" class="circle-photo"><br><br><img src="venue-photo.png" style="width:125pt;height:125pt;object-fit:cover;border:5pt solid #fbf7f2"></td>
</tr></table>
<div class="footer">05 · PLATFORM EXPERIENCE · CAPABILITIES, NOT CLIENT ENDORSEMENTS</div>
</section>

<section class="page">
<table width="100%"><tr><td><img class="logo" src="brand-logo.png"></td><td align="right" class="eyebrow">CONTACT</td></tr></table>
<br><br><h1>Plan your wedding.<br>Find your people.</h1><br><p style="font-size:11pt">Explore the platform or contact the Yes Planner team.</p><br>
<table width="100%"><tr><td width="48%" valign="top" class="card rose">
<div class="label">WEBSITE</div><br><h2>yes-planner.com</h2><br><div class="line"></div><br>
<div class="label">EMAIL</div><br><h3>yessplanner@gmail.com</h3><br>
<div class="label">SERVICE</div><br><p>Online wedding planning and marketplace platform.</p>
</td><td width="52%" valign="middle" align="center"><img src="couple-photo.png" class="circle-photo"></td></tr></table>
<br><br><table width="100%"><tr><td class="card plum"><div style="color:#e8c3b2;font-size:7.5pt;font-weight:bold;letter-spacing:1.2pt">ONLINE SERVICE</div><p>Yes Planner provides digital wedding planning and marketplace services. No physical products are shipped.</p></td></tr></table>
<div class="footer">06 · CONTACT</div>
</section>
</body></html>'''

(out / "editable-company-profile.html").write_text(html, encoding="utf-8")
print(out / "editable-company-profile.html")
