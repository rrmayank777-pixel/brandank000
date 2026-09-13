@echo off
title Pushing Brandank Portfolio to GitHub
color 0b
echo ========================================================
echo   Pushing Animated Portfolio to GitHub Repository
echo   Repo: https://github.com/rrmayank777-pixel/brand.ank
echo ========================================================
echo.

set "PATH=%LOCALAPPDATA%\Programs\MinGit\cmd;%LOCALAPPDATA%\Programs\MinGit\gcm;%PATH%"

git push -u origin main

echo.
echo ========================================================
echo   Finished! Check your repository:
echo   https://github.com/rrmayank777-pixel/brand.ank
echo ========================================================
pause
