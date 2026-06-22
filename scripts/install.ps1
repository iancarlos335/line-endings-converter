$skillFile = Join-Path (Split-Path $PSScriptRoot -Parent) "skill\SKILL.md"

$providers = @(
    "$env:USERPROFILE\.claude\skills",
    "$env:USERPROFILE\.codex\skills",
    "$env:USERPROFILE\.agents\skills",
    "$env:USERPROFILE\.gemini\skills"
)

foreach ($base in $providers) {
    $dest = Join-Path $base "lecvt"
    New-Item -ItemType Directory -Force -Path $dest | Out-Null
    Copy-Item $skillFile -Destination (Join-Path $dest "SKILL.md") -Force
    Write-Host "Installed → $dest\SKILL.md"
}
