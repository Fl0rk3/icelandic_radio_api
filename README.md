# Icelandic Radio API

[![License: AGPL-3.0-only](https://img.shields.io/badge/license-AGPL--3.0--only-blue)](./LICENSE.md)
![Platforms](https://img.shields.io/badge/desktop-Windows%20%7C%20Linux-blue)
![Release: v1.1.0](https://img.shields.io/badge/release-v1.1.0-brightgreen)

A small REST API that returns a catalog of Icelandic radio stations and the currently reported track metadata for those stations. The station catalog is stored locally; track metadata is read from the stations' ICY streams.

The API is currently available at:
[https://icelandic-radio-api.fly.dev/](https://icelandic-radio-api.fly.dev/).

## Requirements

- Node.js (version 22 or newer recommended)
- npm

## Getting started

Clone or download the project, then install its dependencies:

```bash
npm install
```

Run the API in development mode with automatic restarts:

```bash
npm run dev
```

The server listens on port `8080`. Open <http://localhost:8080/> to check the root page.

To compile and run the production build:

```bash
npm run build
npm start
```

The port is currently set in `app/server.ts`; there is no environment-variable configuration yet.

## API

All endpoints use `GET`. They return JSON, except `/`, which returns a small HTML page, and `/api/stationImages/:format/:filename`, which returns a PNG image. No authentication or request body is required.

### `GET /api/stations`

Returns the station catalog as an object containing a `stations` array:

```json
{
  "stations": [
    {
      "id": 1,
      "name": "Bylgjan",
      "category": "popular",
      "frequency": 98.9,
      "isRealFm": true,
      "tags": ["pop", "rock", "news", "mainstream"],
      "stream_url": "https://ice-11.spilarinn.is/zbylgjan",
      "logo": "bylgjan.png"
    }
  ]
}
```

### `GET /api/stations/:id`

Returns one station by numeric ID, with the same fields as an item in the catalog. Unknown IDs return `404` with an error object.

### `GET /api/nowPlaying`

Returns cached now-playing metadata for stations that have been read so far:

```json
{
  "nowPlaying": [
    {
      "id": 1,
      "station_name": "Bylgjan",
      "song_name": "Example track",
      "artist": "Example artist",
      "updatetAt": "2026-12-14T12:00:00.000Z"
    }
  ]
}
```

The `song_name` and `artist` values can be `null` when the stream does not provide a readable title or artist. The timestamp field is currently spelled `updatetAt` in the API response.

At the moment, only 9 of the 26 station streams provide usable now-playing information. These streams are currently from FlashBack, Kiss FM, and Trölli. Metadata availability depends on each broadcaster's stream and may change.

### `GET /api/nowPlaying/id/:id`

Returns now-playing metadata for a station by numeric ID. Unknown IDs return `404`.

### `GET /api/nowPlaying/name/:stationName`

Returns now-playing metadata by station name; matching ignores letter case. URL-encode spaces and other reserved characters in the name. Unknown names return `404`.

The service requests ICY metadata from each station when it starts and then refreshes the in-memory cache every 15 seconds. The cache is not persisted between restarts, and a station may not appear in the response until its stream has been read successfully.

### `GET /api/stationImages`

Returns the available station logos, including each station's `id`, `name`, and `logo` filename, along with the supported image sizes and download URL pattern:

```json
{
  "info": "possible files",
  "possible formats:": "100x100; 600x600; 160x85",
  "how to get": "/api/stationImages/format/fileName",
  "files": [
    {
      "id": 1,
      "name": "Bylgjan",
      "logo": "bylgjan.png"
    }
  ]
}
```

The `files` array above is shortened for clarity. The `logo` field is also included in the station catalog and individual station responses.

### `GET /api/stationImages/:format/:filename`

Returns a station logo as a PNG image. The `format` parameter selects its dimensions in pixels: `100x100`, `600x600`, or `160x85`. All three sizes use PNG files.

Use a filename from the `logo` field. The `.png` extension is optional; the router adds it when omitted. For example, both URLs return the same logo:

```text
/api/stationImages/100x100/bylgjan.png
/api/stationImages/100x100/bylgjan
```

For the other sizes, use `/api/stationImages/600x600/bylgjan.png` or `/api/stationImages/160x85/bylgjan.png`.

If the image cannot be found or the requested size is unavailable, the endpoint returns `404` with a JSON error:

```json
{
  "imageName": "bylgjan.png",
  "format": "unsupported",
  "success": false,
  "message": "File bylgjan.png not found or provided wrong format."
}
```

Logo files are stored in `public/100x100`, `public/600x600`, and `public/160x85`. Start the server from the project root so the router can locate these directories.

## Station data and streams

The station catalog is maintained in [`app/data/stations.json`](app/data/stations.json). The API reads metadata from the third-party stream URLs listed there; availability and metadata depend on those stream providers.

Station names, logos, broadcasts, recordings, and stream services may be owned or controlled by their respective broadcasters or other rights holders. This project does not grant rights to those materials.

## License

This project is licensed under the GNU Affero General Public License, version 3 only (AGPL-3.0-only). See [`LICENSE`](LICENSE) for details. In particular, if you modify the program and let users interact with that modified version over a network, AGPL-3.0 requires you to offer those users access to the corresponding source code at no charge.

## Version history

| Version | Notes |
| --- | --- |
| `v1.1.0` | Added the station images router, a logo listing endpoint, PNG logo downloads in 100x100, 600x600, and 160x85 sizes, and the `logo` field in station data. |
| `v1.0.0` | Initial API version. |

## Author

Created by [Florian Ficek](https://github.com/Fl0rk3).

