import express, { Router, type Request, type Response } from 'express';
import path from 'path';
import stations from '../data/stations.json' with { type: "json" };

const stationImagesRouter: Router = express.Router();

stationImagesRouter.get('/', (_req: Request, _res: Response) => {
    const fileNames = stations.stations.map(({id, name, logo}) => ({
        id,
        name,
        logo,
    }));
    _res.status(200).json({
        "info": "possible files",
        "possible formats:": "100x100; 600x600; 160x85",
        "how to get": "/api/stationImages/format/fileName",
        "files": fileNames
    });
});

stationImagesRouter.get('/:format/:filename', (_req: Request, _res: Response) => {
    let imageName: string = _req.params.filename as string;
    if(imageName.slice(-4) !== '.png') {
        imageName += '.png';
    }
    let format: string = _req.params.format as string;
    const imagePath: string = path.join(process.cwd(), 'public', format, imageName);

    _res.sendFile(imagePath, (err) => {
        if (err && !_res.headersSent) {
            _res.status(404).json({
                "imageName": imageName,
                "format": format,
                "success": false,
                "message": `File ${imageName} not found or provided wrong format.`
            })
        }
    });
});

export default stationImagesRouter;