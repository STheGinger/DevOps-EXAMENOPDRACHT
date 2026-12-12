import "./style.css";
import type { Category, CatalogueItem } from "./interfaces";

const categoryButtons: NodeListOf<HTMLButtonElement> = document.querySelectorAll(".category-button");
const collectionTitle: HTMLElement = document.querySelector("#collection-title")!;
const search: HTMLInputElement = document.querySelector("#search")!;
const workspace: HTMLFieldSetElement = document.querySelector("#workspace")!;
const form: HTMLFormElement = document.querySelector("#media-form")!;
const digitised: HTMLInputElement = document.querySelector("#digitised")!;
const itemsDiv: HTMLElement = document.querySelector("#items")!;
const count: HTMLElement = document.querySelector("#count")!;
const status: HTMLElement = document.querySelector("#status")!;
const formTitle: HTMLElement = document.querySelector("#form-title")!;
const saveButton: HTMLButtonElement = document.querySelector("#save")!;
const cancelButton: HTMLButtonElement = document.querySelector("#cancel")!;
const refreshButton: HTMLButtonElement = document.querySelector("#refresh")!;

let category: Category = "books";
let items: CatalogueItem[] = [];
let editingId: number | null = null;

function apiUrl(): string {
    return "/catalogue/api/" + category;
}

// All three element types have a .value property.
function field(id: string): HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement {
    return document.querySelector("#" + id)!;
}

function textValue(id: string): string | null {
    const value: string = field(id).value.trim();
    return value === "" ? null : value;
}

function numberValue(id: string): number | null {
    const value: string = field(id).value;
    return value === "" ? null : Number(value);
}

function setValue(id: string, value: string | number | null | undefined): void {
    field(id).value = value == null ? "" : String(value);
}

function showGroup(id: string, visible: boolean): void {
    const group: HTMLFieldSetElement = document.querySelector("#" + id)!;
    group.hidden = !visible;
    group.disabled = !visible;
}

function showFields(): void {
    showGroup("written-fields", category === "books" || category === "audiobooks");
    showGroup("language-fields", category !== "cds");
    showGroup("book-fields", category === "books");
    showGroup("barcode-fields", category === "dvds" || category === "cds");
    showGroup("dvd-fields", category === "dvds");
    showGroup("cd-fields", category === "cds");
    showGroup("duration-fields", category === "cds" || category === "audiobooks");
    showGroup("audiobook-fields", category === "audiobooks");
    if (category === "books" || category === "audiobooks") {
        field("cover_image").setAttribute("placeholder", category + "/9780261102217.jpg");
    } else {
        field("cover_image").setAttribute("placeholder", category + "/4006381333931.jpg");
    }
}

function updateMenu(): void {
    categoryButtons.forEach(button => {
        if (button.value === category) {
            button.classList.add("active");
            button.setAttribute("aria-pressed", "true");
            collectionTitle.innerText = button.innerText;
        } else {
            button.classList.remove("active");
            button.setAttribute("aria-pressed", "false");
        }
    });
}

function resetForm(): void {
    form.reset();
    editingId = null;
    formTitle.innerText = "Add item";
    saveButton.innerText = "Add item";
    cancelButton.innerText = "Clear form";
    showFields();
}
// Only accept a local filename inside the selected category folder.
function coverUrl(path: string | null | undefined): string | null {
    if (!path) {
        return null;
    }
    const parts: string[] = path.split("/");
    if (parts.length !== 2 || parts[0] !== category) {
        return null;
    }
    const filename: string = parts[1] ?? "";
    // Plain filenames; no slashes, URLs, percent escapes or executable formats.
    if (!/^[A-Za-z0-9][A-Za-z0-9._ -]*\.(jpg|jpeg|png|webp)$/i.test(filename)) {
        return null;
    }
    return "/catalogue/covers/" + category + "/" + encodeURIComponent(filename);
}

