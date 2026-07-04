# Nexus database backup script (PowerShell)
# Usage: .\backup.ps1 [db_path]
# Creates timestamped backup of SQLite DB including WAL/SHM files.

param(
    [string]$DbPath = ".\nexus.db"
)

$backupDir = "backups"
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"

New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

# Copy DB and its WAL/SHM files as an atomic set
Copy-Item -Path $DbPath -Destination "$backupDir\nexus_${timestamp}.db" -ErrorAction SilentlyContinue
if (Test-Path "${DbPath}-wal") {
    Copy-Item -Path "${DbPath}-wal" -Destination "$backupDir\nexus_${timestamp}.db-wal" -ErrorAction SilentlyContinue
}
if (Test-Path "${DbPath}-shm") {
    Copy-Item -Path "${DbPath}-shm" -Destination "$backupDir\nexus_${timestamp}.db-shm" -ErrorAction SilentlyContinue
}

Write-Host "Backup created: $backupDir\nexus_${timestamp}.db"

# Remove backups older than 7 days
Get-ChildItem -Path $backupDir -Name "nexus_*.db*" | Where-Object {
    $_.CreationTime -lt (Get-Date).AddDays(-7)
} | Remove-Item -Force
Write-Host "Cleaned up backups older than 7 days"
