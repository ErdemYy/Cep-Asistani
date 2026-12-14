param(
    [string]$ApplicationPath = (Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ('Programs\Cep Asistan' + [char]0x0131 + '\cep-asistani.exe')),
    [switch]$Launch
)

$ErrorActionPreference = 'Stop'
$application = Get-Item -LiteralPath $ApplicationPath
if ($application.PSIsContainer -or $application.Extension -ne '.exe') {
    throw 'The shortcut target must be the Windows release executable.'
}
$desktop = [Environment]::GetFolderPath([Environment+SpecialFolder]::DesktopDirectory)
if (-not $desktop -or -not (Test-Path -LiteralPath $desktop -PathType Container)) {
    throw 'The Windows desktop known folder is unavailable.'
}
$name = 'Cep Asistan' + [char]0x0131
$path = Join-Path $desktop ($name + '.lnk')
$shell = New-Object -ComObject WScript.Shell
$link = $shell.CreateShortcut($path)
if ((Test-Path -LiteralPath $path) -and $link.TargetPath -ne $application.FullName) {
    throw "A shortcut with a different target already exists at $path"
}
$link.TargetPath = $application.FullName
$link.WorkingDirectory = $application.DirectoryName
$link.IconLocation = $application.FullName + ',0'
$link.WindowStyle = 1
$link.Description = $name + ' ' + [char]0x2014 + ' Masa' + [char]0x00FC + 'st' + [char]0x00FC + ' dijital arkada' + [char]0x015F + [char]0x0131 + 'n.'
$link.Save()
$verified = $shell.CreateShortcut($path)
if ($verified.TargetPath -ne $application.FullName -or -not (Test-Path -LiteralPath $verified.TargetPath -PathType Leaf)) {
    throw 'The saved desktop shortcut failed target verification.'
}
if ($Launch) { Invoke-Item -LiteralPath $path }
[pscustomobject]@{
    Shortcut = $path
    Target = $verified.TargetPath
    WorkingDirectory = $verified.WorkingDirectory
    Icon = $verified.IconLocation
}
