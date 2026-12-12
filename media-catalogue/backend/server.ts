import express, { type Express, type Request, type Response } from "express";
import { router as booksRouter } from "./routes/books";
import { router as dvdsRouter } from "./routes/dvds";
import { router as cdsRouter } from "./routes/cds";
import { router as audiobooksRouter } from "./routes/audiobooks";

const app: Express = express();
const hostname: string = "127.0.0.1";
const port: number = 3000;

app.use(express.json());

app.use(booksRouter);
app.use(dvdsRouter);
app.use(cdsRouter);
app.use(audiobooksRouter);

// Serve cover images from the local covers folder.
app.use("/catalogue/covers", express.static("../uploads/covers"));

// Catch all: always put this after the other routes.
app.use((req: Request, res: Response) => {
    res.status(404).send("404 – Not Found");
});

app.listen(port, hostname, () => {
    console.log(`Server listening on http://${hostname}:${port}/`);
});