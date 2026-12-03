import http from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const port = Number(process.env.PORT || 8787);
const sourceCsv = process.env.SOURCE_CSV || 'C:\\Users\\Kasuhiki\\Downloads\\Airbnb Guest Support Message Sample, 19 Oct to 16 Nov 2026.csv';
const overridesFile = resolve(process.env.OVERRIDES_FILE || 'lookup_overrides.json');

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i += 1; }
    else if (char === '"') quoted = !quoted;
    else if (char === ',' && !quoted) { row.push(cell); cell = ''; }
    else if ((char === '\n' || char === '\r') && !quoted) {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = '';
    } else cell += char;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [headers, ...data] = rows;
  return data.map(values => Object.fromEntries(headers.map((header, i) => [header, values[i] ?? ''])));
}

function readOverrides() {
  return existsSync(overridesFile) ? JSON.parse(readFileSync(overridesFile, 'utf8')) : {};
}

function buildIndex() {
  const records = parseCsv(readFileSync(sourceCsv, 'utf8'));
  const overrides = readOverrides();
  return new Map(records.map(record => {
    const configured = overrides[record.booking_id] || {};
    return [record.booking_id, {
      booking_id: record.booking_id,
      guest_name: record.guest_name,
      listing: { city: record.listing_city, country: record.listing_country },
      language: record.language,
      latest_message: {
        message_id: record.message_id,
        received_at: record.received_at,
        guest_local_time: record.guest_local_time,
        subject: record.subject,
        body: record.message_body
      },
      refund: configured.refund ?? null,
      access: configured.access ?? null,
      checkout: configured.checkout ?? null,
      wifi: configured.wifi ?? null
    }];
  }));
}

function send(response, status, body) {
  response.writeHead(status, { 'content-type': 'application/json; charset=utf-8' });
  response.end(JSON.stringify(body, null, 2));
}

const resourceFor = { refund: 'refund', access: 'access', checkout: 'checkout', wifi: 'wifi' };
const server = http.createServer((request, response) => {
  if (request.method !== 'GET') return send(response, 405, { error: 'method_not_allowed' });
  const parts = new URL(request.url, `http://${request.headers.host}`).pathname.split('/').filter(Boolean);
  if (parts.length === 1 && parts[0] === 'health') return send(response, 200, { status: 'ok' });
  if (parts[0] !== 'bookings' || !parts[1] || parts.length > 3) return send(response, 404, { error: 'not_found' });
  let index;
  try { index = buildIndex(); } catch (error) { return send(response, 500, { error: 'data_unavailable', detail: error.message }); }
  const booking = index.get(parts[1].toUpperCase());
  if (!booking) return send(response, 404, { error: 'booking_not_found', booking_id: parts[1] });
  if (parts.length === 2) return send(response, 200, booking);
  const resource = resourceFor[parts[2]];
  if (!resource) return send(response, 404, { error: 'lookup_not_found' });
  if (booking[resource] === null) return send(response, 404, { error: 'lookup_not_configured', booking_id: booking.booking_id, lookup: resource });
  return send(response, 200, { booking_id: booking.booking_id, [resource]: booking[resource] });
});

server.listen(port, () => console.log(`Booking lookup service listening on http://localhost:${port}`));
