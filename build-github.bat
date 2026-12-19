@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"

echo ==================================================
echo   BOOM VUI VE 3D - TU DONG BUILD CHO GITHUB PAGES
echo ==================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [LOI] May tinh chua cai Node.js. Vui long tai va cai Node.js LTS tai https://nodejs.org
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/3] Dang cai dat cac goi thu vien ^(npm install^)...
  call npm install --no-audit --no-fund
  if errorlevel 1 (
    echo [1/3] Thu lai voi che do tuong thich ^(--legacy-peer-deps^)...
    call npm install --legacy-peer-deps --no-audit --no-fund
    if errorlevel 1 (
      echo [LOI] Cai dat thu vien that bai!
      pause
      exit /b 1
    )
  )
) else (
  echo [1/3] Da co thu vien node_modules, bo qua buoc cai dat.
)

echo.
echo [2/3] Dang xoa ban build cu va dong goi tro choi ^(base: './'^)...
if exist "dist" rmdir /s /q "dist"
call npm run build
if errorlevel 1 (
  echo [LOI] Build that bai! Vui long kiem tra lai ma nguon.
  pause
  exit /b 1
)

echo.
echo [3/3] Dang tao tep .nojekyll trong thu muc dist...
type nul > "dist\.nojekyll"

echo.
echo ==================================================
echo   HOAN TAT! SAN SANG TAI LEN GITHUB PAGES
echo ==================================================
echo   Thu muc ket qua: "%~dp0dist"
echo   Ban chi can tai toan bo file ben trong thu muc "dist"
echo   len nhanh gh-pages hoac thu muc goc/thu muc con cua GitHub!
echo   Tat ca duong dan da dat base: './' de chay dung moi noi.
echo.
explorer "%~dp0dist"
pause
