// Builds src/app/photography/places/placeOutlines.json, the shapes on the Places map.
//
//   node scripts/places/fetch-outlines.mjs
//
// Keys are the location slugs in Sanity. To put a new place on the map, add its slug to one of the
// lists below and run this again. Boundaries are OpenStreetMap's (ODbL; credited on the map).
// Left out on purpose, because they aren't public parks: cascadia/red-hawk-avalon, cascadia/the-hollow.

import { writeFile } from "node:fs/promises";

const OUT = new URL("../../src/app/photography/places/placeOutlines.json", import.meta.url);

// Real boundaries, by OpenStreetMap id. The number is how far (in degrees) a simplified edge may stray.
const BOUNDARIES = {
  0.01: {
    ireland: "R7681896",
    california: "R165475",
    "appalachia/adirondacks": "R1695394",
    "cascadia/columbia-river-gorge": "R10291225",
    "cascadia/gifford-pinchot-national-forest": "R8162013",
    "cascadia/olympic-national-forest": "R163767",
    "cascadia/olympic-national-park": "R163769",
    "cascadia/willamette-national-forest": "R1273907",
  },
  0.002: {
    "appalachia/delaware-water-gap": "R11134695",
    "appalachia/harriman-state-park": "R4080499",
    "california/point-reyes": "R1250137",
    "cascadia/bull-of-the-woods-wilderness": "R6087565",
    "cascadia/gifford-pinchot-national-forest/indian-heaven-wilderness": "R6109074",
    "cascadia/mount-jefferson-wilderness": "R6087414",
    "cascadia/mount-st-helens": "R2455766",
    "cascadia/willamette-national-forest/opal-creek": "R6087539",
    "cascadia/wyeast": "R6089563", // Mount Hood Wilderness
  },
  0.0003: {
    "appalachia/allamuchy-mountain-state-park": "R144426",
    "appalachia/eagle-rock-reservation": "W39648154",
    "appalachia/norvin-green-state-forest": "R11012082",
    "appalachia/pyramid-mountain": "R12487999",
    "cascadia/mount-jefferson-wilderness/jefferson-park": "W543174403",
    "cascadia/oregon-coast/cascade-head": "R9709152",
    "cascadia/oregon-coast/oswald-west-state-park": "R8310291",
    "cascadia/oregon-coast/saddle-mountain": "W68796107",
    "cascadia/oregon-coast/sitka-sedge-state-natural-area": "R9845666",
    "cascadia/oregon-coast/tillamook": "R186500",
    "cascadia/oregon-coast/yaquina-head": "R6094696",
    "cascadia/portland-metro-area/elk-rock-island": "R12714230",
    "cascadia/portland-metro-area/forest-park": "R1760140",
    "cascadia/portland-metro-area/lone-fir-cemetery": "W31878994",
    "cascadia/portland-metro-area/mount-tabor": "R11665439",
    "cascadia/portland-metro-area/oaks-bottom-wildlife-refuge": "R11681680",
    "cascadia/portland-metro-area/oxbow-regional-park": "W202614995",
    "cascadia/portland-metro-area/powell-butte": "W142506576",
    "cascadia/portland-metro-area/ridgefield-wildlife-refuge": "R1941301",
    "cascadia/portland-metro-area/smith-bybee-wetlands": "R12576816",
    "cascadia/portland-metro-area/tryon-creek": "R7765250",
    "cascadia/portland-metro-area/tualatin-hills-national-wildlife-refuge": "R1950657", // Tualatin River NWR
    "cascadia/portland-metro-area/whitaker-ponds": "W143086539",
    "cascadia/silver-falls-state-park": "R1438880",
  },
};

// Peaks, falls and trails: a tag with no outline. [lat, lon]
const POINTS = {
  "appalachia/the-raptor-trust": [40.6967, -74.5024],
  "appalachia/turkey-mountain": [40.9489, -74.3736],
  "cascadia/columbia-river-gorge/angels-rest": [45.5641, -122.153],
  "cascadia/columbia-river-gorge/cape-horn": [45.5699, -122.1968],
  "cascadia/columbia-river-gorge/coyote-wall": [45.7082, -121.4026],
  "cascadia/columbia-river-gorge/dog-mountain": [45.717, -121.7004],
  "cascadia/columbia-river-gorge/eagle-creek": [45.6217, -121.8946],
  "cascadia/columbia-river-gorge/hamilton-mountain": [45.651, -122.0053],
  "cascadia/columbia-river-gorge/lyle-cherry-orchard": [45.6901, -121.264],
  "cascadia/columbia-river-gorge/rowena-crest": [45.6827, -121.2991],
  "cascadia/columbia-river-gorge/wahclella-falls": [45.6182, -121.9514],
  "cascadia/columbia-river-gorge/wahkeena-creek": [45.5747, -122.1276],
  "cascadia/gifford-pinchot-national-forest/falls-creek": [45.91, -121.9138],
  "cascadia/gifford-pinchot-national-forest/silver-star-mountain": [45.7477, -122.239],
  "cascadia/mount-st-helens/ape-caves": [46.1138, -122.214],
  "cascadia/mount-st-helens/coldwater-peak": [46.3003, -122.1816],
  "cascadia/olympic-national-forest/mount-ellinor": [47.5216, -123.2607],
  "cascadia/portland-metro-area/lacamas-lake": [45.611, -122.4126],
  "cascadia/portland-metro-area/sauvie-island": [45.6723, -122.814],
  "cascadia/wildcat-mountain": [45.2937, -122.0416],
  "cascadia/wyeast/cooper-spur": [45.3798, -121.673],
  "cascadia/wyeast/lolo-pass": [45.4271, -121.7969],
  "cascadia/wyeast/mcneil-point": [45.3955, -121.732],
  "cascadia/wyeast/mirror-lake": [45.297, -121.7928],
  "cascadia/wyeast/ramona-falls": [45.38, -121.7763],
  "cascadia/wyeast/salmon-river-trail": [45.2285, -121.7758],
};

