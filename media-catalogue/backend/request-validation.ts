export function validCover(category: string, filename: string): boolean {
    return ["books", "dvds", "cds", "audiobooks"].includes(category) &&
        category.length + 1 + filename.length <= 255 &&
        /^[A-Za-z0-9][A-Za-z0-9._ -]*\.(jpg|jpeg|png|webp)$/i.test(filename);
}

export function validDetails(category: string, body: unknown): boolean {
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return false;
    }
    const item = body as Record<string, unknown>;

    const textFields: Record<string, number> = {
        title: 255, genre: 100, format: 50, notes: 10000,
        cover_image: 255
    };
    const numberFields: Record<string, number> = { release_year: 9999 };

    if (category === "books" || category === "audiobooks") {
        textFields.author = 255;
        textFields.publisher = 255;
        textFields.isbn = 13;
    }
    if (category !== "cds") textFields.language = 50;
    if (category === "books") numberFields.pages = 4294967295;
    if (category === "dvds" || category === "cds") textFields.barcode = 14;
    if (category === "dvds") {
        textFields.director = 255;
        textFields.studio = 255;
        numberFields.runtime_minutes = 4294967295;
        if (item.media_type != null && item.media_type !== "movie" &&
            item.media_type !== "series" && item.media_type !== "documentary" &&
            item.media_type !== "other") return false;
    }
    if (category === "cds") {
        textFields.artist = 255;
        textFields.record_label = 255;
        numberFields.track_count = 65535;
        numberFields.disc_count = 65535;
    }
    if (category === "cds" || category === "audiobooks") {
        numberFields.duration_seconds = 4294967295;
    }
    if (category === "audiobooks") {
        textFields.narrator = 255;
        numberFields.chapter_count = 65535;
        if (item.abridged != null && item.abridged !== 0 && item.abridged !== 1) {
            return false;
        }
    }

    for (const field of Object.keys(textFields)) {
        const value = item[field];
        if (value != null && (typeof value !== "string" ||
            value.length > textFields[field])) return false;
    }
    for (const field of Object.keys(numberFields)) {
        const value = item[field];
        if (value != null && (typeof value !== "number" ||
            !Number.isInteger(value) || value < 0 || value > numberFields[field])) {
            return false;
        }
    }
    if (item.cover_image != null) {
        if (typeof item.cover_image !== "string") return false;
        const parts = item.cover_image.split("/");
        if (parts.length !== 2 || parts[0] !== category ||
            !validCover(category, parts[1])) return false;
    }
    return true;
}