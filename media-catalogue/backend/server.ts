import express, { type Express, type Request, type Response, type NextFunction } from "express";
import { resolve } from "node:path";
import { router as booksRouter } from "./routes/books";
import { router as dvdsRouter } from "./routes/dvds";
import { router as cdsRouter } from "./routes/cds";
import { router as audiobooksRouter } from "./routes/audiobooks";
import { validCover, validDetails } from "./request-validation";

const app: Express = express();
const production: boolean = process.env.NODE_ENV === "production";
const hostname: string = production ? "0.0.0.0" : "127.0.0.1";
const port: number = 3000;
const origin = process.env.CATALOGUE_ORIGIN;

if (production && !origin) {
    throw new Error("CATALOGUE_ORIGIN is missing");
}

app.disable("x-powered-by");

app.use((req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "no-store");
    if (production) {
        res.setHeader("Content-Security-Policy",
            "default-src 'self'; object-src 'none'; base-uri 'none'; " +
            "frame-ancestors 'none'; form-action 'self'; img-src 'self' data:");
    }
    if (production && !["GET", "HEAD", "OPTIONS"].includes(req.method) &&
        req.get("Origin") !== origin) {
        res.status(403).json({ error: "Invalid origin" });
        return;
    }
    if (["POST", "PUT"].includes(req.method) && !req.is("application/json")) {
        res.status(415).json({ error: "JSON required" });
        return;
    }
    next();
});

app.use(express.json({ limit: "64kb" }));

app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === "POST" || req.method === "PUT") {
        const match = /^\/catalogue\/api\/(books|dvds|cds|audiobooks)(?:\/\d+)?\/?$/i.exec(req.path);
        if (!match) {
            res.status(404).json({ error: "Not found" });
            return;
        }
        if (!validDetails(match[1].toLowerCase(), req.body)) {
            res.status(400).json({ error: "Invalid media details" });
            return;
        }
    }
    next();
});

app.use(booksRouter);
app.use(dvdsRouter);
app.use(cdsRouter);
app.use(audiobooksRouter);

// Only serve the supported cover categories and image filenames.
app.get("/catalogue/covers/:category/:filename", (req: Request, res: Response) => {
    const category = String(req.params.category);
    const filename = String(req.params.filename);
    if (!validCover(category, filename)) {
        res.status(404).end();
        return;
    }
    res.sendFile(category + "/" + filename, {
        root: resolve("../uploads/covers"),
        dotfiles: "deny"
    });
});

// Redirect only the exact path without a trailing slash.
app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.path === "/catalogue" && ["GET", "HEAD"].includes(req.method)) {
        res.redirect(308, "/catalogue/");
        return;
    }
    next();
});

// Serve the frontend produced by npm run build.
app.use("/catalogue/", express.static("../frontend/dist"));

app.use((req: Request, res: Response) => {
    res.status(404).send("404 – Not Found");
});

app.listen(port, hostname, () => {
    console.log(`Server listening on http://${hostname}:${port}/`);
});