// No official boundary: drawn around the places inside them, with this much room (degrees). Inner ones first.
const AROUND = {
  "cascadia/portland-metro-area": 0.04,
  "cascadia/oregon-coast": 0.04,
  cascadia: 0.25,
  appalachia: 0.25,
};

const round = (n) => Math.round(n * 1e4) / 1e4;

function ringArea(ring) {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) sum += ring[i][1] * ring[i + 1][0] - ring[i + 1][1] * ring[i][0];
  return Math.abs(sum / 2);
}

/** Outer rings as [lat, lon], without the slivers and islets too small to matter. */
function outerRings(geojson) {
  const polygons = geojson.type === "Polygon" ? [geojson.coordinates] : geojson.type === "MultiPolygon" ? geojson.coordinates : null;
  if (!polygons) throw new Error(`Not an area: ${geojson.type}`);
  const rings = polygons.map((p) => p[0].map(([lon, lat]) => [round(lat), round(lon)])).sort((a, b) => ringArea(b) - ringArea(a));
  return rings.filter((r) => ringArea(r) >= ringArea(rings[0]) * 0.01);
}

/** Convex hull of [lat, lon] points, each first widened to a circle so the corners come out round. */
function hullAround(points, pad) {
  const wide = points.flatMap(([lat, lon]) =>
    Array.from({ length: 16 }, (_, i) => {
      const a = (i / 16) * 2 * Math.PI;
      return [round(lat + pad * Math.sin(a)), round(lon + (pad * Math.cos(a)) / Math.cos((lat * Math.PI) / 180))];
    }),
  );
  wide.sort((a, b) => a[1] - b[1] || a[0] - b[0]);
  const cross = (o, a, b) => (a[1] - o[1]) * (b[0] - o[0]) - (a[0] - o[0]) * (b[1] - o[1]);
  const half = (pts) => {
    const out = [];
    for (const p of pts) {
      while (out.length > 1 && cross(out.at(-2), out.at(-1), p) <= 0) out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(wide), ...half(wide.reverse())];
}

const places = {};

for (const [threshold, bySlug] of Object.entries(BOUNDARIES)) {
  const ids = Object.values(bySlug).join(",");
  const url = `https://nominatim.openstreetmap.org/lookup?osm_ids=${ids}&format=jsonv2&polygon_geojson=1&polygon_threshold=${threshold}`;
  const res = await fetch(url, { headers: { "User-Agent": "place-outline-fetcher/1.0" } });
  if (!res.ok) throw new Error(`Nominatim: ${res.status}`);
  const found = new Map((await res.json()).map((r) => [r.osm_type[0].toUpperCase() + r.osm_id, r.geojson]));
  for (const [slug, id] of Object.entries(bySlug)) {
    if (!found.has(id)) throw new Error(`${slug}: ${id} is no longer in OpenStreetMap`);
    places[slug] = { rings: outerRings(found.get(id)) };
  }
  await new Promise((r) => setTimeout(r, 1100)); // Nominatim allows one request a second
}

for (const [slug, point] of Object.entries(POINTS)) places[slug] = { point };

for (const [slug, pad] of Object.entries(AROUND)) {
  const inside = Object.entries(places).filter(([s]) => s.startsWith(`${slug}/`));
  const points = inside.flatMap(([, p]) => (p.point ? [p.point] : p.rings.flat()));
  places[slug] = { rings: [hullAround(points, pad)], approximate: true };
}

const lines = Object.keys(places).sort().map((slug) => `  ${JSON.stringify(slug)}: ${JSON.stringify(places[slug])}`);
await writeFile(OUT, `{\n${lines.join(",\n")}\n}\n`);
console.log(`${lines.length} places written`);
