import json
import sys
from pathlib import Path

from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

STATE_DISCO = {
    "Abuja Federal Capital Territory": "Abuja Disco",
    "Niger": "Abuja Disco",
    "Kogi": "Abuja Disco",
    "Nasarawa": "Abuja Disco",
    "Edo": "Benin Disco",
    "Delta": "Benin Disco",
    "Ondo": "Benin Disco",
    "Ekiti": "Benin Disco",
    "Enugu": "Enugu Disco",
    "Anambra": "Enugu Disco",
    "Abia": "Enugu Disco",
    "Ebonyi": "Enugu Disco",
    "Imo": "Enugu Disco",
    "Oyo": "Ibadan Disco",
    "Ogun": "Ibadan Disco",
    "Osun": "Ibadan Disco",
    "Kwara": "Ibadan Disco",
    "Plateau": "Jos Disco",
    "Benue": "Jos Disco",
    "Bauchi": "Jos Disco",
    "Gombe": "Jos Disco",
    "Kaduna": "Kaduna Disco",
    "Kebbi": "Kaduna Disco",
    "Sokoto": "Kaduna Disco",
    "Zamfara": "Kaduna Disco",
    "Kano": "Kano Disco",
    "Katsina": "Kano Disco",
    "Jigawa": "Kano Disco",
    "Rivers": "PHarcourt Disco",
    "Bayelsa": "PHarcourt Disco",
    "Cross River": "PHarcourt Disco",
    "Akwa Ibom": "PHarcourt Disco",
    "Adamawa": "Yola Disco",
    "Taraba": "Yola Disco",
    "Borno": "Yola Disco",
    "Yobe": "Yola Disco",
}

LAGOS_LGA_DISCO = {
    "Agege": "Ikeja Disco",
    "Alimosho": "Ikeja Disco",
    "Ifako/Ijaye": "Ikeja Disco",
    "Ikeja": "Ikeja Disco",
    "Epe": "Ikeja Disco",
    "Ikorodu": "Ikeja Disco",
    "Kosofe": "Ikeja Disco",
    "Oshodi/Isolo": "Ikeja Disco",
    "Shomolu": "Ikeja Disco",
    "Ajeromi/Ifelodun": "Eko Disco",
    "Amuwo Odofin": "Eko Disco",
    "Apapa": "Eko Disco",
    "Badagry": "Eko Disco",
    "Eti Osa": "Eko Disco",
    "Ibeju Lekki": "Eko Disco",
    "Lagos Island": "Eko Disco",
    "Lagos Mainland": "Eko Disco",
    "Mushin": "Eko Disco",
    "Ojo": "Eko Disco",
    "Surulere": "Eko Disco",
}

LGA_OVERRIDES = {
    ("Kogi", "Yagba West"): "Ibadan Disco",
    ("Kogi", "Yagba East"): "Ibadan Disco",
    ("Niger", "Borgu"): "Ibadan Disco",
    ("Niger", "Agwara"): "Ibadan Disco",
    ("Niger", "Mokwa"): "Ibadan Disco",
}

CARVES = [
    {
        "state": "Ogun",
        "lga": "Ado Odo/Ota",
        "disco": "Eko Disco",
        "region": "Ogun (Agbara)",
        "box": (3.04, 6.42, 3.16, 6.56),
    },
]

APPROXIMATE = {"Abuja Disco", "Benin Disco", "Eko Disco", "Ibadan Disco", "Ikeja Disco"}

DISPLAY_NAMES = {"Abuja Federal Capital Territory": "FCT"}

TOLERANCE = 0.004
PRECISION = 4


def load(path):
    return json.loads(Path(path).read_text())["features"]


def round_coords(value):
    if isinstance(value, (list, tuple)):
        return [round_coords(v) for v in value]
    return round(value, PRECISION)


def main(adm1_path, adm2_path, out_path):
    states = [(f["properties"]["shapeName"], shape(f["geometry"])) for f in load(adm1_path)]
    missing = {name for name, _ in states} - set(STATE_DISCO) - {"Lagos"}
    if missing:
        raise SystemExit(f"Unmapped states: {sorted(missing)}")

    parts = {}
    lagos_lgas = set()
    used_overrides = set()
    used_carves = set()

    def add(disco, geometry, region):
        entry = parts.setdefault(disco, {"geometries": [], "regions": set()})
        entry["geometries"].append(geometry)
        entry["regions"].add(region)

    for feature in load(adm2_path):
        geometry = shape(feature["geometry"]).buffer(0)
        point = geometry.representative_point()
        state = next((name for name, poly in states if poly.contains(point)), None)
        if state is None:
            state = min(states, key=lambda s: s[1].distance(point))[0]
        lga = feature["properties"]["shapeName"]
        region = DISPLAY_NAMES.get(state, state)

        if state == "Lagos":
            disco = LAGOS_LGA_DISCO.get(lga)
            if disco is None:
                raise SystemExit(f"Unmapped Lagos LGA: {lga}")
            lagos_lgas.add(lga)
        elif (state, lga) in LGA_OVERRIDES:
            disco = LGA_OVERRIDES[(state, lga)]
            used_overrides.add((state, lga))
            region = f"{region} (part)"
        else:
            disco = STATE_DISCO[state]

        for index, carve in enumerate(CARVES):
            if (carve["state"], carve["lga"]) != (state, lga):
                continue
            cut = box(*carve["box"])
            add(carve["disco"], geometry.intersection(cut), carve["region"])
            geometry = geometry.difference(cut)
            used_carves.add(index)

        add(disco, geometry, region)

    missing_overrides = set(LGA_OVERRIDES) - used_overrides
    if missing_overrides:
        raise SystemExit(f"LGA overrides not found: {sorted(missing_overrides)}")
    if len(used_carves) != len(CARVES):
        raise SystemExit("Some carves did not match an LGA")

    unmatched = set(LAGOS_LGA_DISCO) - lagos_lgas
    if unmatched:
        raise SystemExit(f"Lagos LGAs not found: {sorted(unmatched)}")

    features = []
    for disco, entry in sorted(parts.items()):
        merged = unary_union(entry["geometries"]).buffer(0.0005).buffer(-0.0005)
        simplified = merged.simplify(TOLERANCE, preserve_topology=True)
        geometry = mapping(simplified)
        features.append(
            {
                "type": "Feature",
                "properties": {
                    "disco": disco,
                    "states": sorted(entry["regions"]),
                    "approximate": disco in APPROXIMATE,
                },
                "geometry": {
                    "type": geometry["type"],
                    "coordinates": round_coords(geometry["coordinates"]),
                },
            }
        )

    Path(out_path).write_text(
        json.dumps({"type": "FeatureCollection", "features": features}, separators=(",", ":"))
    )
    print(f"{len(features)} discos -> {out_path} ({Path(out_path).stat().st_size} bytes)")


if __name__ == "__main__":
    main(*sys.argv[1:4])
