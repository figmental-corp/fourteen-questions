"""Build data/zcta.csv from the Census 2025 ZCTA gazetteer.

Source: https://www2.census.gov/geo/docs/maps-data/data/gazetteer/2025_Gazetteer/2025_Gaz_zcta_national.zip

Usage: python3 -I scripts/build-zcta.py <gazetteer.zip> <out.csv>

Output has no header: zip,lat,lng with 4 decimal places (about 10 m).
"""

import sys
import zipfile


def main(zip_path: str, out_path: str) -> None:
    with zipfile.ZipFile(zip_path) as z:
        names = [n for n in z.namelist() if n.endswith(".txt")]
        if len(names) != 1:
            sys.exit(f"expected one .txt in the archive, found {names}")
        text = z.read(names[0]).decode("utf-8-sig")

    lines = text.splitlines()
    header = [h.strip() for h in lines[0].split("|")]
    geoid, lat, lng = (header.index(c) for c in ("GEOID", "INTPTLAT", "INTPTLONG"))

    rows = []
    for line in lines[1:]:
        if not line.strip():
            continue
        f = [c.strip() for c in line.split("|")]
        zip_code = f[geoid]
        if len(zip_code) != 5 or not zip_code.isdigit():
            sys.exit(f"bad GEOID: {zip_code!r}")
        rows.append(f"{zip_code},{float(f[lat]):.4f},{float(f[lng]):.4f}")

    rows.sort()
    with open(out_path, "w", encoding="utf-8", newline="\n") as out:
        out.write("\n".join(rows) + "\n")
    print(f"wrote {len(rows)} rows")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    main(sys.argv[1], sys.argv[2])
