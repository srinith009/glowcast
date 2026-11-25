// Unpacks the India area/PIN list (GeoNames, CC BY 4.0) into client/public before dev/build.
import fs from 'node:fs';
import zlib from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const here = path.dirname(fileURLToPath(import.meta.url));
const geo = path.resolve(here, '../../server/data/geo');
const pub = path.resolve(here, '../public');
fs.mkdirSync(pub, { recursive: true });
fs.writeFileSync(path.join(pub, 'in_places.csv'), zlib.gunzipSync(fs.readFileSync(path.join(geo, 'in_places.csv.gz'))));
fs.copyFileSync(path.join(geo, 'in_districts.csv'), path.join(pub, 'in_districts.csv'));
fs.copyFileSync(path.join(geo, 'SOURCE.txt'), path.join(pub, 'GEO-SOURCE.txt'));
console.log('Area data ready in client/public');
