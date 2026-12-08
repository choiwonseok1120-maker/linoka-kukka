@echo off
chcp 65001 >nul
cd /d "%~dp0"
if "%~1"=="" (echo 대본 .txt 파일을 이 아이콘 위에 끌어다 놓으세요. & pause & exit /b)
for %%f in (%*) do python autoedit.py narrate "%%~f"
pause
