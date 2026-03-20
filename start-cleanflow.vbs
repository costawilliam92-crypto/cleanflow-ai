Set WshShell = CreateObject("WScript.Shell")
WshShell.Run "cmd /c cd /d C:\cleanflow-ai-final && npm run dev > C:\cleanflow-ai-final\server.log 2>&1", 0, False
WScript.Sleep 4000
WshShell.Run "cmd /c npx cloudflared tunnel --url http://localhost:3001 > C:\cleanflow-ai-final\tunnel.log 2>&1", 0, False
WScript.Sleep 5000
WshShell.Run "chrome http://localhost:3001", 1, False
