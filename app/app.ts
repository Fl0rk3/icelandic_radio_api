import express, { type Express, type Request, type Response } from 'express';
import stationsRouter from './routes/stations.js';
import nowPlayingRouter from './routes/nowPlaying.js';
import stationImagesRouter from './routes/stationImages.js';

const app: Express = express();

app.get('/', (_req: Request, _res: Response) => {
    _res.send("<h1>Icelandic Radio API</h1>")
});

app.use('/api/stations', stationsRouter);

app.use('/api/nowPlaying', nowPlayingRouter);

app.use('/api/stationImages', stationImagesRouter);

export default app;