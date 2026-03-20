@echo off
echo Stopping CleanFlow...
taskkill /F /IM node.exe /T 2>nul
taskkill /F /IM cloudflared.exe /T 2>nul
echo Done.
