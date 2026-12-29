# Only the current user's Startup folder. Never change grants or switch projects.
[CmdletBinding()]
param([ValidateSet('Install','Remove','Status','Run')][string]$Action='Status',[string]$NodePath)
$ErrorActionPreference='Stop'
$guard=Join-Path $PSScriptRoot 'guard.mjs'
if ($Action -eq 'Run') {
    if ([IO.Path]::GetFileName($NodePath) -ne 'node.exe' -or !(Test-Path -LiteralPath $NodePath -PathType Leaf)) { throw 'Node.js is unavailable.' }
    Start-Process -FilePath $NodePath -ArgumentList ('"'+$guard+'"') -WorkingDirectory $PSScriptRoot -WindowStyle Hidden
    return
}
$startup=[Environment]::GetFolderPath('Startup')
$link=Join-Path $startup 'Wingtip Desktop.lnk'
$shell=New-Object -ComObject WScript.Shell
$exe=Join-Path $env:SystemRoot 'System32\WindowsPowerShell\v1.0\powershell.exe'
$prefix='-NoProfile -NonInteractive -WindowStyle Hidden -File "'+$PSCommandPath+'" -Action Run -NodePath "'
$exists=Test-Path -LiteralPath $link
if ($exists) {
    $item=Get-Item -LiteralPath $link -Force
    $prior=$shell.CreateShortcut($link)
    if ($item.LinkType -or $prior.TargetPath -ne $exe -or !$prior.Arguments.StartsWith($prefix,[StringComparison]::OrdinalIgnoreCase)) { throw 'Unrecognized shortcut. Left untouched.' }
}
if ($Action -eq 'Install') {
    $node=(Get-Command node.exe -CommandType Application | Select-Object -First 1).Source
    if (!(Test-Path -LiteralPath $guard -PathType Leaf)) { throw 'Guard is unavailable.' }
    $lnk=$shell.CreateShortcut($link)
    $lnk.TargetPath=$exe
    $lnk.Arguments=$prefix+$node+'"'
    $lnk.WorkingDirectory=$PSScriptRoot
    $lnk.IconLocation=(Join-Path $PSScriptRoot 'Wingtip.exe')+',0'
    $lnk.Description='Wingtip Desktop - resume enabled project only'
    $lnk.WindowStyle=7
    $lnk.Save()
    if ($shell.CreateShortcut($link).Arguments -ne $lnk.Arguments) { throw 'Shortcut verification failed.' }
}
if ($Action -eq 'Remove' -and $exists) { Remove-Item -LiteralPath $link }
[pscustomobject]@{Installed=(Test-Path -LiteralPath $link);Path=$link}
