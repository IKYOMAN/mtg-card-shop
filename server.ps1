param(
    [int]$Port = 8765,
    [string]$CsvFile = "archidekt-collection-export-2026-12-09.csv"
)

$ErrorActionPreference = "Stop"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

$RootDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$CsvPath = Join-Path $RootDir $CsvFile
$BackupPath = "$CsvPath.bak"
$ConfigPath = Join-Path $RootDir "shop-config.json"
$OrdersPath = Join-Path $RootDir "orders-local.json"
$CkCachePath = Join-Path $RootDir ".ck-prices-cache.json"
$CkRawCachePath = Join-Path $RootDir ".ck-pricelist-raw.json"
$script:CkRawMemory = $null
$script:CkRawMemoryAt = [DateTime]::MinValue

if (-not (Test-Path $CsvPath)) {
    $found = Get-ChildItem -Path $RootDir -Filter "*.csv" | Select-Object -First 1
    if ($found) {
        $CsvPath = $found.FullName
        $CsvFile = $found.Name
        $BackupPath = "$CsvPath.bak"
    }
}

$MimeTypes = @{
    ".html" = "text/html; charset=utf-8"
    ".css"  = "text/css; charset=utf-8"
    ".js"   = "application/javascript; charset=utf-8"
    ".json" = "application/json; charset=utf-8"
    ".csv"  = "text/csv; charset=utf-8"
    ".svg"  = "image/svg+xml"
    ".png"  = "image/png"
    ".jpg"  = "image/jpeg"
    ".ico"  = "image/x-icon"
}

$StatusText = @{
    200 = "OK"
    400 = "Bad Request"
    403 = "Forbidden"
    404 = "Not Found"
    405 = "Method Not Allowed"
    500 = "Internal Server Error"
    502 = "Bad Gateway"
}

function Get-DefaultConfigJson {
    return '{"globalRate":25,"rounding":5,"shopName":"Arcane Exchange","sellerContact":""}'
}

function Get-CsvScryfallIds {
    param([string]$Path)
    $ids = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    if (-not (Test-Path $Path)) { return $ids }
    try {
        $rows = Import-Csv -Path $Path
        foreach ($r in $rows) {
            $sid = $r.'Scryfall ID'
            if (-not [string]::IsNullOrWhiteSpace($sid)) {
                [void]$ids.Add($sid.Trim())
            }
        }
    } catch {}
    return $ids
}

