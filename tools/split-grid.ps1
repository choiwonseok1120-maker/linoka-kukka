# 2x2 콜라주 이미지를 흰 경계선 기준으로 4장으로 잘라 JPEG로 저장
# 사용법: powershell -File tools\split-grid.ps1 <입력.png> <출력폴더> <이름1> <이름2> <이름3> <이름4>
#   순서: 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래
param([string]$In, [string]$OutDir, [string[]]$Names, [int]$Pad = 3)
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Bitmap]::FromFile((Resolve-Path $In))
$w = $src.Width; $h = $src.Height

function Get-Bright($x, $y) { $c = $src.GetPixel($x, $y); return ($c.R + $c.G + $c.B) / 3 }

# 가운데 40~60% 범위에서 가장 밝은(흰) 세로줄/가로줄 묶음 찾기
function Find-Gutter([bool]$vertical) {
  $len = if ($vertical) { $w } else { $h }
  $other = if ($vertical) { $h } else { $w }
  $scores = @{}
  for ($i = [int]($len * 0.40); $i -le [int]($len * 0.60); $i++) {
    $sum = 0; $n = 0
    for ($j = 0; $j -lt $other; $j += 6) {
      $b = if ($vertical) { Get-Bright $i $j } else { Get-Bright $j $i }
      $sum += $b; $n++
    }
    $scores[$i] = $sum / $n
  }
  $best = ($scores.GetEnumerator() | Sort-Object Value -Descending | Select-Object -First 1)
  $th = $best.Value - 6
  $a = $best.Key; while ($scores.ContainsKey($a - 1) -and $scores[$a - 1] -ge $th) { $a-- }
  $b = $best.Key; while ($scores.ContainsKey($b + 1) -and $scores[$b + 1] -ge $th) { $b++ }
  return @($a, $b)
}

$gx = Find-Gutter $true
$gy = Find-Gutter $false
Write-Output ("size {0}x{1}  vertical gutter {2}-{3}  horizontal gutter {4}-{5}" -f $w, $h, $gx[0], $gx[1], $gy[0], $gy[1])

$pad = $Pad  # 경계선 잔여 흰선 제거용 여유
$rects = @(
  [System.Drawing.Rectangle]::new(0, 0, $gx[0] - $pad, $gy[0] - $pad),
  [System.Drawing.Rectangle]::new($gx[1] + $pad + 1, 0, $w - $gx[1] - $pad - 1, $gy[0] - $pad),
  [System.Drawing.Rectangle]::new(0, $gy[1] + $pad + 1, $gx[0] - $pad, $h - $gy[1] - $pad - 1),
  [System.Drawing.Rectangle]::new($gx[1] + $pad + 1, $gy[1] + $pad + 1, $w - $gx[1] - $pad - 1, $h - $gy[1] - $pad - 1)
)

$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]88)
New-Item -ItemType Directory -Force $OutDir | Out-Null
for ($k = 0; $k -lt 4; $k++) {
  $r = $rects[$k]
  $crop = $src.Clone($r, $src.PixelFormat)
  $out = Join-Path (Resolve-Path $OutDir) ($Names[$k] + '.jpg')
  $crop.Save($out, $enc, $ep)
  Write-Output ("{0}  {1}x{2}" -f $out, $r.Width, $r.Height)
  $crop.Dispose()
}
$src.Dispose()
