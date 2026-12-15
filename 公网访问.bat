@echo off
chcp 65001 >nul
cd /d "%~dp0"
start "朱同学个人主页 - 本地服务" /min "C:\Program Files\nodejs\node.exe" "%~dp0serve.mjs" 8790
timeout /t 1 >nul
echo 正在启动临时公网隧道：电脑开着且此窗口不关，链接才有效。
echo 等下面出现 https://....trycloudflare.com 地址后，复制到手机浏览器 / 发给朋友。
echo.
"C:\Program Files (x86)\cloudflared\cloudflared.exe" tunnel --url http://127.0.0.1:8790 --no-autoupdate --protocol http2
pause
