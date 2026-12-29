@echo off
chcp 65001 >nul
title Easy Market POS - Modo Local Ligero
cd /d "%~dp0\.."

echo Iniciando Easy Market POS en modo local ligero...
if not exist "dist\index.html" (
  echo Compilando version local por primera vez...
  call npm install
  call npm run build
)

start "" "http://127.0.0.1:4173"
call npx vite preview --host 127.0.0.1 --port 4173 --strictPort
