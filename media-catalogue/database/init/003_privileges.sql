REVOKE ALL PRIVILEGES, GRANT OPTION FROM 'catalogue'@'%';
GRANT SELECT, INSERT, UPDATE, DELETE
ON `media-catalogue`.* to 'catalogue'@'%';