@echo off
cd /d "%~dp0"
if not exist backend\target\aprendeaprogramar.jar (
  echo Primero ejecuta instalar.bat
  pause
  exit /b 1
)
echo Arrancando AprendeAProgramar en http://localhost:8080 ...
start "AprendeAProgramar (no cierres esta ventana)" java -jar backend\target\aprendeaprogramar.jar
timeout /t 12 /nobreak >nul
start "" http://localhost:8080
