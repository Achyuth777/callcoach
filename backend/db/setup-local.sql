-- Local database setup. Run by setup-local.ps1 as the PostgreSQL superuser, with the variable app_password set.
-- Safe to run again: it then only changes the password of the app's user. Existing data stays.

SELECT 'CREATE ROLE callcoach LOGIN' WHERE NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'callcoach') \gexec
ALTER ROLE callcoach PASSWORD :'app_password';
SELECT 'CREATE DATABASE callcoach OWNER callcoach' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'callcoach') \gexec
