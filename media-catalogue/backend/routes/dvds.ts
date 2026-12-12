import express, { type Router, type Request, type Response } from "express";
import mysql, { type Connection, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";
import { access } from "../database";
import type { Dvd } from "../interfaces";
import { validMedia, validId } from "../validation";

export const router: Router = express.Router();

// GET all dvds
router.get("/catalogue/api/dvds", async (req: Request, res: Response) => {
    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.query<RowDataPacket[]>(
            "SELECT * FROM dvds ORDER BY title"
        );
        res.status(200).json(result);
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Database error" });
    } finally {
        if (conn !== undefined) {
            await conn.end();
        }
    }
});

// GET one item
router.get("/catalogue/api/dvds/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<RowDataPacket[]>(
            "SELECT * FROM dvds WHERE id = ?", [id]
        );
        if (result.length === 0) {
            res.status(404).json({ error: "Item not found" });
        } else {
            res.status(200).json(result[0]);
        }
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Database error" });
    } finally {
        if (conn !== undefined) {
            await conn.end();
        }
    }
});

// POST: add an item
router.post("/catalogue/api/dvds", async (req: Request, res: Response) => {
    const dvd: Dvd = req.body;
    if (!validMedia(dvd)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `INSERT INTO dvds (
            title, director, studio, barcode, release_year,
            genre, language, runtime_minutes, media_type, format,
            ownership, digitised, notes, cover_image
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                dvd.title.trim(),
                dvd.director ?? null,
                dvd.studio ?? null,
                dvd.barcode ?? null,
                dvd.release_year ?? null,
                dvd.genre ?? null,
                dvd.language ?? null,
                dvd.runtime_minutes ?? null,
                dvd.media_type ?? null,
                dvd.format ?? null,
                dvd.ownership,
                dvd.digitised ?? 0,
                dvd.notes ?? null,
                dvd.cover_image ?? null
            ]
        );
        res.status(201).json({ id: result.insertId });
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Database error" });
    } finally {
        if (conn !== undefined) {
            await conn.end();
        }
    }
});

// PUT: replace the metadata of an item
router.put("/catalogue/api/dvds/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    const dvd: Dvd = req.body;
    if (!validMedia(dvd)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `UPDATE dvds SET
            title = ?, director = ?, studio = ?, barcode = ?, release_year = ?,
            genre = ?, language = ?, runtime_minutes = ?, media_type = ?, format = ?,
            ownership = ?, digitised = ?, notes = ?, cover_image = ?
            WHERE id = ?`,
            [
                dvd.title.trim(),
                dvd.director ?? null,
                dvd.studio ?? null,
                dvd.barcode ?? null,
                dvd.release_year ?? null,
                dvd.genre ?? null,
                dvd.language ?? null,
                dvd.runtime_minutes ?? null,
                dvd.media_type ?? null,
                dvd.format ?? null,
                dvd.ownership,
                dvd.digitised ?? 0,
                dvd.notes ?? null,
                dvd.cover_image ?? null,
                id
            ]
        );
        if (result.affectedRows === 0) {
            res.status(404).json({ error: "Item not found" });
        } else {
            res.status(200).json({ id: id });
        }
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Database error" });
    } finally {
        if (conn !== undefined) {
            await conn.end();
        }
    }
});

// DELETE: remove an item
router.delete("/catalogue/api/dvds/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            "DELETE FROM dvds WHERE id = ?", [id]
        );
        if (result.affectedRows === 0) {
            res.status(404).json({ error: "Item not found" });
        } else {
            res.status(204).end();
        }
    } catch (error) {
        console.log(error);
        res.status(500).json({ error: "Database error" });
    } finally {
        if (conn !== undefined) {
            await conn.end();
        }
    }
});