import express, { type Router, type Request, type Response } from "express";
import mysql, { type Connection, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";
import { access } from "../database";
import type { Cd } from "../interfaces";
import { validMedia, validId } from "../validation";

export const router: Router = express.Router();

// GET all cds
router.get("/catalogue/api/cds", async (req: Request, res: Response) => {
    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.query<RowDataPacket[]>(
            "SELECT * FROM cds ORDER BY title"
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
router.get("/catalogue/api/cds/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<RowDataPacket[]>(
            "SELECT * FROM cds WHERE id = ?", [id]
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
router.post("/catalogue/api/cds", async (req: Request, res: Response) => {
    const cd: Cd = req.body;
    if (!validMedia(cd)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `INSERT INTO cds (
            title, artist, record_label, barcode, release_year,
            genre, track_count, disc_count, duration_seconds, format,
            ownership, digitised, notes, cover_image
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                cd.title.trim(),
                cd.artist ?? null,
                cd.record_label ?? null,
                cd.barcode ?? null,
                cd.release_year ?? null,
                cd.genre ?? null,
                cd.track_count ?? null,
                cd.disc_count === undefined ? 1 : cd.disc_count,
                cd.duration_seconds ?? null,
                cd.format ?? null,
                cd.ownership,
                cd.digitised ?? 0,
                cd.notes ?? null,
                cd.cover_image ?? null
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
router.put("/catalogue/api/cds/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    const cd: Cd = req.body;
    if (!validMedia(cd)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `UPDATE cds SET
            title = ?, artist = ?, record_label = ?, barcode = ?, release_year = ?,
            genre = ?, track_count = ?, disc_count = ?, duration_seconds = ?, format = ?,
            ownership = ?, digitised = ?, notes = ?, cover_image = ?
            WHERE id = ?`,
            [
                cd.title.trim(),
                cd.artist ?? null,
                cd.record_label ?? null,
                cd.barcode ?? null,
                cd.release_year ?? null,
                cd.genre ?? null,
                cd.track_count ?? null,
                cd.disc_count === undefined ? 1 : cd.disc_count,
                cd.duration_seconds ?? null,
                cd.format ?? null,
                cd.ownership,
                cd.digitised ?? 0,
                cd.notes ?? null,
                cd.cover_image ?? null,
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
router.delete("/catalogue/api/cds/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            "DELETE FROM cds WHERE id = ?", [id]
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