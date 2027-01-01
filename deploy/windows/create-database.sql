-- Run once as a MySQL administrator. Replace the password first, and don't save the real one in this file.
CREATE DATABASE mobile_shop CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci;
CREATE USER 'shop'@'localhost' IDENTIFIED BY 'replace-with-a-long-random-password';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES, LOCK TABLES ON mobile_shop.* TO 'shop'@'localhost';
