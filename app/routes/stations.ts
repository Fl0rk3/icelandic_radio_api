import express, { type Router, type Request, type Response } from 'express';
import stations from '../data/stations.json' with { type: "json" };
import type StationData from '../types/StationDataInterface.js';

const stationsRouter: Router = express.Router();

stationsRouter.get('/', (_req: Request, _res: Response) => {
    _res.status(200).json(stations);
});

stationsRouter.get('/:id', (_req: Request, _res: Response) => {
    let id: number = parseInt(_req.params.id as string);
    let response: StationData | undefined = stations.stations.find((item: StationData) => item.id == id);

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

export default stationsRouter;