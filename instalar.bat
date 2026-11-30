@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
echo.
echo === AprendeAProgramar: instalacion ===
echo.
where javac >nul 2>nul
if errorlevel 1 (
  echo No se ha encontrado Java 21 ^(JDK^). Instalandolo con winget...
  winget install -e --id EclipseAdoptium.Temurin.21.JDK --accept-package-agreements --accept-source-agreements
  echo.
  echo Java instalado. Cierra esta ventana y vuelve a ejecutar instalar.bat
  pause
  exit /b 1
)
echo Compilando la aplicacion ^(la primera vez tarda unos minutos^)...
cd backend
call mvnw.cmd -B -Papp -DskipTests package
if errorlevel 1 (
  echo.
  echo Ha fallado la compilacion. Revisa los mensajes de arriba.
  pause
  exit /b 1
)
cd ..
echo.
echo Instalacion completada. Para abrirla en el futuro usa iniciar.bat
echo.
call iniciar.bat
