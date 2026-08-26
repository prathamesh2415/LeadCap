-- Optional bootstrap when applying SQL by hand (pgAdmin / psql).
-- Prefer: setup-postgres.bat  OR  npm run db:deploy -w @sepa/web
--
-- 1) Connect as superuser (postgres)
-- 2) Run this file
-- 3) Then: npm run db:seed -w @sepa/web

DO $$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'leadcap') THEN
    CREATE ROLE leadcap LOGIN PASSWORD 'leadcap_local_change_me';
  END IF;
END
$$;

SELECT 'CREATE DATABASE leadcap OWNER leadcap'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'leadcap')\gexec

\connect leadcap

GRANT ALL ON SCHEMA public TO leadcap;
ALTER SCHEMA public OWNER TO leadcap;
