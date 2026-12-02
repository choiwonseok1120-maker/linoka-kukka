# 사진을 가운데 기준 4:5로 잘라 작은 JPEG로 저장
# 사용법: powershell -File tools\crop-resize.ps1 -In <입력> -Out <출력.jpg> [-Width 360]
param([string]$In, [string]$Out, [int]$Width = 360)
Add-Type -AssemblyName System.Drawing
$src = [System.Drawing.Image]::FromFile((Resolve-Path $In))
$H = [int]($Width * 5 / 4)
$ratio = 4.0 / 5.0
if ($src.Width / $src.Height -gt $ratio) { $ch = $src.Height; $cw = [int]($ch * $ratio) } else { $cw = $src.Width; $ch = [int]($cw / $ratio) }
$cx = [int](($src.Width - $cw) / 2); $cy = [int](($src.Height - $ch) / 2)
$dst = New-Object System.Drawing.Bitmap $Width, $H
$g = [System.Drawing.Graphics]::FromImage($dst)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($src, [System.Drawing.Rectangle]::new(0, 0, $Width, $H), [System.Drawing.Rectangle]::new($cx, $cy, $cw, $ch), [System.Drawing.GraphicsUnit]::Pixel)
$enc = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$ep = New-Object System.Drawing.Imaging.EncoderParameters 1
$ep.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality, [long]82)
$dst.Save($Out, $enc, $ep)
$g.Dispose(); $dst.Dispose(); $src.Dispose()
Write-Output "$Out ${Width}x$H"
