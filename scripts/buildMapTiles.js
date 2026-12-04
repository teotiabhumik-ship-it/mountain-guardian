import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import GeoJSONVT from 'geojson-vt';
import vtPbf from 'vt-pbf';
import { zxyToTileId } from 'pmtiles';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const OUTPUT_PATH = resolve(__dirname, '../public/maps/manali-corridor.pmtiles');

const MIN_ZOOM = 10;
const MAX_ZOOM = 14;
const BOUNDS = { minLon: 77.06, minLat: 32.17, maxLon: 77.3, maxLat: 32.42 };
const CENTER = { lon: 77.1892, lat: 32.292 };

const REGION_GEOJSON = {
  terrain: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { class: 'valley' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[77.04, 32.15], [77.32, 32.15], [77.32, 32.44], [77.04, 32.44], [77.04, 32.15]]]
        }
      },
      {
        type: 'Feature',
        properties: { class: 'forest' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[77.05, 32.19], [77.14, 32.22], [77.12, 32.35], [77.05, 32.4], [77.05, 32.19]]]
        }
      },
      {
        type: 'Feature',
        properties: { class: 'alpine' },
        geometry: {
          type: 'Polygon',
          coordinates: [[[77.2, 32.21], [77.31, 32.21], [77.31, 32.42], [77.21, 32.39], [77.2, 32.21]]]
        }
      }
    ]
  },
  water: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { name: 'Beas River' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.1855, 32.18],
            [77.191, 32.238],
            [77.1865, 32.263],
            [77.1775, 32.283],
            [77.162, 32.311],
            [77.147, 32.342],
            [77.136, 32.365]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { name: 'Solang Nallah' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.162, 32.311],
            [77.157, 32.318],
            [77.149, 32.326]
          ]
        }
      }
    ]
  },
  roads: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        properties: { class: 'primary', name: 'NH-3 Atal Tunnel Highway' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.186, 32.19],
            [77.1892, 32.2432],
            [77.1862, 32.262],
            [77.1785, 32.281],
            [77.1635, 32.3095],
            [77.145, 32.341],
            [77.1328, 32.3645]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { class: 'secondary', name: 'Solang Valley Road' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.1635, 32.3095],
            [77.1585, 32.316],
            [77.153, 32.321]
          ]
        }
      },
      {
        type: 'Feature',
        properties: { class: 'mountain', name: 'Old Rohtang Road' },
        geometry: {
          type: 'LineString',
          coordinates: [
            [77.1635, 32.3095],
            [77.185, 32.326],
            [77.198, 32.339],
            [77.211, 32.349],
            [77.2465, 32.3715]
          ]
        }
      }
    ]
  },
  places: {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', properties: { name: 'Manali' }, geometry: { type: 'Point', coordinates: [77.1892, 32.2432] } },
      { type: 'Feature', properties: { name: 'Bahang' }, geometry: { type: 'Point', coordinates: [77.1785, 32.281] } },
      { type: 'Feature', properties: { name: 'Palchan' }, geometry: { type: 'Point', coordinates: [77.1635, 32.3095] } },
      { type: 'Feature', properties: { name: 'Solang Valley' }, geometry: { type: 'Point', coordinates: [77.153, 32.321] } },
      { type: 'Feature', properties: { name: 'Atal Tunnel Portal' }, geometry: { type: 'Point', coordinates: [77.1328, 32.3645] } },
      { type: 'Feature', properties: { name: 'Rohtang Pass' }, geometry: { type: 'Point', coordinates: [77.2465, 32.3715] } }
    ]
  }
};

function lonToTileX(lon, zoom) {
  return Math.floor(((lon + 180) / 360) * (1 << zoom));
}

