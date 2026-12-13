import express, { type Router, type Request, type Response, raw } from 'express';
import stations from '../data/stations.json' with { type: "json" };
import https from 'https';
import { parseIcyResponse } from '@music-metadata/icy';
import type StationData from '../types/StationDataInterface.js';
import type NowPlayingData from '../types/NowPlayingDataInteraface.js';
import type FetchPlayingData from '../types/FetchPlayingDataInterface.js';

const nowPlayingRouter: Router = express.Router();

let StorageNowPlaying = new Map<number, NowPlayingData>();

function fetchIcyData(streamUrl: string): Promise<string |null> {
    return new Promise((resolve) => {
        const req = https.get(
            streamUrl, 
            {
                headers: {
                    "Icy-MetaData": "1",
                    "User-Agent": "IcelandicRadioApiV1"
                },
            },
            (_res) => {
                const metaIntHeader = _res.headers['icy-metaint'];
                if (!metaIntHeader) {
                    req.destroy();
                    return resolve(null);
                }

                const metaInt = parseInt(Array.isArray(metaIntHeader) ? metaIntHeader[0]  : metaIntHeader, 10);
                let thisAudioBytesRead = 0;
                let reaminingBytes = 0;
                let dataLength = 0;
                let dataBuffer = Buffer.alloc(0);


                _res.on('data', (chunk: Buffer) => {
                    let recived = 0;

                    while (recived < chunk.length) {
                        if (dataLength === 0) {
                            reaminingBytes = metaInt - thisAudioBytesRead;

                            if (chunk.length - recived < reaminingBytes) {
                                thisAudioBytesRead += chunk.length - recived;
                                break;
                            } else {
                                recived += reaminingBytes;
                                thisAudioBytesRead = 0;

                                if (recived < chunk.length) {
                                    dataLength = chunk[recived] * 16;
                                    recived += 1;
                                    if (dataLength === 0) continue;
                                }
                            }
                        }

                        if (dataLength > 0) {
                            const needed = dataLength - dataBuffer.length;
                            const available = chunk.length - recived;
                            const toCopy = Math.min(needed, available);

                            dataBuffer = Buffer.concat([dataBuffer, chunk.subarray(recived, recived + toCopy)]);
                            recived += toCopy;
                            
                            if (dataBuffer.length == dataLength) {
                                const rawBuffor = dataBuffer.toString('utf8').replace(/\0/g, '');
                                const rawData = rawBuffor.match(/StreamTitle='(.*?)';/);
                                req.destroy();
                                const title = rawData ? rawData[1].trim() : null;
                                return resolve(title && title.length > 0 ? title : null);
                            }
                        }
                    }
                });

                _res.on('error', () => { 
                    req.destroy(); 
                    resolve(null);
                });
            
            }
        );

        req.on('error', () => {
            resolve(null);
        });

        req.setTimeout(5000, () => { 
            req.destroy(); 
            resolve(null);
        });
    });
};

function getNameAndArtist(rawTitle: string | null): FetchPlayingData{
    if (!rawTitle) return {'title': null, 'artist': null};
    if (!rawTitle.includes(' - ')) return {'title': rawTitle, 'artist': null};

    const [artist, ...rest] = rawTitle.split(' - ');

    return {
        title: rest.join(' - ').trim() || null,
        artist: artist.trim() || null
    }
}

let isUpdating = false;


async function getNowPlayingData() {
    if (isUpdating) return;
    isUpdating = true;

    try {
        await Promise.allSettled(
            stations.stations.map(async (station) => {
                const rawTitle = await fetchIcyData(station.stream_url);
                const { title, artist } : FetchPlayingData = getNameAndArtist(rawTitle);

                const previous = StorageNowPlaying.get(station.id);
                if (rawTitle === null && previous?.song_name) {
                    return;
                }

                StorageNowPlaying.set(station.id, {
                    id: station.id,
                    station_name: station.name,
                    song_name: title,
                    artist: artist,
                    updatetAt: new Date().toISOString()
                });
            })
        );
    } finally {
        isUpdating = false;
    }
};

getNowPlayingData();
setInterval(() => {
    getNowPlayingData();
}, 15000);

nowPlayingRouter.get('/', (_req: Request, _res: Response) => {
    _res.status(200).json({
        nowPlaying: Array.from(StorageNowPlaying.values()).sort((a, b) => a.id - b.id)
    });
});

nowPlayingRouter.get('/id/:id', (_req: Request, _res: Response) => {
    let id: number = parseInt(_req.params.id as string);
    let response: NowPlayingData | undefined = StorageNowPlaying.get(id);

    if (response === undefined) {
        _res.status(404).json({
            "id": id,
            "success": false,
            "message": `Id ${id} not found.`
        });
    } else {
        _res.status(200).json(response);
    }
});

nowPlayingRouter.get('/name/:stationName', (_req: Request, _res: Response) => {
    let stationName: string = _req.params.stationName as string;
    let response: NowPlayingData | undefined = (Array.from(StorageNowPlaying.values()).sort((a, b) => a.id - b.id)).find((item: NowPlayingData) => item.station_name.toLowerCase() === stationName.toLowerCase());

    if (response === undefined) {
        _res.status(404).json({
            "station_name": stationName,
            "success": false,
            "message": `Station name: ${stationName} not found.`
        });
    } else {
        _res.status(200).json(response);
    }
});

export default nowPlayingRouter;