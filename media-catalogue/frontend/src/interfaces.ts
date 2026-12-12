// These are the four API categories, not SQL table names supplied by a user.
export type Category = "books" | "dvds" | "cds" | "audiobooks";

// One frontend interface for the shared form and cards.
// Fields that are not relevant to a category are omitted from its JSON.
export interface CatalogueItem {
    id?: number;
    title: string;
    release_year?: number | null;
    genre?: string | null;
    format?: string | null;
    ownership: "physical" | "digital" | "both";
    digitised?: 0 | 1;
    notes?: string | null;
    cover_image?: string | null;
    author?: string | null;
    publisher?: string | null;
    isbn?: string | null;
    language?: string | null;
    pages?: number | null;
    barcode?: string | null;
    director?: string | null;
    studio?: string | null;
    media_type?: "movie" | "series" | "documentary" | "other" | null;
    runtime_minutes?: number | null;
    artist?: string | null;
    record_label?: string | null;
    track_count?: number | null;
    disc_count?: number | null;
    duration_seconds?: number | null;
    narrator?: string | null;
    chapter_count?: number | null;
    abridged?: 0 | 1 | null;
    created_at?: string;
    updated_at?: string;
}