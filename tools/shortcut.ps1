# Desktop shortcut to the local build (pnpm dist).
$exe = Join-Path $PSScriptRoot '..\dist\win-unpacked\FLC Chromium.exe' | Resolve-Path
$link = Join-Path ([Environment]::GetFolderPath('Desktop')) 'FLC Chromium.lnk'
$shell = New-Object -ComObject WScript.Shell
$shortcut = $shell.CreateShortcut($link)
$shortcut.TargetPath = $exe.Path
$shortcut.WorkingDirectory = Split-Path $exe.Path
$shortcut.Description = 'Foundry Lightweight Client on Chromium'
$shortcut.Save()
Write-Output "Shortcut: $link"
