@echo off
rem Pembungkus agar bisa dijalankan dari cmd atau klik ganda: scripts\claude-deepseek.cmd [argumen claude]
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0claude-deepseek.ps1" %*
