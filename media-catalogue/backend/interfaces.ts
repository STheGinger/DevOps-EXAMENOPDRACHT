export interface Book {
    id?: number;
    title: string;
    author?: string | null;
    publisher?: string | null;
    isbn?: string | null;
    release_year?: number | null;
    genre?: string | null;
    language?: string | null;
    pages?: number | null;
    format?: string | null;
    ownership: "physical" | "digital" | "both";
    digitised?: 0 | 1;
    notes?: string | null;
    cover_image?: string | null;
    created_at?: Date;
    updated_at?: Date;
}

export interface Dvd {
    id?: number;
    title: string;
    director?: string | null;
    studio?: string | null;
    barcode?: string | null;
    release_year?: number | null;
    genre?: string | null;
    language?: string | null;
    runtime_minutes?: number | null;
    media_type?: "movie" | "series" | "documentary" | "other" | null;
    format?: string | null;
    ownership: "physical" | "digital" | "both";
    digitised?: 0 | 1;
    notes?: string | null;
    cover_image?: string | null;
    created_at?: Date;
    updated_at?: Date;
}

export interface Cd {
    id?: number;
    title: string;
    artist?: string | null;
    record_label?: string | null;
    barcode?: string | null;
    release_year?: number | null;
    genre?: string | null;
    track_count?: number | null;
    disc_count?: number | null;
    duration_seconds?: number | null;
    format?: string | null;
    ownership: "physical" | "digital" | "both";
    digitised?: 0 | 1;
    notes?: string | null;
    cover_image?: string | null;
    created_at?: Date;
    updated_at?: Date;
}

export interface Audiobook {
    id?: number;
    title: string;
    author?: string | null;
    narrator?: string | null;
    publisher?: string | null;
    isbn?: string | null;
    release_year?: number | null;
    genre?: string | null;
    language?: string | null;
    duration_seconds?: number | null;
    chapter_count?: number | null;
    abridged?: 0 | 1 | null;
    format?: string | null;
    ownership: "physical" | "digital" | "both";
    digitised?: 0 | 1;
    notes?: string | null;
    cover_image?: string | null;
    created_at?: Date;
    updated_at?: Date;
}