function creatorOf(item: CatalogueItem): string {
    if (category === "dvds") {
        return item.director ?? "";
    }
    if (category === "cds") {
        return item.artist ?? "";
    }
    return item.author ?? "";
}

function displayItem(item: CatalogueItem): void {
    const card = document.createElement("article");
    card.classList.add("card");

    const cover = document.createElement("div");
    cover.classList.add("cover");
    const url = coverUrl(item.cover_image);
    if (url === null) {
        cover.innerText = "No cover";
    } else {
        const image = document.createElement("img");
        image.alt = "Cover of " + item.title;
        image.addEventListener("error", () => {
            cover.innerText = "Cover not found";
        });
        cover.appendChild(image);
        image.src = url;
    }
    card.appendChild(cover);

    const title = document.createElement("h3");
    title.innerText = item.title;
    card.appendChild(title);

    const creator = document.createElement("p");
    creator.innerText = creatorOf(item) || "Unknown creator";
    card.appendChild(creator);

    const details = document.createElement("p");
    details.innerText = (item.release_year ?? "Unknown year") + " | " +
        (item.format ?? "Unknown format") + " | " + item.ownership;
    card.appendChild(details);

    const state = document.createElement("p");
    state.innerText = item.digitised === 1 ? "Digitised" : "Not digitised";
    card.appendChild(state);

    const actions = document.createElement("div");
    actions.classList.add("actions");
    const edit = document.createElement("button");
    edit.type = "button";
    edit.innerText = "Edit / details";
    edit.addEventListener("click", () => editItem(item));
    actions.appendChild(edit);

    const remove = document.createElement("button");
    remove.type = "button";
    remove.innerText = "Delete";
    remove.addEventListener("click", () => deleteItem(item));
    actions.appendChild(remove);
    card.appendChild(actions);
    itemsDiv.appendChild(card);
}

function renderItems(): void {
    itemsDiv.innerText = "";
    const term: string = search.value.trim().toLowerCase();
    let visible: number = 0;
    for (const item of items) {
        const description = (item.title + " " + creatorOf(item)).toLowerCase();
        if (description.includes(term)) {
            displayItem(item);
            visible++;
        }
    }
    count.innerText = "(" + visible + " / " + items.length + ")";
    if (visible === 0) {
        itemsDiv.innerText = "No matching items.";
    }
}

async function loadItems(prefix: string = ""): Promise<void> {
    workspace.disabled = true;
    status.innerText = prefix + "Loading catalogue...";
    items = [];
    renderItems();
    try {
        const response: Response = await fetch(apiUrl());
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        items = await response.json();
        renderItems();
        status.innerText = prefix + "Catalogue loaded.";
    } catch (error) {
        console.log(error);
        status.innerText = prefix + "Could not load catalogue. Check the backend and refresh.";
    } finally {
        workspace.disabled = false;
    }
}

function readForm(): CatalogueItem {
    const item: CatalogueItem = {
        title: field("title").value.trim(),
        release_year: numberValue("release_year"),
        genre: textValue("genre"),
        format: textValue("format"),
        ownership: field("ownership").value as "physical" | "digital" | "both",
        digitised: digitised.checked ? 1 : 0,
        notes: textValue("notes"),
        cover_image: textValue("cover_image")
    };

    if (category === "books" || category === "audiobooks") {
        item.author = textValue("author");
        item.publisher = textValue("publisher");
        item.isbn = textValue("isbn");
    }
    if (category !== "cds") {
        item.language = textValue("language");
    }
    if (category === "books") {
        item.pages = numberValue("pages");
    }
    if (category === "dvds" || category === "cds") {
        item.barcode = textValue("barcode");
    }
    if (category === "dvds") {
        item.director = textValue("director");
        item.studio = textValue("studio");
        item.media_type = textValue("media_type") as "movie" | "series" | "documentary" | "other" | null;
        item.runtime_minutes = numberValue("runtime_minutes");
    }
    if (category === "cds") {
        item.artist = textValue("artist");
        item.record_label = textValue("record_label");
        item.track_count = numberValue("track_count");
        item.disc_count = numberValue("disc_count");
    }
    if (category === "cds" || category === "audiobooks") {
        item.duration_seconds = numberValue("duration_seconds");
    }
    if (category === "audiobooks") {
        item.narrator = textValue("narrator");
        item.chapter_count = numberValue("chapter_count");
        const value = field("abridged").value;
        item.abridged = value === "" ? null : (value === "1" ? 1 : 0);
    }
    return item;
}

