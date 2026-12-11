@echo off
rem Rebuild ZETA web data from the local desktop install, record narration, commit and push (Netlify redeploys).
cd /d "%~dp0.."
set PY=python
where py >nul 2>nul && set PY=py
%PY% -m pip install -q --disable-pip-version-check edge-tts
%PY% tools\build_data.py --zeta C:\NEATLABS\ZETA %* || exit /b 1
git add -A site && git commit -m "Data refresh" && git push