function Extract-JsonObjectAt {
    param([string]$Text, [int]$Index)
    # Walk backward to opening '{' of card entry object
    $depth = 0
    $start = -1
    for ($i = $Index; $i -ge 0; $i--) {
        $ch = $Text[$i]
        if ($ch -eq '}') { $depth++ }
        elseif ($ch -eq '{') {
            if ($depth -eq 0) { $start = $i; break }
            $depth--
        }
    }
    if ($start -lt 0) { return $null }

    # Walk forward from $start to matching '}'
    $depth = 0
    $inStr = $false
    $esc = $false
    $end = -1
    for ($j = $start; $j -lt $Text.Length; $j++) {
        $ch = $Text[$j]
        if ($inStr) {
            if ($esc) { $esc = $false }
            elseif ($ch -eq '\') { $esc = $true }
            elseif ($ch -eq '"') { $inStr = $false }
        } else {
            if ($ch -eq '"') { $inStr = $true }
            elseif ($ch -eq '{') { $depth++ }
            elseif ($ch -eq '}') {
                $depth--
                if ($depth -eq 0) { $end = $j; break }
            }
        }
    }
    if ($end -lt 0) { return $null }
    return $Text.Substring($start, $end - $start + 1)
}

function Get-CardKingdomRawPricelist {
    param([bool]$ForceRefresh = $false)

    if ((-not $ForceRefresh) -and $script:CkRawMemory -and (((Get-Date) - $script:CkRawMemoryAt).TotalHours -lt 6)) {
        return $script:CkRawMemory
    }

    if ((-not $ForceRefresh) -and (Test-Path $CkRawCachePath)) {
        $age = (Get-Date) - (Get-Item $CkRawCachePath).LastWriteTime
        if ($age.TotalHours -lt 6) {
            $script:CkRawMemory = [System.IO.File]::ReadAllText($CkRawCachePath, [System.Text.Encoding]::UTF8)
            $script:CkRawMemoryAt = (Get-Item $CkRawCachePath).LastWriteTime
            return $script:CkRawMemory
        }
    }

    Write-Host "[CKD] Downloading Card Kingdom v2 pricelist..." -ForegroundColor Cyan
    $tmpFile = Join-Path $RootDir ".ck-pricelist.tmp.json"
    try {
        $ua = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        $curlArgs = @(
            "--silent",
            "--show-error",
            "--fail",
            "--location",
            "--compressed",
            "--max-time", "180",
            "-H", "Accept: application/json,text/plain,*/*",
            "-H", "Accept-Language: en-US,en;q=0.9",
            "-A", $ua,
            "-o", $tmpFile,
            "https://api.cardkingdom.com/api/v2/pricelist"
        )
        $curlOutput = & curl.exe @curlArgs 2>&1
        if ($LASTEXITCODE -ne 0 -or (-not (Test-Path $tmpFile))) {
            throw "curl failed (exit $LASTEXITCODE): $curlOutput"
        }

        $raw = [System.IO.File]::ReadAllText($tmpFile, [System.Text.Encoding]::UTF8)
        if ([string]::IsNullOrWhiteSpace($raw) -or (-not $raw.Contains('"scryfall_id"'))) {
            throw "Card Kingdom response did not contain pricelist data"
        }
        Move-Item -Path $tmpFile -Destination $CkRawCachePath -Force
        $script:CkRawMemory = $raw
        $script:CkRawMemoryAt = Get-Date
        return $raw
    } catch {
        Remove-Item -Path $tmpFile -Force -ErrorAction SilentlyContinue
        throw
    }
}

function Match-CardKingdomEntries {
    param([string]$Raw, $IdSet)

    $baseUrl = "https://www.cardkingdom.com/"
    $pricesMap = @{}
    $matchedCount = 0

    if ($IdSet.Count -le 25) {
        # Fast targeted IndexOf for small lookup sets (1-25 printings -> <50ms)
        foreach ($sid in $IdSet) {
            $searchFrom = 0
            while ($true) {
                $pos = $Raw.IndexOf($sid, $searchFrom, [System.StringComparison]::OrdinalIgnoreCase)
                if ($pos -lt 0) { break }
                $searchFrom = $pos + $sid.Length

                $objStr = Extract-JsonObjectAt -Text $Raw -Index $pos
                if (-not $objStr) { continue }

                try {
                    $obj = $objStr | ConvertFrom-Json
                    if ($obj.scryfall_id -and $obj.scryfall_id.Equals($sid, [System.StringComparison]::OrdinalIgnoreCase)) {
                        $isFoil = ($obj.is_foil -eq $true -or "$($obj.is_foil)".ToLowerInvariant() -eq "true")
                        $key = "$($sid.ToLowerInvariant())|$(if ($isFoil) { 'foil' } else { 'normal' })"
                        $fullUrl = if ($obj.url) {
                            if ($obj.url.StartsWith("http")) { $obj.url } else { $baseUrl + $obj.url.TrimStart("/") }
                        } else { "" }

                        $nmPrice = $null; $exPrice = $null; $vgPrice = $null; $gPrice = $null
                        if ($obj.condition_values) {
                            if ($obj.condition_values.nm_price) { $nmPrice = [double]$obj.condition_values.nm_price }
                            if ($obj.condition_values.ex_price) { $exPrice = [double]$obj.condition_values.ex_price }
                            if ($obj.condition_values.vg_price) { $vgPrice = [double]$obj.condition_values.vg_price }
                            if ($obj.condition_values.g_price)  { $gPrice  = [double]$obj.condition_values.g_price }
                        }
                        $retail = if ($obj.price_retail) { [double]$obj.price_retail } else { $nmPrice }

                        if (-not $pricesMap.ContainsKey($key)) { $matchedCount++ }
                        $pricesMap[$key] = @{
                            price_retail = $retail; nm_price = $nmPrice; ex_price = $exPrice
                            vg_price = $vgPrice; g_price = $gPrice; url = $fullUrl
                            edition = $obj.edition; is_foil = $isFoil
                        }
                    }
                } catch {}
            }
        }
    } else {
        # Single-pass scan for large collection sets (350+ cards)
        $needle = '"scryfall_id":"'
        $needleLen = $needle.Length
        $searchFrom = 0
        while ($true) {
            $pos = $Raw.IndexOf($needle, $searchFrom, [System.StringComparison]::Ordinal)
            if ($pos -lt 0) { break }
            $idStart = $pos + $needleLen
            $idEnd = $Raw.IndexOf('"', $idStart)
            if ($idEnd -lt 0) { break }
            $searchFrom = $idEnd + 1

            $candLen = $idEnd - $idStart
            if ($candLen -lt 32 -or $candLen -gt 40) { continue }
            $sid = $Raw.Substring($idStart, $candLen)
            if (-not $IdSet.Contains($sid)) { continue }

            $objStr = Extract-JsonObjectAt -Text $Raw -Index $pos
            if (-not $objStr) { continue }

            try {
                $obj = $objStr | ConvertFrom-Json
                if ($obj.scryfall_id -and $obj.scryfall_id.Equals($sid, [System.StringComparison]::OrdinalIgnoreCase)) {
                    $isFoil = ($obj.is_foil -eq $true -or "$($obj.is_foil)".ToLowerInvariant() -eq "true")
                    $key = "$($sid.ToLowerInvariant())|$(if ($isFoil) { 'foil' } else { 'normal' })"
                    $fullUrl = if ($obj.url) {
                        if ($obj.url.StartsWith("http")) { $obj.url } else { $baseUrl + $obj.url.TrimStart("/") }
                    } else { "" }

                    $nmPrice = $null; $exPrice = $null; $vgPrice = $null; $gPrice = $null
                    if ($obj.condition_values) {
                        if ($obj.condition_values.nm_price) { $nmPrice = [double]$obj.condition_values.nm_price }
                        if ($obj.condition_values.ex_price) { $exPrice = [double]$obj.condition_values.ex_price }
                        if ($obj.condition_values.vg_price) { $vgPrice = [double]$obj.condition_values.vg_price }
                        if ($obj.condition_values.g_price)  { $gPrice  = [double]$obj.condition_values.g_price }
                    }
                    $retail = if ($obj.price_retail) { [double]$obj.price_retail } else { $nmPrice }

                    if (-not $pricesMap.ContainsKey($key)) { $matchedCount++ }
                    $pricesMap[$key] = @{
                        price_retail = $retail; nm_price = $nmPrice; ex_price = $exPrice
                        vg_price = $vgPrice; g_price = $gPrice; url = $fullUrl
                        edition = $obj.edition; is_foil = $isFoil
                    }
                }
            } catch {}
        }
    }

    return @{ matched = $matchedCount; prices = $pricesMap }
}

function Fetch-CardKingdomPrices {
    param([bool]$ForceRefresh = $false)

    if ((-not $ForceRefresh) -and (Test-Path $CkCachePath)) {
        $age = (Get-Date) - (Get-Item $CkCachePath).LastWriteTime
        if ($age.TotalHours -lt 6) {
            return [System.IO.File]::ReadAllText($CkCachePath, [System.Text.Encoding]::UTF8)
        }
    }

    $csvIds = Get-CsvScryfallIds -Path $CsvPath
    if ($csvIds.Count -eq 0) {
        return '{"ok":true,"matched":0,"totalIds":0,"updatedAt":"","prices":{}}'
    }

    $raw = Get-CardKingdomRawPricelist -ForceRefresh:$ForceRefresh
    Write-Host "[CKD] Matching $($csvIds.Count) Scryfall IDs from $([Math]::Round($raw.Length / 1MB, 1)) MB pricelist..." -ForegroundColor Cyan

    $res = Match-CardKingdomEntries -Raw $raw -IdSet $csvIds
    Write-Host "[CKD] Matched $($res.matched) price entries across $($csvIds.Count) unique cards." -ForegroundColor Green

    $resultObj = @{
        ok        = $true
        matched   = $res.matched
        totalIds  = $csvIds.Count
        updatedAt = (Get-Date).ToString("o")
        prices    = $res.prices
    }

    $json = $resultObj | ConvertTo-Json -Depth 6 -Compress
    $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
    [System.IO.File]::WriteAllText($CkCachePath, $json, $utf8NoBom)
    return $json
}

function Lookup-CardKingdomIds {
    param([string]$SidsRaw, [bool]$ForceRefresh = $false)

    $idSet = New-Object 'System.Collections.Generic.HashSet[string]' ([System.StringComparer]::OrdinalIgnoreCase)
    foreach ($part in ($SidsRaw -split ',')) {
        $clean = $part.Trim()
        if ($clean.Length -ge 32 -and $clean.Length -le 40) {
            [void]$idSet.Add($clean)
        }
    }
    if ($idSet.Count -eq 0) {
        return '{"ok":true,"matched":0,"prices":{}}'
    }

    $raw = Get-CardKingdomRawPricelist -ForceRefresh:$ForceRefresh
    $res = Match-CardKingdomEntries -Raw $raw -IdSet $idSet
    Write-Host "[CKD Lookup] Matched $($res.matched) entries for $($idSet.Count) printing(s)." -ForegroundColor Green

    return (@{
        ok      = $true
        matched = $res.matched
        prices  = $res.prices
    } | ConvertTo-Json -Depth 6 -Compress)
}

$listener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $Port)
$listener.Start()

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  Arcane Exchange - Card Market Server" -ForegroundColor Green
Write-Host "  URL:      http://127.0.0.1:$Port/" -ForegroundColor Yellow
Write-Host "  Database: $CsvPath" -ForegroundColor Yellow
Write-Host "  Press Ctrl+C to stop." -ForegroundColor Gray
Write-Host "==========================================" -ForegroundColor Cyan

