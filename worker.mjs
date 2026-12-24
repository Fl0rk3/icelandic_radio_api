import stations from './app/data/stations.json' with { type: 'json' };

const json = (body, status = 200) => Response.json(body, { status });
const formats = new Set(['100x100', '600x600', '160x85']);

// Read only the first ICY metadata block. Never return or store audio bytes.
export async function fetchIcyTitle(streamUrl) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  let reader;
  try {
    const response = await fetch(streamUrl, {
      headers: { 'Icy-MetaData': '1', 'User-Agent': 'IcelandicRadioApiV1' },
      signal: controller.signal,
      redirect: 'follow',
    });
    const interval = Number(response.headers.get('icy-metaint'));
    if (!response.ok || !response.body || !Number.isSafeInteger(interval) || interval <= 0 || interval > 1048576) return null;
    reader = response.body.getReader();
    let skip = interval;
    let length = null;
    let metadata;
    let copied = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) return null;
      let offset = 0;
      while (offset < value.length) {
        if (skip > 0) {
          const count = Math.min(skip, value.length - offset);
          skip -= count;
          offset += count;
          continue;
        }
        if (length === null) {
          length = value[offset++] * 16;
          if (length === 0) return null;
          metadata = new Uint8Array(length);
        }
        const count = Math.min(length - copied, value.length - offset);
        metadata.set(value.subarray(offset, offset + count), copied);
        copied += count;
        offset += count;
        if (copied === length) {
          const text = new TextDecoder().decode(metadata).replace(/\0/g, '');
          return text.match(/StreamTitle='(.*?)';/)?.[1]?.trim() || null;
        }
      }
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    controller.abort();
    if (reader) await reader.cancel().catch(() => {});
  }
}

async function getPlaying(station, request, ctx) {
  const key = new Request(new URL(`/__now-playing-v1/${station.id}`, request.url));
  const cached = await caches.default.match(key);
  if (cached) return cached.json();
  const raw = await fetchIcyTitle(station.stream_url);
  const parts = raw?.split(' - ') ?? [];
  const data = {
    id: station.id,
    station_name: station.name,
    song_name: parts.length > 1 ? parts.slice(1).join(' - ').trim() || null : raw,
    artist: parts.length > 1 ? parts[0].trim() || null : null,
    updatetAt: new Date().toISOString(),
  };
  ctx.waitUntil(caches.default.put(key, Response.json(data, {
    headers: { 'Cache-Control': 'public, max-age=15' },
  })).catch(error => console.error('Metadata cache write failed', error)));
  return data;
}

// At most four upstream streams at once, leaving room for other subrequests.
async function getAllPlaying(request, ctx) {
  const result = [];
  for (let offset = 0; offset < stations.stations.length; offset += 4) {
    result.push(...await Promise.all(stations.stations.slice(offset, offset + 4)
      .map(station => getPlaying(station, request, ctx))));
  }
  return result.sort((a, b) => a.id - b.id);
}

export default {
  async fetch(request, env, ctx) {
    if (!['GET', 'HEAD'].includes(request.method)) {
      return new Response('Method not allowed', { status: 405, headers: { Allow: 'GET, HEAD' } });
    }
    const response = await route(request, env, ctx);
    return request.method === 'HEAD'
      ? new Response(null, { status: response.status, headers: response.headers })
      : response;
  },
};

async function route(request, env, ctx) {
  const url = new URL(request.url);
  const pathname = url.pathname.replace(/\/+$/, '') || '/';
  let parts;
  try { parts = pathname.split('/').filter(Boolean).map(decodeURIComponent); }
  catch { return json({ success: false, message: 'Invalid URL encoding.' }, 400); }
  if (pathname === '/') return new Response('<h1>Icelandic Radio API</h1>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
  if (parts[0] !== 'api') return json({ success: false, message: 'Not found.' }, 404);

  if (parts[1] === 'stations') {
    if (parts.length === 2) return json(stations);
    if (parts.length === 3) {
      const id = Number(parts[2]);
      const station = stations.stations.find(item => item.id === id);
      return station ? json(station) : json({ id, success: false, message: `Id ${parts[2]} not found.` }, 404);
    }
  }
  if (parts[1] === 'stationImages') {
    if (parts.length === 2) return json({
      info: 'possible files',
      'possible formats:': '100x100; 600x600; 160x85',
      'how to get': '/api/stationImages/format/fileName',
      files: stations.stations.map(({ id, name, logo }) => ({ id, name, logo })),
    });
    if (parts.length === 4) {
      const format = parts[2];
      const imageName = parts[3].endsWith('.png') ? parts[3] : `${parts[3]}.png`;
      if (formats.has(format) && stations.stations.some(item => item.logo === imageName)) {
        const assetUrl = new URL(`/${format}/${encodeURIComponent(imageName)}`, request.url);
        const asset = await env.ASSETS.fetch(new Request(assetUrl, request));
        if (asset.status !== 404) return asset;
      }
      return json({ imageName, format, success: false, message: `File ${imageName} not found or provided wrong format.` }, 404);
    }
  }
  if (parts[1] === 'nowPlaying') {
    if (parts.length === 2) return json({ nowPlaying: await getAllPlaying(request, ctx) });
    if (parts.length === 4 && ['id', 'name'].includes(parts[2])) {
      const station = stations.stations.find(item => parts[2] === 'id'
        ? item.id === Number(parts[3]) : item.name.toLowerCase() === parts[3].toLowerCase());
      if (station) return json(await getPlaying(station, request, ctx));
      return parts[2] === 'id'
        ? json({ id: Number(parts[3]), success: false, message: `Id ${parts[3]} not found.` }, 404)
        : json({ station_name: parts[3], success: false, message: `Station name: ${parts[3]} not found.` }, 404);
    }
  }
  return json({ success: false, message: 'Not found.' }, 404);
}
