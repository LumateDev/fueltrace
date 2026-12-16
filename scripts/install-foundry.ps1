$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$toolsDirectory = Join-Path $projectRoot '.tools/foundry'
New-Item -ItemType Directory -Force -Path $toolsDirectory | Out-Null
$archive = Join-Path $toolsDirectory 'foundry-v1.10.1.zip'
Invoke-WebRequest -Uri 'https://github.com/foundry-rs/foundry/releases/download/v1.10.1/foundry_v1.10.1_win32_amd64.zip' -OutFile $archive
if ((Get-FileHash -LiteralPath $archive -Algorithm SHA256).Hash -ne '997c006ff3ba51f685886c1cb4d4a81eae3643b531ede0a1b84b312507f46d8e') { throw 'Foundry archive hash mismatch.' }
Expand-Archive -LiteralPath $archive -DestinationPath $toolsDirectory -Force
Write-Output 'Foundry 1.10.1 installed in .tools/foundry.'