function Write-HttpResponse {
    param(
        $Stream,
        [int]$StatusCode = 200,
        [string]$ContentType = "text/plain; charset=utf-8",
        [byte[]]$BodyBytes = @(),
        [hashtable]$ExtraHeaders = @{}
    )
    $reason = if ($StatusText.ContainsKey($StatusCode)) { $StatusText[$StatusCode] } else { "OK" }
    $sb = New-Object System.Text.StringBuilder
    [void]$sb.Append("HTTP/1.1 $StatusCode $reason`r`n")
    [void]$sb.Append("Content-Type: $ContentType`r`n")
    [void]$sb.Append("Content-Length: $($BodyBytes.Length)`r`n")
    [void]$sb.Append("Cache-Control: no-store`r`n")
    [void]$sb.Append("Connection: close`r`n")
    foreach ($k in $ExtraHeaders.Keys) {
        [void]$sb.Append("${k}: $($ExtraHeaders[$k])`r`n")
    }
    [void]$sb.Append("`r`n")

    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($sb.ToString())
    $Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($BodyBytes.Length -gt 0) {
        $Stream.Write($BodyBytes, 0, $BodyBytes.Length)
    }
    $Stream.Flush()
}

function Read-HttpRequest {
    param($Stream)
    $ms = New-Object System.IO.MemoryStream
    $buf = New-Object byte[] 8192
    $headerEnd = -1

    while ($headerEnd -lt 0) {
        $read = $Stream.Read($buf, 0, $buf.Length)
        if ($read -le 0) { return $null }
        $ms.Write($buf, 0, $read)
        $arr = $ms.ToArray()
        for ($i = 0; $i -le ($arr.Length - 4); $i++) {
            if ($arr[$i] -eq 13 -and $arr[$i+1] -eq 10 -and $arr[$i+2] -eq 13 -and $arr[$i+3] -eq 10) {
                $headerEnd = $i
                break
            }
        }
        if ($arr.Length -gt 131072 -and $headerEnd -lt 0) { return $null }
    }

    $allBytes = $ms.ToArray()
    $headerText = [System.Text.Encoding]::ASCII.GetString($allBytes, 0, $headerEnd)
    $lines = $headerText -split "`r`n"
    $reqParts = $lines[0] -split " "
    if ($reqParts.Length -lt 2) { return $null }

    $method = $reqParts[0].ToUpperInvariant()
    $rawTarget = $reqParts[1]
    $headers = @{}
    for ($l = 1; $l -lt $lines.Length; $l++) {
        $colon = $lines[$l].IndexOf(":")
        if ($colon -gt 0) {
            $k = $lines[$l].Substring(0, $colon).Trim().ToLowerInvariant()
            $v = $lines[$l].Substring($colon + 1).Trim()
            $headers[$k] = $v
        }
    }

    $contentLength = 0
    if ($headers.ContainsKey("content-length")) {
        [void][int]::TryParse($headers["content-length"], [ref]$contentLength)
    }

    $bodyStart = $headerEnd + 4
    $bodyStream = New-Object System.IO.MemoryStream
    $already = $allBytes.Length - $bodyStart
    if ($already -gt 0) {
        $bodyStream.Write($allBytes, $bodyStart, $already)
    }

    while ($bodyStream.Length -lt $contentLength) {
        $need = [Math]::Min($buf.Length, $contentLength - $bodyStream.Length)
        $read = $Stream.Read($buf, 0, $need)
        if ($read -le 0) { break }
        $bodyStream.Write($buf, 0, $read)
    }

    $pathOnly = $rawTarget
    $queryString = ""
    $qIdx = $rawTarget.IndexOf("?")
    if ($qIdx -ge 0) {
        $pathOnly = $rawTarget.Substring(0, $qIdx)
        $queryString = $rawTarget.Substring($qIdx + 1)
    }

    return @{
        Method = $method
        Path = [System.Uri]::UnescapeDataString($pathOnly)
        Query = $queryString
        Headers = $headers
        BodyBytes = $bodyStream.ToArray()
    }
}

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        try {
            $client.ReceiveTimeout = 180000
            $client.SendTimeout = 180000
            $stream = $client.GetStream()
            $req = Read-HttpRequest -Stream $stream
            if (-not $req) { continue }

            $method = $req.Method
            $path = $req.Path

            if ($path -eq "/api/info" -and $method -eq "GET") {
                $csvFiles = @(Get-ChildItem -Path $RootDir -Filter "*.csv" | ForEach-Object { $_.Name })
                $json = (@{
                    ok = $true
                    mode = "local"
                    authenticated = $true
                    activeFile = (Split-Path -Leaf $CsvPath)
                    csvFiles = $csvFiles
                    writable = $true
                } | ConvertTo-Json -Depth 5 -Compress)
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($json))
                continue
            }

            if ($path -eq "/api/config" -and $method -eq "GET") {
                $cfg = if (Test-Path $ConfigPath) {
                    [System.IO.File]::ReadAllText($ConfigPath, [System.Text.Encoding]::UTF8)
                } else {
                    Get-DefaultConfigJson
                }
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($cfg))
                continue
            }

            if ($path -eq "/api/config" -and $method -eq "POST") {
                $bodyText = [System.Text.Encoding]::UTF8.GetString($req.BodyBytes)
                if ([string]::IsNullOrWhiteSpace($bodyText)) {
                    Write-HttpResponse -Stream $stream -StatusCode 400 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes('{"ok":false}'))
                    continue
                }
                $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
                [System.IO.File]::WriteAllText($ConfigPath, $bodyText, $utf8NoBom)
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes('{"ok":true}'))
                continue
            }

            if ($path -eq "/api/orders" -and $method -eq "GET") {
                $ordJson = if (Test-Path $OrdersPath) {
                    [System.IO.File]::ReadAllText($OrdersPath, [System.Text.Encoding]::UTF8)
                } else {
                    '{"ok":true,"orders":[]}'
                }
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($ordJson))
                continue
            }

            if ($path -eq "/api/orders" -and $method -eq "POST") {
                $bodyText = [System.Text.Encoding]::UTF8.GetString($req.BodyBytes)
                if ([string]::IsNullOrWhiteSpace($bodyText)) {
                    Write-HttpResponse -Stream $stream -StatusCode 400 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes('{"ok":false}'))
                    continue
                }
                $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
                [System.IO.File]::WriteAllText($OrdersPath, $bodyText, $utf8NoBom)
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes('{"ok":true}'))
                continue
            }

            if ($path -eq "/api/ck-prices" -and $method -eq "GET") {
                $force = $req.Query -match "refresh=1"
                try {
                    $ckJson = Fetch-CardKingdomPrices -ForceRefresh:$force
                    Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($ckJson))
                } catch {
                    Write-Host "[CKD ERROR] $($_.Exception.Message)" -ForegroundColor Red
                    $errJson = (@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress)
                    Write-HttpResponse -Stream $stream -StatusCode 502 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($errJson))
                }
                continue
            }

            if ($path -eq "/api/ck-lookup" -and $method -eq "GET") {
                $force = $req.Query -match "refresh=1"
                $sidsParam = ""
                if ($req.Query -match "(?:^|&)sids=([^&]+)") {
                    $sidsParam = [System.Uri]::UnescapeDataString($Matches[1])
                }
                try {
                    $lookupJson = Lookup-CardKingdomIds -SidsRaw $sidsParam -ForceRefresh:$force
                    Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($lookupJson))
                } catch {
                    Write-Host "[CKD LOOKUP ERROR] $($_.Exception.Message)" -ForegroundColor Red
                    $errJson = (@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress)
                    Write-HttpResponse -Stream $stream -StatusCode 502 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($errJson))
                }
                continue
            }

            if ($path -eq "/api/csv" -and $method -eq "GET") {
                if (-not (Test-Path $CsvPath)) {
                    $err = '{"ok":false,"error":"CSV file not found"}'
                    Write-HttpResponse -Stream $stream -StatusCode 404 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($err))
                    continue
                }
                $content = [System.IO.File]::ReadAllText($CsvPath, [System.Text.Encoding]::UTF8)
                $bytes = [System.Text.Encoding]::UTF8.GetBytes($content)
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "text/csv; charset=utf-8" -BodyBytes $bytes -ExtraHeaders @{ "X-CSV-Filename" = (Split-Path -Leaf $CsvPath) }
                continue
            }

            if ($path -eq "/api/csv" -and $method -eq "POST") {
                $bodyText = [System.Text.Encoding]::UTF8.GetString($req.BodyBytes)
                if ([string]::IsNullOrWhiteSpace($bodyText)) {
                    $err = '{"ok":false,"error":"Empty CSV payload"}'
                    Write-HttpResponse -Stream $stream -StatusCode 400 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($err))
                    continue
                }

                if ((Test-Path $CsvPath) -and (-not (Test-Path $BackupPath))) {
                    Copy-Item -Path $CsvPath -Destination $BackupPath -Force
                }

                $utf8NoBom = New-Object System.Text.UTF8Encoding($false)
                [System.IO.File]::WriteAllText($CsvPath, $bodyText, $utf8NoBom)

                $json = (@{
                    ok = $true
                    file = (Split-Path -Leaf $CsvPath)
                    savedAt = (Get-Date).ToString("o")
                    bytes = $bodyText.Length
                } | ConvertTo-Json -Compress)
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($json))
                continue
            }

            if ($method -ne "GET" -and $method -ne "HEAD") {
                Write-HttpResponse -Stream $stream -StatusCode 405 -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes("Method Not Allowed"))
                continue
            }

            $relPath = if ($path -eq "/" -or $path -eq "") { "index.html" } else { $path.TrimStart("/").Replace("/", "\") }
            $fullPath = [System.IO.Path]::GetFullPath((Join-Path $RootDir $relPath))
            if (-not $fullPath.StartsWith($RootDir, [System.StringComparison]::OrdinalIgnoreCase)) {
                Write-HttpResponse -Stream $stream -StatusCode 403 -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes("Forbidden"))
                continue
            }

            if (Test-Path $fullPath -PathType Leaf) {
                $ext = [System.IO.Path]::GetExtension($fullPath).ToLowerInvariant()
                $mime = if ($MimeTypes.ContainsKey($ext)) { $MimeTypes[$ext] } else { "application/octet-stream" }
                $bytes = if ($method -eq "HEAD") { @() } else { [System.IO.File]::ReadAllBytes($fullPath) }
                Write-HttpResponse -Stream $stream -StatusCode 200 -ContentType $mime -BodyBytes $bytes
            } else {
                Write-HttpResponse -Stream $stream -StatusCode 404 -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes("404 Not Found"))
            }
        } catch {
            try {
                $msg = (@{ ok = $false; error = $_.Exception.Message } | ConvertTo-Json -Compress)
                Write-HttpResponse -Stream $stream -StatusCode 500 -ContentType "application/json; charset=utf-8" -BodyBytes ([System.Text.Encoding]::UTF8.GetBytes($msg))
            } catch {}
        } finally {
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
