"""Makes the interface font: Schibsted Grotesk (SIL Open Font License) with one change.
Its figures of equal width come with commas, points and percent signs of equal width as well, which tears
"$83.4k" apart. This script takes the punctuation out of that feature. Needs: pip install fonttools brotli
Usage: python tools/font.py
"""
from fontTools.ttLib import TTFont

SRC = "node_modules/@fontsource-variable/schibsted-grotesk/files/schibsted-grotesk-latin-wght-normal.woff2"
f = TTFont(SRC)
gsub = f["GSUB"].table
for rec in gsub.FeatureList.FeatureRecord:
    if rec.FeatureTag != "tnum":
        continue
    for i in rec.Feature.LookupListIndex:
        for st in gsub.LookupList.Lookup[i].SubTable:
            st = getattr(st, "ExtSubTable", st)
            for name in ("period", "comma", "colon", "semicolon", "percent", "numbersign"):
                st.mapping.pop(name, None)
for n in f["name"].names:
    if n.nameID in (1, 4, 6, 16):
        n.string = "BI Grotesk" if n.nameID != 6 else "BIGrotesk-Regular"
f.flavor = "woff2"
f.save("src/assets/bi-grotesk.woff2")
print("written")
