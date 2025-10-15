#!/usr/bin/env pwsh
# Launch the dev server in a new PowerShell window and open the browser
try {
  $scriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
  Set-Location (Resolve-Path "$scriptDir\..")
} catch {
  # fallback to current location
}

$root = (Get-Location).Path
Write-Host "Starting dev server from: $root"

# Start a new PowerShell window running `npm run dev`
Start-Process -FilePath 'powershell' -ArgumentList ('-NoExit','-Command',"cd '$root'; npm run dev") -WindowStyle Normal

# Give the server a short moment, then open default browser
Start-Sleep -Seconds 2
Start-Process 'http://localhost:3000/'

Write-Host "Launched dev server and opened browser. Check the new PowerShell window for logs."
