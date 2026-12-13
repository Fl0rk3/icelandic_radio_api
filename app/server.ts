import app from './app.js';

const port: number = 8080;

app.listen(port, () => {
    console.log(`Working on ${port}!`);
});