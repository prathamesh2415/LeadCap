@echo off
setlocal EnableExtensions
title RupeeRisk — Start all services

cd /d "%~dp0"

echo.
echo === RupeeRisk starting ===
echo.

set "PG_BIN="
if exist "C:\Program Files\PostgreSQL\17\bin\psql.exe" set "PG_BIN=C:\Program Files\PostgreSQL\17\bin"
if exist "C:\Program Files\PostgreSQL\16\bin\psql.exe" if not defined PG_BIN set "PG_BIN=C:\Program Files\PostgreSQL\16\bin"
if exist "C:\Program Files\PostgreSQL\15\bin\psql.exe" if not defined PG_BIN set "PG_BIN=C:\Program Files\PostgreSQL\15\bin"

for %%S in (postgresql-x64-17 postgresql-x64-16 postgresql-x64-15 postgres PostgreSQL) do (
  sc query "%%S" >nul 2>&1
  if not errorlevel 1 (
    echo Starting PostgreSQL service %%S ...
    net start "%%S" >nul 2>&1
  )
)

if defined PG_BIN (
  "%PG_BIN%\pg_isready.exe" -h localhost -p 5432 >nul 2>&1
  if errorlevel 1 (
    echo [WARN] PostgreSQL not on :5432 yet.
    echo        If install just finished, run setup-postgres.bat once.
  ) else (
    echo PostgreSQL ready on localhost:5432
  )
)

if not exist "apps\web\.env" (
  echo [ERROR] apps\web\.env missing — run setup-postgres.bat first.
  pause
  exit /b 1
)

findstr /C:"AUTH_DISABLED=1" "apps\web\.env" >nul
if not errorlevel 1 (
  echo [NOTE] AUTH_DISABLED=1 — UI works without login.
  echo        After Postgres is set up, setup-postgres.bat sets AUTH_DISABLED=0.
)

echo.
echo Prisma generate ...
call npm run db:generate -w @sepa/web
if errorlevel 1 (
  echo [ERROR] prisma generate failed.
  pause
  exit /b 1
)

REM Apply migrations only if Postgres is up
if defined PG_BIN (
  "%PG_BIN%\pg_isready.exe" -h localhost -p 5432 >nul 2>&1
  if not errorlevel 1 (
    echo Applying DB migrations if needed ...
    call npm run db:deploy -w @sepa/web
    if errorlevel 1 (
      echo [WARN] migrate deploy failed — trying db push...
      call npm run db:push -w @sepa/web
    )
  )
)

echo.
echo Starting market worker on http://localhost:8000 ...
if exist "apps\worker\.venv\Scripts\python.exe" (
  start "RupeeRisk Worker" cmd /k "cd /d \"%~dp0apps\worker\" && .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"
) else (
  echo Creating worker venv...
  pushd "apps\worker"
  python -m venv .venv
  call .\.venv\Scripts\pip.exe install -r requirements.txt
  popd
  start "RupeeRisk Worker" cmd /k "cd /d \"%~dp0apps\worker\" && .\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000"
)

echo Starting web on http://localhost:3000 ...
start "RupeeRisk Web" cmd /k "cd /d \"%~dp0\" && npm run dev -w @sepa/web"

echo.
echo ============================================================
echo  Worker  http://localhost:8000/docs
echo  Web     http://localhost:3000
echo  Health  http://localhost:3000/api/ops/health
echo ============================================================
timeout /t 4 >nul
start "" "http://localhost:3000/outlook"
endlocal
