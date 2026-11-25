// Captures a weather + air-quality snapshot for preset cities (used by the in-browser demo build only).
import fs from 'node:fs';
import { getEnvironment } from '../src/services/environment.js';
import { getRates } from '../src/services/fx.js';
const CITIES = [
  ['Hyderabad', 'Telangana', 'India', 17.38, 78.49, 'Asia/Kolkata'], ['Mumbai', 'Maharashtra', 'India', 19.08, 72.88, 'Asia/Kolkata'],
  ['Delhi', 'Delhi', 'India', 28.61, 77.21, 'Asia/Kolkata'], ['Bengaluru', 'Karnataka', 'India', 12.97, 77.59, 'Asia/Kolkata'],
  ['Chennai', 'Tamil Nadu', 'India', 13.08, 80.27, 'Asia/Kolkata'], ['Kolkata', 'West Bengal', 'India', 22.57, 88.36, 'Asia/Kolkata'],
  ['Pune', 'Maharashtra', 'India', 18.52, 73.86, 'Asia/Kolkata'], ['Ahmedabad', 'Gujarat', 'India', 23.02, 72.57, 'Asia/Kolkata'],
  ['Jaipur', 'Rajasthan', 'India', 26.91, 75.79, 'Asia/Kolkata'], ['Lucknow', 'Uttar Pradesh', 'India', 26.85, 80.95, 'Asia/Kolkata'],
  ['Chandigarh', 'Chandigarh', 'India', 30.73, 76.78, 'Asia/Kolkata'], ['Kochi', 'Kerala', 'India', 9.93, 76.27, 'Asia/Kolkata'],
  ['Visakhapatnam', 'Andhra Pradesh', 'India', 17.69, 83.22, 'Asia/Kolkata'], ['Vijayawada', 'Andhra Pradesh', 'India', 16.51, 80.65, 'Asia/Kolkata'],
  ['Bhopal', 'Madhya Pradesh', 'India', 23.26, 77.41, 'Asia/Kolkata'], ['Indore', 'Madhya Pradesh', 'India', 22.72, 75.86, 'Asia/Kolkata'],
  ['Nagpur', 'Maharashtra', 'India', 21.15, 79.09, 'Asia/Kolkata'], ['Patna', 'Bihar', 'India', 25.59, 85.14, 'Asia/Kolkata'],
  ['Guwahati', 'Assam', 'India', 26.14, 91.74, 'Asia/Kolkata'], ['Bhubaneswar', 'Odisha', 'India', 20.3, 85.82, 'Asia/Kolkata'],
  ['Coimbatore', 'Tamil Nadu', 'India', 11.02, 76.96, 'Asia/Kolkata'], ['Thiruvananthapuram', 'Kerala', 'India', 8.52, 76.94, 'Asia/Kolkata'],
  ['Dehradun', 'Uttarakhand', 'India', 30.32, 78.03, 'Asia/Kolkata'], ['Srinagar', 'Jammu and Kashmir', 'India', 34.08, 74.8, 'Asia/Kolkata'],
  ['Goa (Panaji)', 'Goa', 'India', 15.5, 73.83, 'Asia/Kolkata'], ['Warangal', 'Telangana', 'India', 17.97, 79.59, 'Asia/Kolkata'],
  ['Mysuru', 'Karnataka', 'India', 12.3, 76.64, 'Asia/Kolkata'], ['Ranchi', 'Jharkhand', 'India', 23.34, 85.31, 'Asia/Kolkata'], ['Dubai', 'Dubai', 'United Arab Emirates', 25.2, 55.27, 'Asia/Dubai'],
  ['Singapore', null, 'Singapore', 1.35, 103.82, 'Asia/Singapore'], ['London', 'England', 'United Kingdom', 51.51, -0.13, 'Europe/London'],
  ['New York', 'New York', 'United States', 40.71, -74.01, 'America/New_York'], ['Sydney', 'New South Wales', 'Australia', -33.87, 151.21, 'Australia/Sydney'],
];
const out = { capturedAt: new Date().toISOString(), cities: [] };
for (const [name, admin1, country, lat, lon, timezone] of CITIES) {
  try { const env = await getEnvironment(lat, lon); out.cities.push({ name, admin1, country, lat, lon, timezone, env }); console.log('ok', name, env.errors); }
  catch (e) { console.log('FAIL', name, e.message); }
}
out.fx = await getRates();
fs.writeFileSync(new URL('../../client/src/demo/snapshots.json', import.meta.url), JSON.stringify(out));
console.log('fx', out.fx?.date);