function latToTileY(lat, zoom) {
  const rad = (lat * Math.PI) / 180;
  return Math.floor(((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * (1 << zoom));
}

function writeVarint(bytes, value) {
  let num = value;
  while (num >= 128) {
    bytes.push((num % 128) | 128);
    num = Math.floor(num / 128);
  }
  bytes.push(num);
}

function encodeDirectory(entries) {
  const out = [];
  writeVarint(out, entries.length);

  let prevTileId = 0;
  for (const entry of entries) {
    writeVarint(out, entry.tileId - prevTileId);
    prevTileId = entry.tileId;
  }
  for (const entry of entries) {
    writeVarint(out, entry.runLength);
  }
  for (const entry of entries) {
    writeVarint(out, entry.length);
  }
  for (let i = 0; i < entries.length; i++) {
    const entry = entries[i];
    if (i > 0 && entry.offset === entries[i - 1].offset + entries[i - 1].length) {
      writeVarint(out, 0);
    } else {
      writeVarint(out, entry.offset + 1);
    }
  }
  return Buffer.from(out);
}

function buildPMTilesArchive() {
  const vtOptions = { maxZoom: MAX_ZOOM, indexMaxZoom: MAX_ZOOM, extent: 4096, buffer: 64, tolerance: 3 };
  const indexes = {
    terrain: new GeoJSONVT(REGION_GEOJSON.terrain, vtOptions),
    water: new GeoJSONVT(REGION_GEOJSON.water, vtOptions),
    roads: new GeoJSONVT(REGION_GEOJSON.roads, vtOptions),
    places: new GeoJSONVT(REGION_GEOJSON.places, vtOptions)
  };

  const tiles = [];
  for (let z = MIN_ZOOM; z <= MAX_ZOOM; z++) {
    const minX = lonToTileX(BOUNDS.minLon, z);
    const maxX = lonToTileX(BOUNDS.maxLon, z);
    const minY = latToTileY(BOUNDS.maxLat, z);
    const maxY = latToTileY(BOUNDS.minLat, z);

    for (let x = minX; x <= maxX; x++) {
      for (let y = minY; y <= maxY; y++) {
        const layerMap = {};
        for (const [layerName, index] of Object.entries(indexes)) {
          const tile = index.getTile(z, x, y);
          if (tile && tile.features.length > 0) {
            layerMap[layerName] = tile;
          }
        }
        if (Object.keys(layerMap).length > 0) {
          const rawPbf = vtPbf.fromGeojsonVt(layerMap, { version: 2, extent: 4096 });
          const gzTile = gzipSync(rawPbf);
          tiles.push({ tileId: zxyToTileId(z, x, y), data: gzTile });
        }
      }
    }
  }

  tiles.sort((a, b) => a.tileId - b.tileId);

  let currentOffset = 0;
  const entries = tiles.map((tile) => {
    const entry = { tileId: tile.tileId, offset: currentOffset, length: tile.data.length, runLength: 1 };
    currentOffset += tile.data.length;
    return entry;
  });

  const rootDirBuf = gzipSync(encodeDirectory(entries));
  const metadataJson = JSON.stringify({
    name: 'Manali - Solang - Atal Tunnel Offline Map',
    version: '1.0.0',
    description: 'Offline vector tiles for the Mountain Guardian launch region',
    vector_layers: [
      { id: 'terrain', minzoom: MIN_ZOOM, maxzoom: MAX_ZOOM },
      { id: 'water', minzoom: MIN_ZOOM, maxzoom: MAX_ZOOM },
      { id: 'roads', minzoom: MIN_ZOOM, maxzoom: MAX_ZOOM },
      { id: 'places', minzoom: MIN_ZOOM, maxzoom: MAX_ZOOM }
    ]
  });
  const metadataBuf = gzipSync(Buffer.from(metadataJson, 'utf8'));
  const tileDataBuf = Buffer.concat(tiles.map((t) => t.data));

  const rootDirOffset = 127;
  const metadataOffset = rootDirOffset + rootDirBuf.length;
  const tileDataOffset = metadataOffset + metadataBuf.length;

  const header = Buffer.alloc(127);
  header.write('PMTiles', 0, 'ascii');
  header.writeUInt8(3, 7);
  header.writeBigUInt64LE(BigInt(rootDirOffset), 8);
  header.writeBigUInt64LE(BigInt(rootDirBuf.length), 16);
  header.writeBigUInt64LE(BigInt(metadataOffset), 24);
  header.writeBigUInt64LE(BigInt(metadataBuf.length), 32);
  header.writeBigUInt64LE(0n, 40);
  header.writeBigUInt64LE(0n, 48);
  header.writeBigUInt64LE(BigInt(tileDataOffset), 56);
  header.writeBigUInt64LE(BigInt(tileDataBuf.length), 64);
  header.writeBigUInt64LE(BigInt(entries.length), 72);
  header.writeBigUInt64LE(BigInt(entries.length), 80);
  header.writeBigUInt64LE(BigInt(entries.length), 88);
  header.writeUInt8(1, 96);
  header.writeUInt8(2, 97);
  header.writeUInt8(2, 98);
  header.writeUInt8(1, 99);
  header.writeUInt8(MIN_ZOOM, 100);
  header.writeUInt8(MAX_ZOOM, 101);
  header.writeInt32LE(Math.round(BOUNDS.minLon * 1e7), 102);
  header.writeInt32LE(Math.round(BOUNDS.minLat * 1e7), 106);
  header.writeInt32LE(Math.round(BOUNDS.maxLon * 1e7), 110);
  header.writeInt32LE(Math.round(BOUNDS.maxLat * 1e7), 114);
  header.writeUInt8(11, 118);
  header.writeInt32LE(Math.round(CENTER.lon * 1e7), 119);
  header.writeInt32LE(Math.round(CENTER.lat * 1e7), 123);

  mkdirSync(dirname(OUTPUT_PATH), { recursive: true });
  const archive = Buffer.concat([header, rootDirBuf, metadataBuf, tileDataBuf]);
  writeFileSync(OUTPUT_PATH, archive);
  console.log(`Generated ${OUTPUT_PATH} (${tiles.length} tiles, ${archive.length} bytes)`);
}

buildPMTilesArchive();
