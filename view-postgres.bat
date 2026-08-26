@echo off
setlocal EnableExtensions
title RupeeRisk — View PostgreSQL data

cd /d "%~dp0"

echo.
echo Prisma Studio opens a browser at http://localhost:5555
echo You will see users, subscriptions, payments, paper trades.
echo Market tables (stocks, price_bars) are in the same database —
echo use pgAdmin or:  npm run db:studio -w @sepa/web
echo.
call npm run db:studio -w @sepa/web
endlocal
