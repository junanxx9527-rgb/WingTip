param([switch]$Staging)
$ErrorActionPreference='Stop'
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$target=if($Staging){'Wingtip.next.exe'}else{'Wingtip.exe'}
$wpf=Join-Path (Split-Path $compiler) 'WPF'
& $compiler /nologo /codepage:65001 /target:winexe /optimize+ /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:Accessibility.dll "/r:$wpf\WindowsBase.dll" "/r:$wpf\UIAutomationClient.dll" "/r:$wpf\UIAutomationTypes.dll" "/out:$PSScriptRoot\$target" "$PSScriptRoot\Wingtip.cs" "$PSScriptRoot\Anchor.cs"
if ($LASTEXITCODE -ne 0) {throw "Wingtip desktop build failed"}