-- Runs once, when the server starts with an empty volume. The tests use this database, so they
-- never touch the data of the database `engram`.
CREATE DATABASE engram_test OWNER engram;
