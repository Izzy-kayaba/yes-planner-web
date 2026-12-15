from pathlib import Path

ART = Path(__file__).resolve().parent
DEST = ART / "company-profile-word-import.rtf"

# A very slightly inset 16:9 page prevents Word's mandatory paragraph mark
# from creating a spill page while keeping the artwork effectively full-bleed.
width = 22_968  # 15.95 in
height = 12_916  # 8.97 in
parts = [
    r"{\rtf1\ansi\deff0{\fonttbl{\f0 Arial;}}",
    r"\paperw23040\paperh12960\margl36\margr36\margt36\margb36\viewkind4\uc1",
]
for page in range(1, 7):
    img = (ART / f"brochure-page-{page}-preview.png").read_bytes().hex().upper()
    wrapped = "\n".join(img[i:i + 128] for i in range(0, len(img), 128))
    parts.append(rf"\pard\qc\sb0\sa0{{\pict\pngblip\picw1600\pich900\picwgoal{width}\pichgoal{height} {wrapped}}}")
    if page < 6:
        parts.append(r"\page")
parts.append("}")
DEST.write_text("\n".join(parts), encoding="ascii")
print(DEST)
