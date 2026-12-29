@echo off
chcp 65001 >nul
title Easy Market POS - Generador Instalador Windows 7/8/8.1
cd /d "%~dp0\.."

echo ========================================================
echo   EASY MARKET POS - INSTALADOR WINDOWS 7, 8 y 8.1
echo   (Utiliza Electron 22.3.27 compatible con Win7/8)
echo ========================================================
echo.

where node >nul 2>nul
if %errorlevel% neq 0 (
  echo [ERROR] Node.js no esta instalado.
  echo Compila este instalador en una PC con Windows 10/11 y Node.js 20/22 LTS (https://nodejs.org),
  echo luego copia el .exe generado a la PC con Windows 7/8.
  pause
  exit /b 1
)

echo [1/4] Instalando dependencias del proyecto...
call npm install
if %errorlevel% neq 0 goto :error

echo [2/4] Compilando aplicacion web...
call npm run build
if %errorlevel% neq 0 goto :error

echo [3/4] Instalando Electron 22.3.27 y electron-builder 24.13.3...
call npm install --no-save electron@22.3.27 electron-builder@24.13.3
if %errorlevel% neq 0 goto :error

echo [4/4] Generando instalador .EXE para Windows 7/8/8.1...
call npx electron-builder --win --config electron-builder.win7-8.json
if %errorlevel% neq 0 goto :error

echo.
echo [LISTO] Instaladores creados en la carpeta: release-win7-8
start "" "release-win7-8"
pause
exit /b 0

:error
echo.
echo [ERROR] Ocurrio un problema durante el proceso. Revisa el mensaje anterior.
pause
exit /b 1
