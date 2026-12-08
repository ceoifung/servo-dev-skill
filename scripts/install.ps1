# 把本仓库链接到各个 agent 的技能目录。重复执行只会校正链接。
$Repo = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$Homes = @(
  "$env:USERPROFILE\.cursor\skills",
  "$env:USERPROFILE\.claude\skills",
  "$env:USERPROFILE\.codex\skills",
  "$env:USERPROFILE\.agents\skills"
)
foreach ($skillsDir in $Homes) {
  New-Item -ItemType Directory -Force -Path $skillsDir | Out-Null
  $link = Join-Path $skillsDir "servo-dev-skill"
  if (Test-Path $link) {
    $item = Get-Item $link
    $reparse = [IO.FileAttributes]::ReparsePoint
    if (($item.Attributes -band $reparse) -eq $reparse) {
      Remove-Item $link
    } else {
      Write-Host "跳过 $link ：那里已有真实目录"
      continue
    }
  }
  New-Item -ItemType Junction -Path $link -Target $Repo | Out-Null
  Write-Host "已链接 $link"
}
