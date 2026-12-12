import type { ConnectionOptions } from "mysql2/promise";

export const access: ConnectionOptions = {
    host: "127.0.0.1",
    user: "catalogue",
    password: "REPLACE_WITH_LOCAL_PASSWORD",
    database: "media-catalogue"
};