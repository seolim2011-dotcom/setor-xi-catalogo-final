# Gera sitemap.xml (com as fotos) e a lista do catalogo dentro do <noscript> do index.html.
# Rode antes do build sempre que mexer em products.js:  powershell -File tools\gen-seo.ps1
# (so ASCII neste arquivo: o PowerShell 5.1 le .ps1 como ANSI; os textos com acento ficam em tools\noscript-intro.html)
$ErrorActionPreference = "Stop"
$proj = (Resolve-Path "$PSScriptRoot\..").Path
$site = "https://setorxi.com.br/"
$utf8 = New-Object System.Text.UTF8Encoding $false
$prod = [System.IO.File]::ReadAllText("$proj\products.js", [System.Text.Encoding]::UTF8)

$rx = [regex]'id:\s*"([^"]+)",\s*name:\s*"([^"]+)",\s*category:\s*"([^"]+)",\s*price:\s*(\d+|null|"[^"]*"),\s*image:\s*"([^"]+)"'
$items = @()
foreach ($m in $rx.Matches($prod)) {
  $items += [pscustomobject]@{ Id = $m.Groups[1].Value; Name = $m.Groups[2].Value; Cat = $m.Groups[3].Value; Price = $m.Groups[4].Value; Image = $m.Groups[5].Value }
}
$total = ([regex]::Matches($prod, '(?m)^\s*(\{\s*)?id:\s*"')).Count
if ($items.Count -ne $total) { throw "products.js: li $($items.Count) de $total produtos (formato novo?)" }

function Esc($s) { return [System.Security.SecurityElement]::Escape($s) }

# ---- sitemap.xml (1 pagina + fotos pro Google Imagens)
$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('<?xml version="1.0" encoding="UTF-8"?>')
[void]$sb.AppendLine('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">')
[void]$sb.AppendLine("  <url>")
[void]$sb.AppendLine("    <loc>$site</loc>")
[void]$sb.AppendLine("    <lastmod>$(Get-Date -Format 'yyyy-MM-dd')</lastmod>")
foreach ($i in $items) {
  [void]$sb.AppendLine("    <image:image><image:loc>$(Esc ($site + $i.Image))</image:loc><image:title>$(Esc $i.Name)</image:title></image:image>")
}
[void]$sb.AppendLine("  </url>")
[void]$sb.AppendLine("</urlset>")
[System.IO.File]::WriteAllText("$proj\sitemap.xml", $sb.ToString(), $utf8)

# ---- robots.txt
$robots = "User-agent: *`nAllow: /`n`nSitemap: ${site}sitemap.xml`n"
[System.IO.File]::WriteAllText("$proj\robots.txt", $robots, $utf8)

# ---- lista no <noscript>
$intro = [System.IO.File]::ReadAllText("$PSScriptRoot\noscript-intro.html", [System.Text.Encoding]::UTF8).TrimEnd()
$ns = New-Object System.Text.StringBuilder
[void]$ns.AppendLine("    <!-- seo:start (gerado por tools/gen-seo.ps1) -->")
[void]$ns.AppendLine("    <noscript>")
[void]$ns.AppendLine($intro)
$ci = [System.Globalization.CultureInfo]::GetCultureInfo("pt-BR")
foreach ($g in ($items | Group-Object Cat)) {
  [void]$ns.AppendLine("      <h2>$(Esc $g.Name)</h2>")
  [void]$ns.AppendLine("      <ul>")
  foreach ($i in $g.Group) {
    $label = Esc $i.Name
    if ($i.Price -match '^\d+$') { $label += " - R$ " + ([int]$i.Price).ToString("N2", $ci) }
    [void]$ns.AppendLine("        <li>$label</li>")
  }
  [void]$ns.AppendLine("      </ul>")
}
[void]$ns.AppendLine("    </noscript>")
[void]$ns.Append("    <!-- seo:end -->")

$html = [System.IO.File]::ReadAllText("$proj\index.html", [System.Text.Encoding]::UTF8) -replace "`r`n", "`n"
$rxBlock = [regex]'(?s)[ \t]*<!-- seo:start.*?<!-- seo:end -->'
if (-not $rxBlock.IsMatch($html)) {
  $rxOld = [regex]'(?s)[ \t]*<noscript>.*?</noscript>'
  if (-not $rxOld.IsMatch($html)) { throw "index.html sem <noscript>" }
  $html = $rxOld.Replace($html, [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $ns.ToString() }, 1)
} else {
  $html = $rxBlock.Replace($html, [System.Text.RegularExpressions.MatchEvaluator]{ param($m) $ns.ToString() }, 1)
}
[System.IO.File]::WriteAllText("$proj\index.html", $html, $utf8)
"produtos: $($items.Count) | sitemap.xml, robots.txt e noscript atualizados"
