CREATE TABLE IF NOT EXISTS books (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    author VARCHAR(255),
    publisher VARCHAR(255),
    isbn VARCHAR(13),
    release_year SMALLINT UNSIGNED,
    genre VARCHAR(100),
    language VARCHAR(50),
    pages INT UNSIGNED,
    format VARCHAR(50),
    ownership ENUM('physical', 'digital', 'both') NOT NULL,
    digitised BOOLEAN NOT NULL DEFAULT FALSE,
    cover_image VARCHAR(255) DEFAULT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dvds (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    director VARCHAR(255),
    studio VARCHAR(255),
    barcode VARCHAR(14),
    release_year SMALLINT UNSIGNED,
    genre VARCHAR(100),
    language VARCHAR(50),
    runtime_minutes INT UNSIGNED,
    media_type ENUM('movie', 'series', 'documentary', 'other'),
    format VARCHAR(50),
    ownership ENUM('physical', 'digital', 'both') NOT NULL,
    digitised BOOLEAN NOT NULL DEFAULT FALSE,
    cover_image VARCHAR(255) DEFAULT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS cds (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    artist VARCHAR(255),
    record_label VARCHAR(255),
    barcode VARCHAR(14),
    release_year SMALLINT UNSIGNED,
    genre VARCHAR(100),
    track_count SMALLINT UNSIGNED,
    disc_count SMALLINT UNSIGNED DEFAULT 1,
    duration_seconds INT UNSIGNED,
    format VARCHAR(50),
    ownership ENUM('physical', 'digital', 'both') NOT NULL,
    digitised BOOLEAN NOT NULL DEFAULT FALSE,
    cover_image VARCHAR(255) DEFAULT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS audiobooks (
    id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(255) NOT NULL,
    author VARCHAR(255),
    narrator VARCHAR(255),
    publisher VARCHAR(255),
    isbn VARCHAR(13),
    release_year SMALLINT UNSIGNED,
    genre VARCHAR(100),
    language VARCHAR(50),
    duration_seconds INT UNSIGNED,
    chapter_count SMALLINT UNSIGNED,
    abridged BOOLEAN DEFAULT NULL,
    format VARCHAR(50),
    ownership ENUM('physical', 'digital', 'both') NOT NULL,
    digitised BOOLEAN NOT NULL DEFAULT FALSE,
    cover_image VARCHAR(255) DEFAULT NULL,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ON UPDATE CURRENT_TIMESTAMP
);

USE `media-catalogue`;

SHOW TABLES;