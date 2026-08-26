@echo off
title RupeeRisk — refresh today's market data
echo Pulling latest NSE session into the worker. Keep the worker window open.
echo This can take several minutes.
echo.
curl -X POST "http://localhost:8000/jobs/refresh-today"
echo.
pause
