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

rem Smart App Control bloquea los binarios sin firmar que usa la web para
rem compilarse (rolldown, lightningcss). Si esta activado, se compila sin ellos.
powershell -NoProfile -Command "try { if ((Get-MpComputerStatus -ErrorAction Stop).SmartAppControlState -eq 'On') { exit 1 } } catch {}; exit 0"
if errorlevel 1 (
  echo Smart App Control esta activado: se compilara la web sin binarios nativos.
  goto sin_nativos
)

call .\mvnw.cmd -B -Papp -DskipTests package
if not errorlevel 1 goto compilado
echo.
echo La compilacion normal ha fallado. Reintentando sin binarios nativos...

:sin_nativos
call .\mvnw.cmd -B -Papp -DskipTests com.github.eirslett:frontend-maven-plugin:2.0.2:install-node-and-npm
if errorlevel 1 goto error
target\node\node\node.exe ..\frontend\scripts\build-sin-nativos.mjs
if errorlevel 1 goto error
call .\mvnw.cmd -B -Papp -DskipTests -Dskip.installnodenpm -Dskip.npm package
if errorlevel 1 goto error

:compilado
cd ..
echo.
echo Instalacion completada. Para abrirla en el futuro usa iniciar.bat
echo.
call .\iniciar.bat
exit /b 0

:error
echo.
echo Ha fallado la compilacion. Revisa los mensajes de arriba.
pause
exit /b 1
