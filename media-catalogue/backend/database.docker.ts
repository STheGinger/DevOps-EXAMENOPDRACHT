import type { ConnectionOptions } from "mysql2/promise";
import { readFileSync } from "node:fs";

export const access: ConnectionOptions = {
    host: "media-catalogue-db",
    user: "catalogue",
    password: readFileSync("/run/secrets/mysql_password", "utf8").trim(),
    database: "media-catalogue"
}