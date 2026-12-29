@echo off
chcp 65001 >nul
title Easy Market POS - Generador Instalador Windows 10/11
cd /d "%~dp0\.."

echo ========================================================
echo   EASY MARKET POS - INSTALADOR WINDOWS 10 y 11
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js no esta instalado.
  echo Descargalo desde https://nodejs.org (version LTS) y vuelve a intentar.
  pause
  exit /b 1
)

echo [1/4] Instalando dependencias del proyecto...
call npm install
if %errorlevel% neq 0 goto :error

echo [2/4] Compilando aplicacion web...
call npm run build
if %errorlevel% neq 0 goto :error

echo [3/4] Instalando Electron y Electron Builder (sin alterar package.json)...
call npm install --no-save electron electron-builder
if %errorlevel% neq 0 goto :error

echo [4/4] Generando instalador .EXE para Windows 10/11...
call npx electron-builder --win --config electron-builder.win10-11.json
if %errorlevel% neq 0 goto :error

echo.
echo [LISTO] Instaladores creados en la carpeta: release-win10-11
start "" "release-win10-11"
pause
exit /b 0

:error
echo.
echo [ERROR] Ocurrio un problema durante el proceso. Revisa el mensaje anterior.
pause
exit /b 1
