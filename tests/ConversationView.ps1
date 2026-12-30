# Only the opt-in live acceptance harness scrolls, never the installed companion.
$ErrorActionPreference='Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes,WindowsBase
[Console]::InputEncoding=[Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding=[Text.UTF8Encoding]::new($false)
$inputData=[Console]::In.ReadLine() | ConvertFrom-Json
function Get-ConversationView {
 $proc=Get-Process -Name ChatGPT,Codex -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 -and $_.Path -like '*WindowsApps*OpenAI.Codex_*\app\*.exe' } | Select-Object -First 1
 if(!$proc){throw 'no Codex window'}
 $root=[System.Windows.Automation.AutomationElement]::FromHandle($proc.MainWindowHandle)
 $doc=$root.FindFirst([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Document))
 $pattern=$doc.GetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern)
 $groups=$doc.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Group))
 $panel=$groups | Where-Object {$_.Current.ClassName -match 'thread-scroll-container'} | Select-Object -First 1
 $scroll=$panel.GetCurrentPattern([System.Windows.Automation.ScrollPattern]::Pattern)
 [PSCustomObject]@{Root=$root;Scroll=$scroll;Panel=$panel;Id=($panel.GetRuntimeId() -join ',');Pattern=$pattern}
}
function Find-TestLine($view){
 $text=$view.Panel.FindAll([System.Windows.Automation.TreeScope]::Descendants,[System.Windows.Automation.PropertyCondition]::new([System.Windows.Automation.AutomationElement]::ControlTypeProperty,[System.Windows.Automation.ControlType]::Text))
 $hits=@()
 $confirmed=$false
 $guard=$false
 foreach($node in $text){
  $span=$view.Pattern.RangeFromChild($node)
  if(!$span){continue}
  $ownControl=$false
  foreach($key in @('guard','control','target')){
   $needle=$inputData.$key
   if(!$needle){continue}
   $match=$span.FindText($needle,$false,$false)
   if(!$match -or $match.GetText($needle.Length+1) -cne $needle){continue}
   if($key -eq 'guard'){$guard=$true}
   if($key -eq 'control'){$confirmed=$true;$ownControl=$true}
   if($key -eq 'target' -and $ownControl){$hits+=$node}
  }
 }
 if($hits.Count -gt 1){throw 'duplicate target'}
 [PSCustomObject]@{Node=$hits[0];Guard=$guard;Confirmed=$confirmed}
}
$view=Get-ConversationView
$orig=$view.Scroll.Current.VerticalScrollPercent
if($null -ne $inputData.restore){
 if($view.Id -ne $inputData.panelId){throw 'the active conversation changed'}
 $view.Scroll.SetScrollPercent(-1,[double]$inputData.restore)
 for($i=0;$i -lt 10;$i++){
  Start-Sleep -Milliseconds 180
  if([Math]::Abs($view.Scroll.Current.VerticalScrollPercent-[double]$inputData.restore) -lt 0.5){break}
  if($i -eq 4){$view.Scroll.SetScrollPercent(-1,[double]$inputData.restore)}
 }
 $readback=$view.Scroll.Current.VerticalScrollPercent
 if($inputData.normal){
  $view.Root.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).SetWindowVisualState([System.Windows.Automation.WindowVisualState]::Normal)
 }
 [PSCustomObject]@{restored=$readback} | ConvertTo-Json -Compress
 return
}
$line=Find-TestLine $view
if(!$line.Guard -and !($line.Confirmed -and $line.Node)){throw 'not the requested conversation'}
$wp=$view.Root.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern)
$normal=$wp.Current.WindowVisualState -eq [System.Windows.Automation.WindowVisualState]::Normal
try {
 if($normal){
  $wp.SetWindowVisualState([System.Windows.Automation.WindowVisualState]::Maximized)
  Start-Sleep -Milliseconds 650
  $view=Get-ConversationView
  $line=Find-TestLine $view
 }
 if(!$line.Node){
  foreach($pct in @(72,52,32,12,0)){
   $view.Scroll.SetScrollPercent(-1,[double]$pct)
   Start-Sleep -Milliseconds 400
   $line=Find-TestLine $view
   if($line.Node){break}
  }
 }
 if(!$line.Node -or !$line.Confirmed){throw 'target text or context unavailable'}
 $view | Add-Member -NotePropertyName Node -NotePropertyValue $line.Node
 for($i=0;$i -lt 4;$i++){
  $pos=$view.Node.Current.BoundingRectangle
  $box=$view.Panel.Current.BoundingRectangle
  $delta=$pos.Top-$box.Top-65
  if([Math]::Abs($delta) -lt 38){break}
  $scale=$view.Scroll.Current.VerticalViewSize/100
  $pixels=$box.Height*(1/$scale-1)
  if($pixels -lt 1){break}
  $percent=[Math]::Max(0.0,[Math]::Min(100.0,$view.Scroll.Current.VerticalScrollPercent+100.0*$delta/$pixels))
  $view.Scroll.SetScrollPercent(-1,$percent)
  Start-Sleep -Milliseconds 360
 }
 $range=$view.Pattern.RangeFromChild($view.Node).FindText($inputData.target,$false,$false)
 $cell=$view.Pattern.RangeFromChild($view.Node)
 $last=$cell.FindText($inputData.target,$true,$false)
 $unique=$range.Compare($last)
 $same=$range.GetText($inputData.target.Length+1) -ceq $inputData.target
 $rects=@($range.GetBoundingRectangles() | ForEach-Object { @($_.X,$_.Y,$_.Width,$_.Height) -join ',' })
 if(!$rects.Count){throw 'target is still off-screen'}
 [PSCustomObject]@{restore=$orig;normal=$normal;panelId=$view.Id;unique=$unique;same=$same;parent=$view.Node.Current.BoundingRectangle.ToString();rects=$rects;current=$view.Scroll.Current.VerticalScrollPercent} | ConvertTo-Json -Compress
} catch {
 $view.Scroll.SetScrollPercent(-1,$orig)
 if($normal){$wp.SetWindowVisualState([System.Windows.Automation.WindowVisualState]::Normal)}
 throw
}
