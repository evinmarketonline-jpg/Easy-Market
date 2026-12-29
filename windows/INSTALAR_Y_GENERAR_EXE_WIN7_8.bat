@echo off
setlocal
chcp 65001 >nul
title Easy Market POS - Generador Instalador Windows 7, 8 y 8.1
cd /d "%~dp0.."

echo ========================================================
echo   EASY MARKET POS - INSTALADOR WINDOWS 7, 8 y 8.1
echo   Compatible con 64 bits y 32 bits via Electron 22.3.27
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
echo [3/4] Instalando Electron 22.3.27 y electron-builder 24.13.3...
call npm install --no-save electron@22.3.27 electron-builder@24.13.3
if errorlevel 1 goto :error

echo.
echo [4/4] Generando instaladores .EXE para Windows 7, 8 y 8.1...
set "CSC_IDENTITY_AUTO_DISCOVERY=false"
call npx electron-builder --win --config electron-builder.win7-8.json -c.electronVersion=22.3.27
if errorlevel 1 goto :error

echo.
echo [LISTO] Instaladores creados en la carpeta: release-win7-8
if exist "release-win7-8" start "" "release-win7-8"
pause
exit /b 0

:missing_project
echo [ERROR] No se encontro package.json.
echo Asegurate de ejecutar este archivo desde la carpeta "windows" dentro del proyecto.
pause
exit /b 1

:missing_node
echo [ERROR] Node.js o npm no estan instalados en el sistema.
echo Compila este instalador en una PC con Windows 10/11 y Node.js 20 o 22 LTS.
echo Descargalo desde https://nodejs.org y luego copia el .exe a Windows 7/8.
pause
exit /b 1

:old_node
echo [ERROR] Tu version de Node.js es demasiado antigua para compilar Vite 8.
echo Instala Node.js LTS version 20 o 22 en una PC con Windows 10/11 y vuelve a intentar.
pause
exit /b 1

:missing_dist
echo [ERROR] La compilacion no genero dist\index.html.
pause
exit /b 1

:error
echo.
echo [ERROR] Ocurrio un problema durante el proceso. Revisa el mensaje anterior.
echo Si el error menciona permisos o enlaces simbolicos, ejecutalo como Administrador.
pause
exit /b 1
