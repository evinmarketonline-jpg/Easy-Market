@echo off
setlocal
chcp 65001 >nul
title Easy Market POS - Generador Instalador Windows 10 y 11
cd /d "%~dp0.."

echo ========================================================
echo   EASY MARKET POS - INSTALADOR WINDOWS 10 y 11 - 64 bits
echo ========================================================
echo.

if not exist "package.json" goto :missing_project

where node >nul 2>nul
if errorlevel 1 goto :missing_node

where npm >nul 2>nul
if errorlevel 1 goto :missing_node

node -e "process.exit(parseInt(process.versions.node.split('.')[0],10) < 20 ? 1 : 0)" >nul 2>nul
if errorlevel 1 goto :old_node

echo [1/4] Instalando dependencias del proyecto...
call npm install
if errorlevel 1 goto :error

echo.
echo [2/4] Compilando aplicacion web...
call npm run build
if errorlevel 1 goto :error
if not exist "dist\index.html" goto :missing_dist

echo.
echo [3/4] Instalando Electron y Electron Builder...
call npm install --no-save electron electron-builder
if errorlevel 1 goto :error

node -p "require('./node_modules/electron/package.json').version" > "%TEMP%\em_electron_ver.txt" 2>nul
if errorlevel 1 goto :missing_electron
set "ELECTRON_VERSION="
set /p ELECTRON_VERSION=<"%TEMP%\em_electron_ver.txt"
del /q "%TEMP%\em_electron_ver.txt" >nul 2>nul
if not defined ELECTRON_VERSION goto :missing_electron

echo Electron detectado: v%ELECTRON_VERSION%
echo.
echo [4/4] Generando instalador .EXE para Windows 10 y 11...
set "CSC_IDENTITY_AUTO_DISCOVERY=false"
call npx electron-builder --win --config electron-builder.win10-11.json -c.electronVersion=%ELECTRON_VERSION%
if errorlevel 1 goto :error

echo.
echo [LISTO] Instalador creado en la carpeta: release-win10-11
if exist "release-win10-11" start "" "release-win10-11"
pause
exit /b 0

:missing_project
echo [ERROR] No se encontro package.json.
echo Asegurate de ejecutar este archivo desde la carpeta "windows" dentro del proyecto.
pause
exit /b 1

:missing_node
echo [ERROR] Node.js o npm no estan instalados en el sistema.
echo Descarga Node.js LTS desde https://nodejs.org y vuelve a intentar.
pause
exit /b 1

:old_node
echo [ERROR] Tu version de Node.js es demasiado antigua para compilar Vite 8.
echo Instala Node.js LTS version 20 o 22 desde https://nodejs.org y vuelve a intentar.
pause
exit /b 1

:missing_dist
echo [ERROR] La compilacion no genero dist\index.html.
pause
exit /b 1

:missing_electron
del /q "%TEMP%\em_electron_ver.txt" >nul 2>nul
echo [ERROR] No se pudo detectar la version instalada de Electron.
pause
exit /b 1

:error
echo.
echo [ERROR] Ocurrio un problema durante el proceso. Revisa el mensaje anterior.
echo Si el error menciona permisos o enlaces simbolicos, ejecutalo como Administrador.
pause
exit /b 1
