param([switch]$Save)
$ErrorActionPreference='Stop'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$wpf=Join-Path (Split-Path $compiler) 'WPF'
$exe=Join-Path $PSScriptRoot ("Placement-"+[guid]::NewGuid()+".exe")
try{
 & $compiler /nologo /codepage:65001 /target:exe /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Accessibility.dll "/r:$wpf\WindowsBase.dll" "/r:$wpf\UIAutomationClient.dll" "/r:$wpf\UIAutomationTypes.dll" "/out:$exe" "$PSScriptRoot\Placement.cs"
 if ($LASTEXITCODE -ne 0) {throw 'build'}
 $mode=if($Save){'--save'}else{'--check'}
 node --disable-warning=ExperimentalWarning "$PSScriptRoot\placement.mjs" $exe $mode
 if ($LASTEXITCODE -ne 0) {throw 'placement failed'}
}finally{
 if ((Test-Path -LiteralPath $exe) -and ((Get-Item -LiteralPath $exe).LinkType -eq $null -or !(Get-Item -LiteralPath $exe).LinkType)){Remove-Item -LiteralPath $exe}
}
