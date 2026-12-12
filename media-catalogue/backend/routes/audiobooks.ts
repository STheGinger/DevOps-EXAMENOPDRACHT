import express, { type Router, type Request, type Response } from "express";
import mysql, { type Connection, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";
import { access } from "../database";
import type { Audiobook } from "../interfaces";
import { validMedia, validId } from "../validation";

export const router: Router = express.Router();

// GET all audiobooks
router.get("/catalogue/api/audiobooks", async (req: Request, res: Response) => {
    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.query<RowDataPacket[]>(
            "SELECT * FROM audiobooks ORDER BY title"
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
router.get("/catalogue/api/audiobooks/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<RowDataPacket[]>(
            "SELECT * FROM audiobooks WHERE id = ?", [id]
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
router.post("/catalogue/api/audiobooks", async (req: Request, res: Response) => {
    const audiobook: Audiobook = req.body;
    if (!validMedia(audiobook)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `INSERT INTO audiobooks (
            title, author, narrator, publisher, isbn,
            release_year, genre, language, duration_seconds, chapter_count,
            abridged, format, ownership, digitised, notes,
            cover_image
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                audiobook.title.trim(),
                audiobook.author ?? null,
                audiobook.narrator ?? null,
                audiobook.publisher ?? null,
                audiobook.isbn ?? null,
                audiobook.release_year ?? null,
                audiobook.genre ?? null,
                audiobook.language ?? null,
                audiobook.duration_seconds ?? null,
                audiobook.chapter_count ?? null,
                audiobook.abridged ?? null,
                audiobook.format ?? null,
                audiobook.ownership,
                audiobook.digitised ?? 0,
                audiobook.notes ?? null,
                audiobook.cover_image ?? null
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
router.put("/catalogue/api/audiobooks/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    const audiobook: Audiobook = req.body;
    if (!validMedia(audiobook)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `UPDATE audiobooks SET
            title = ?, author = ?, narrator = ?, publisher = ?, isbn = ?,
            release_year = ?, genre = ?, language = ?, duration_seconds = ?, chapter_count = ?,
            abridged = ?, format = ?, ownership = ?, digitised = ?, notes = ?,
            cover_image = ?
            WHERE id = ?`,
            [
                audiobook.title.trim(),
                audiobook.author ?? null,
                audiobook.narrator ?? null,
                audiobook.publisher ?? null,
                audiobook.isbn ?? null,
                audiobook.release_year ?? null,
                audiobook.genre ?? null,
                audiobook.language ?? null,
                audiobook.duration_seconds ?? null,
                audiobook.chapter_count ?? null,
                audiobook.abridged ?? null,
                audiobook.format ?? null,
                audiobook.ownership,
                audiobook.digitised ?? 0,
                audiobook.notes ?? null,
                audiobook.cover_image ?? null,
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
router.delete("/catalogue/api/audiobooks/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            "DELETE FROM audiobooks WHERE id = ?", [id]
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