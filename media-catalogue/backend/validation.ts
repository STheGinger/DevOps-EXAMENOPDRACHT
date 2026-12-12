import type { Book, Dvd, Cd, Audiobook } from "./interfaces";

export function validMedia(item: Book | Dvd | Cd | Audiobook): boolean {
    if (!item || typeof item.title !== "string") {
        return false;
    }

    if (item.title.trim() === "" || item.title.length > 255) {
        return false;
    }

    if (item.ownership !== "physical" &&
        item.ownership !== "digital" &&
        item.ownership !== "both") {
        return false;
    }

    if (item.digitised !== undefined &&
        item.digitised !== 0 && item.digitised !== 1) {
        return false;
    }

    return true;
}

export function validId(id: number): boolean {
    return Number.isInteger(id) && id > 0 && id <= 4294967295;
}