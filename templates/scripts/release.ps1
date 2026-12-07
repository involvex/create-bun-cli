# Thin Windows wrapper around the shared Bun release script.
param(
	[ValidateSet('patch', 'minor', 'major')]
	[string]$Bump = 'patch',
	[switch]$Yes
)

$ErrorActionPreference = 'Stop'
$argsList = @($Bump)
if ($Yes) {
	$argsList += '--yes'
}
& bun run scripts/release.ts @argsList
if ($LASTEXITCODE -ne 0) {
	exit $LASTEXITCODE
}
