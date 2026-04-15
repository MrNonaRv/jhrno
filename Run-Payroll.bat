@echo off
setlocal
cd /d "%~dp0"

echo Launching LGU Payroll Management System...
echo ------------------------------------------

:: Check if node_modules exists, if not, try to install
if not exist "node_modules\" (
    echo [!] node_modules not found. Attempting to install dependencies...
    cmd /c npm install
    if errorlevel 1 (
        echo [ERROR] Failed to install dependencies. Please ensure Node.js is installed.
        pause
        exit /b
    )
)

:: Run the application
echo [INFO] Starting the server...
npm start

pause
