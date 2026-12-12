import express, { type Router, type Request, type Response } from "express";
import mysql, { type Connection, type RowDataPacket, type ResultSetHeader } from "mysql2/promise";
import { access } from "../database";
import type { Book } from "../interfaces";
import { validMedia, validId } from "../validation";

export const router: Router = express.Router();

// GET all books
router.get("/catalogue/api/books", async (req: Request, res: Response) => {
    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.query<RowDataPacket[]>(
            "SELECT * FROM books ORDER BY title"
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
router.get("/catalogue/api/books/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<RowDataPacket[]>(
            "SELECT * FROM books WHERE id = ?", [id]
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
router.post("/catalogue/api/books", async (req: Request, res: Response) => {
    const book: Book = req.body;
    if (!validMedia(book)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `INSERT INTO books (
            title, author, publisher, isbn, release_year,
            genre, language, pages, format, ownership,
            digitised, notes, cover_image
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                book.title.trim(),
                book.author ?? null,
                book.publisher ?? null,
                book.isbn ?? null,
                book.release_year ?? null,
                book.genre ?? null,
                book.language ?? null,
                book.pages ?? null,
                book.format ?? null,
                book.ownership,
                book.digitised ?? 0,
                book.notes ?? null,
                book.cover_image ?? null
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
router.put("/catalogue/api/books/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    const book: Book = req.body;
    if (!validMedia(book)) {
        res.status(400).json({ error: "Invalid title, ownership or digitised value" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            `UPDATE books SET
            title = ?, author = ?, publisher = ?, isbn = ?, release_year = ?,
            genre = ?, language = ?, pages = ?, format = ?, ownership = ?,
            digitised = ?, notes = ?, cover_image = ?
            WHERE id = ?`,
            [
                book.title.trim(),
                book.author ?? null,
                book.publisher ?? null,
                book.isbn ?? null,
                book.release_year ?? null,
                book.genre ?? null,
                book.language ?? null,
                book.pages ?? null,
                book.format ?? null,
                book.ownership,
                book.digitised ?? 0,
                book.notes ?? null,
                book.cover_image ?? null,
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
router.delete("/catalogue/api/books/:id", async (req: Request, res: Response) => {
    const id: number = Number(req.params.id);
    if (!validId(id)) {
        res.status(400).json({ error: "Invalid ID" });
        return;
    }

    let conn: Connection | undefined;
    try {
        conn = await mysql.createConnection(access);
        const [result] = await conn.execute<ResultSetHeader>(
            "DELETE FROM books WHERE id = ?", [id]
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