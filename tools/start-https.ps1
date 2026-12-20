param([switch]$CertificateOnly)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location -LiteralPath $root
$directory = Join-Path $root '.foodly-https'
New-Item -ItemType Directory -Path $directory -Force | Out-Null
[IO.File]::WriteAllText((Join-Path $directory '.gitignore'), "*`n")
$addresses = @(
  [System.Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
    Where-Object { $_.OperationalStatus -eq 'Up' } |
    ForEach-Object { $_.GetIPProperties().UnicastAddresses } |
    Where-Object { $_.Address.AddressFamily -eq [System.Net.Sockets.AddressFamily]::InterNetwork -and -not [System.Net.IPAddress]::IsLoopback($_.Address) } |
    ForEach-Object { $_.Address.ToString() } | Sort-Object -Unique
)
$identity = ($addresses -join ',')
$pfxPath = Join-Path $directory 'local.pfx'
$identityPath = Join-Path $directory 'addresses.txt'
$previous = if (Test-Path -LiteralPath $identityPath) { [IO.File]::ReadAllText($identityPath) } else { '' }
if (!(Test-Path -LiteralPath $pfxPath) -or $previous -ne $identity) {
  $rsa = [System.Security.Cryptography.RSACryptoServiceProvider]::new(2048)
  $rsa.PersistKeyInCsp = $false
  try {
    $request = [System.Security.Cryptography.X509Certificates.CertificateRequest]::new(
      'CN=Foodly local', $rsa, [System.Security.Cryptography.HashAlgorithmName]::SHA256,
      [System.Security.Cryptography.RSASignaturePadding]::Pkcs1)
    $names = [System.Collections.Generic.List[byte]]::new()
    $dns = [Text.Encoding]::ASCII.GetBytes('localhost')
    $names.Add([byte]0x82); $names.Add([byte]$dns.Length); $names.AddRange($dns)
    foreach ($address in $addresses) {
      $bytes = [System.Net.IPAddress]::Parse($address).GetAddressBytes()
      $names.Add([byte]0x87); $names.Add([byte]$bytes.Length); $names.AddRange($bytes)
    }
    $der = [System.Collections.Generic.List[byte]]::new()
    $der.Add([byte]0x30)
    if ($names.Count -ge 128) { $der.Add([byte]0x81) }
    $der.Add([byte]$names.Count); $der.AddRange($names.ToArray())
    $request.CertificateExtensions.Add(
      [System.Security.Cryptography.X509Certificates.X509Extension]::new('2.5.29.17', $der.ToArray(), $false))
    $cert = $request.CreateSelfSigned([DateTimeOffset]::Now.AddDays(-1), [DateTimeOffset]::Now.AddMonths(6))
    try {
      [IO.File]::WriteAllBytes($pfxPath, $cert.Export([System.Security.Cryptography.X509Certificates.X509ContentType]::Pfx, ''))
      [IO.File]::WriteAllText($identityPath, $identity)
    } finally { $cert.Dispose() }
  } finally { $rsa.Dispose() }
}
if ($CertificateOnly) { Write-Output 'Certificat local prêt.'; exit 0 }
$env:FOODLY_HTTPS = '1'
Write-Host 'Foodly HTTPS local, port 5175'
foreach ($address in $addresses) { Write-Host "https://${address}:5175" }
$client = [System.Net.Sockets.TcpClient]::new()
$backend = $false
try { $client.Connect('127.0.0.1', 3001); $backend = $true } catch {} finally { $client.Dispose() }
if ($backend) { & npm.cmd run dev:client } else { & npm.cmd run dev }
exit $LASTEXITCODE
