@echo off
setlocal EnableExtensions EnableDelayedExpansion
title RupeeRisk — Setup PostgreSQL

REM ============================================================
REM  Run AFTER PostgreSQL install finishes.
REM  Creates DB + applies schema migration + seeds admin.
REM ============================================================

cd /d "%~dp0"

set "PG_BIN="
if exist "C:\Program Files\PostgreSQL\17\bin\psql.exe" set "PG_BIN=C:\Program Files\PostgreSQL\17\bin"
if exist "C:\Program Files\PostgreSQL\16\bin\psql.exe" if not defined PG_BIN set "PG_BIN=C:\Program Files\PostgreSQL\16\bin"
if exist "C:\Program Files\PostgreSQL\15\bin\psql.exe" if not defined PG_BIN set "PG_BIN=C:\Program Files\PostgreSQL\15\bin"

if not defined PG_BIN (
  echo [ERROR] PostgreSQL not found yet under "C:\Program Files\PostgreSQL".
  echo Finish the installer, then re-run this script.
  pause
  exit /b 1
)

set "PATH=%PG_BIN%;%PATH%"
echo Using: %PG_BIN%
echo.

for %%S in (postgresql-x64-17 postgresql-x64-16 postgresql-x64-15 postgres PostgreSQL) do (
  sc query "%%S" >nul 2>&1
  if not errorlevel 1 (
    echo Starting service %%S ...
    net start "%%S" >nul 2>&1
  )
)

echo Waiting for PostgreSQL on localhost:5432 ...
set /a TRIES=0
:wait_pg
"%PG_BIN%\pg_isready.exe" -h localhost -p 5432 >nul 2>&1
if not errorlevel 1 goto pg_ready
set /a TRIES+=1
if %TRIES% GEQ 30 (
  echo [ERROR] Postgres still not ready after ~60s.
  echo Open services.msc and start the postgresql service, then retry.
  pause
  exit /b 1
)
timeout /t 2 /nobreak >nul
goto wait_pg

:pg_ready
echo PostgreSQL is accepting connections.
echo.
echo Enter the PostgreSQL superuser credentials from your install.
echo ^(Usually username = postgres^)
echo.
set /p PGUSER=PostgreSQL username [postgres]: 
if "%PGUSER%"=="" set "PGUSER=postgres"
set /p PGPASSWORD=PostgreSQL password: 
if "%PGPASSWORD%"=="" (
  echo [ERROR] Password is required.
  pause
  exit /b 1
)

set "DB_NAME=leadcap"
set "DB_USER=leadcap"
set "DB_PASS=leadcap_local_change_me"
set "PGPASSWORD=%PGPASSWORD%"

echo.
echo Checking login as %PGUSER% ...
"%PG_BIN%\psql.exe" -h localhost -p 5432 -U %PGUSER% -d postgres -v ON_ERROR_STOP=1 -c "SELECT version();" >nul
if errorlevel 1 (
  echo [ERROR] Cannot connect as %PGUSER%. Wrong password or service not ready.
  pause
  exit /b 1
)

echo Creating role + database if missing ...
(
  echo DO $$
  echo BEGIN
  echo   IF NOT EXISTS ^(SELECT FROM pg_roles WHERE rolname = '%DB_USER%'^) THEN
  echo     CREATE ROLE %DB_USER% LOGIN PASSWORD '%DB_PASS%';
  echo   ELSE
  echo     ALTER ROLE %DB_USER% WITH LOGIN PASSWORD '%DB_PASS%';
  echo   END IF;
  echo END
  echo $$;
) > "%TEMP%\leadcap_role.sql"

"%PG_BIN%\psql.exe" -h localhost -p 5432 -U %PGUSER% -d postgres -v ON_ERROR_STOP=1 -f "%TEMP%\leadcap_role.sql"
if errorlevel 1 (
  echo [ERROR] Failed creating role.
  pause
  exit /b 1
)

"%PG_BIN%\psql.exe" -h localhost -p 5432 -U %PGUSER% -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='%DB_NAME%'" > "%TEMP%\leadcap_db_exists.txt"
set /p DB_EXISTS=<"%TEMP%\leadcap_db_exists.txt"
if not "%DB_EXISTS%"=="1" (
  "%PG_BIN%\psql.exe" -h localhost -p 5432 -U %PGUSER% -d postgres -v ON_ERROR_STOP=1 -c "CREATE DATABASE %DB_NAME% OWNER %DB_USER%;"
  if errorlevel 1 (
    echo [ERROR] Failed creating database.
    pause
    exit /b 1
  )
)

"%PG_BIN%\psql.exe" -h localhost -p 5432 -U %PGUSER% -d %DB_NAME% -v ON_ERROR_STOP=1 -c "GRANT ALL ON SCHEMA public TO %DB_USER%; ALTER SCHEMA public OWNER TO %DB_USER%;"

set "DATABASE_URL=postgresql://%DB_USER%:%DB_PASS%@localhost:5432/%DB_NAME%?schema=public"

echo.
echo Writing apps\web\.env ...
(
  echo WORKER_API_URL=http://localhost:8000
  echo DATABASE_URL=%DATABASE_URL%
  echo AUTH_SECRET=local-dev-sepa-auth-secret-change-in-prod-48b
  echo AUTH_DISABLED=0
  echo DEV_FAKE_PAYMENTS=1
) > "apps\web\.env"

(
  echo WORKER_API_URL=http://localhost:8000
) > "apps\web\.env.local"

echo.
echo Generating Prisma client + applying migration + seeding admin ...
call npm install -w @sepa/web
call npm run db:generate -w @sepa/web
call npm run db:deploy -w @sepa/web
if errorlevel 1 (
  echo [WARN] migrate deploy failed — trying db push fallback...
  call npm run db:push -w @sepa/web
  if errorlevel 1 (
    echo [ERROR] Could not apply schema.
    pause
    exit /b 1
  )
)
call npm run db:seed -w @sepa/web

echo.
echo ============================================================
echo  RupeeRisk database is READY
echo.
echo  Tables: User, Subscription, Payment, AuditLog,
echo          LoginAttempt, SystemEvent, IpBinding,
echo          PaperAccount, PaperTrade
echo.
echo  Admin login:
echo    username: admin
echo    password: LeadCapAdmin!99
echo.
echo  Next: double-click start-leadcap.bat
echo ============================================================
pause
endlocal
