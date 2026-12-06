# scripts/release.ps1
param(
	[ValidateSet('patch', 'minor', 'major')]
	[string]$Bump = 'patch',
	[switch]$Yes
)

$ErrorActionPreference = 'Stop'

function Get-PackageJson {
	return (Get-Content -Raw package.json | ConvertFrom-Json)
}

function Get-PackageJsonVersion {
	return (Get-PackageJson).version
}

function Get-PackageJsonName {
	return (Get-PackageJson).name
}

function Get-LatestVTagVersion {
	$tags = @(git tag -l 'v*' 2>$null)
	if (-not $tags) {
		return $null
	}

	$versions = foreach ($tag in $tags) {
		if ($tag -match '^v(\d+\.\d+\.\d+)$') {
			[version]$Matches[1]
		}
	}

	if (-not $versions) {
		return $null
	}

	return ($versions | Sort-Object -Descending | Select-Object -First 1).ToString()
}

$pkgName = Get-PackageJsonName
Write-Host ("{0} release ({1} bump)..." -f $pkgName, $Bump)

# 1. Ensure clean git working directory
Write-Host 'Checking for uncommitted changes...'
$gitStatus = git status --porcelain
if ($gitStatus) {
	Write-Host 'Error: Uncommitted changes detected. Please commit or stash them before running the release script.'
	exit 1
}

# 1a. Sync package.json if it lags an existing v* tag (avoids re-tagging published versions)
$packageVersion = Get-PackageJsonVersion
$latestTagVersion = Get-LatestVTagVersion
if ($latestTagVersion -and ([version]$packageVersion -lt [version]$latestTagVersion)) {
	Write-Host ("package.json ({0}) is behind latest tag v{1} - syncing before bump..." -f $packageVersion, $latestTagVersion)
	bun pm version $latestTagVersion --no-git-tag-version | Out-Null
	git add package.json
	git commit -m ("chore: sync package.json to v{0}" -f $latestTagVersion)
	$packageVersion = Get-PackageJsonVersion
	Write-Host ("Synced package.json to {0}" -f $packageVersion)
}

# 2. Bump version, create commit and tag
Write-Host ("Bumping version ({0})..." -f $Bump)
$newVersionOutput = bun pm version $Bump
$NEW_VERSION = ($newVersionOutput | Select-Object -Last 1).Trim()
Write-Host ("Version bumped to {0}" -f $NEW_VERSION)

# 2a. Hard gate: package.json version must equal the git tag semver
$semver = $NEW_VERSION.TrimStart('v')
$packageAfterBump = Get-PackageJsonVersion
if ($packageAfterBump -ne $semver) {
	Write-Host ("Error: package.json version ({0}) does not match tag {1}." -f $packageAfterBump, $NEW_VERSION)
	Write-Host 'Fix package.json so it equals the release tag before publishing.'
	exit 1
}

# Refuse to publish a tag that already exists on origin (published release).
$remoteTag = git ls-remote --tags origin "refs/tags/$NEW_VERSION" 2>$null
if ($remoteTag) {
	Write-Host ("Error: tag {0} already exists on origin. Aborting to avoid overwriting a published release." -f $NEW_VERSION)
	Write-Host 'Sync package.json to the latest published version, then re-run so the bump produces a new tag.'
	exit 1
}

# 3. Generate CHANGELOG.md
Write-Host 'Generating CHANGELOG.md...'
bun run changelog

# 4. Format / lint / typecheck + compile (prebuild runs inside build:exe)
Write-Host 'Running prebuild + build:exe...'
bun run build:exe

# 5. Stage changelog and any formatting updates
Write-Host 'Staging changelog and formatting updates...'
git add .

# 6. Amend the version bump commit to include those changes
Write-Host 'Amending version commit...'
git commit --amend --no-edit

# 7. Force update the tag to the amended commit
Write-Host ("Updating Git tag {0}..." -f $NEW_VERSION)
git tag -f $NEW_VERSION HEAD

# 8. Final build (dist is gitignored)
Write-Host 'Running final build:exe...'
bun run build:exe

Write-Host ''
Write-Host ("Release prepared for {0}." -f $NEW_VERSION)

Write-Host ''
Write-Host ("=== Release checklist ({0}) ===" -f $NEW_VERSION)
Write-Host ('[x] package.json version equals git tag {0} ({1})' -f $NEW_VERSION, $semver)
Write-Host '[ ] CHANGELOG.md looks good'
Write-Host '[ ] Smoke: bun start'
Write-Host ('[ ] Confirm tag {0} is new (not overwriting a published release)' -f $NEW_VERSION)
$isMilestone = $Bump -eq 'minor' -or $Bump -eq 'major'
Write-Host '======================================'
Write-Host ''

if ($isMilestone -and -not $Yes) {
	$answer = Read-Host 'Push commit + tags to origin now? [y/N]'
	if ($answer -notmatch '^[Yy]') {
		Write-Host 'Skipped push. When ready:'
		Write-Host '  git push && git push --tags'
		exit 0
	}
}

Write-Host 'Pushing: git push && git push --tags'
git push
git push --tags
Write-Host 'Done.'
