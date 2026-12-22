# Keeps FXWright alive: restarts it after a crash or a watchdog exit.
# Exit code 0 means it was stopped on purpose, 2 means the configuration needs fixing.
param(
    [Parameter(Mandatory)] [string] $Config,
    [Parameter(Mandatory)] [string] $Python
)
Set-Location (Split-Path -Parent $Config)
while ($true) {
    & $Python -m fxwright --config $Config run
    if ($LASTEXITCODE -in 0, 2) { exit $LASTEXITCODE }
    Start-Sleep -Seconds 15
}