function editItem(item: CatalogueItem): void {
    if (item.id === undefined) {
        return;
    }
    resetForm();
    editingId = item.id;
    formTitle.innerText = "Edit: " + item.title;
    saveButton.innerText = "Save changes";
    cancelButton.innerText = "Cancel edit";
    setValue("title", item.title);
    setValue("release_year", item.release_year);
    setValue("genre", item.genre);
    setValue("format", item.format);
    setValue("ownership", item.ownership);
    digitised.checked = item.digitised === 1;
    setValue("notes", item.notes);
    setValue("cover_image", item.cover_image);
    setValue("author", item.author);
    setValue("publisher", item.publisher);
    setValue("isbn", item.isbn);
    setValue("language", item.language);
    setValue("pages", item.pages);
    setValue("barcode", item.barcode);
    setValue("director", item.director);
    setValue("studio", item.studio);
    setValue("media_type", item.media_type);
    setValue("runtime_minutes", item.runtime_minutes);
    setValue("artist", item.artist);
    setValue("record_label", item.record_label);
    setValue("track_count", item.track_count);
    setValue("disc_count", item.disc_count);
    setValue("duration_seconds", item.duration_seconds);
    setValue("narrator", item.narrator);
    setValue("chapter_count", item.chapter_count);
    setValue("abridged", item.abridged);
    field("title").focus();
}

async function saveItem(event: Event): Promise<void> {
    event.preventDefault();
    if (workspace.disabled) {
        return;
    }
    const item: CatalogueItem = readForm();
    if (item.title === "") {
        status.innerText = "Please enter a title.";
        return;
    }
    if (item.cover_image && coverUrl(item.cover_image) === null) {
        status.innerText = "Enter a relative cover path using the edition's ISBN or EAN, including the image extension.";
        return;
    }
    let url: string = apiUrl();
    let method: string = "POST";
    if (editingId !== null) {
        url += "/" + editingId;
        method = "PUT";
    }
    workspace.disabled = true;
    try {
        const response: Response = await fetch(url, {
            method: method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(item)
        });
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        resetForm();
        await loadItems("Item saved. ");
    } catch (error) {
        console.log(error);
        status.innerText = "Could not confirm save. Refresh and check before retrying.";
    } finally {
        workspace.disabled = false;
    }
}

async function deleteItem(item: CatalogueItem): Promise<void> {
    if (workspace.disabled || item.id === undefined) {
        return;
    }
    if (!confirm("Delete " + item.title + " from the catalogue?")) {
        return;
    }
    workspace.disabled = true;
    try {
        const response: Response = await fetch(apiUrl() + "/" + item.id, {
            method: "DELETE"
        });
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        if (editingId === item.id) {
            resetForm();
        }
        await loadItems("Item deleted. ");
    } catch (error) {
        console.log(error);
        status.innerText = "Could not confirm deletion. Refresh and check before retrying.";
    } finally {
        workspace.disabled = false;
    }
}

categoryButtons.forEach(button => {
    button.addEventListener("click", () => {
        if (workspace.disabled || button.value === category) {
            return;
        }
        category = button.value as Category;
        search.value = "";
        updateMenu();
        resetForm();
        loadItems();
    });
});
search.addEventListener("input", renderItems);
refreshButton.addEventListener("click", () => loadItems());
cancelButton.addEventListener("click", resetForm);
form.addEventListener("submit", saveItem);

updateMenu();
resetForm();
loadItems();