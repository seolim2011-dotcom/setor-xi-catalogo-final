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

# ---- paginas de produto: p/<id>/index.html (preview de link + SEO)
$tpl = [System.IO.File]::ReadAllText("$PSScriptRoot\product-template.html", [System.Text.Encoding]::UTF8)
$indexHtml = [System.IO.File]::ReadAllText("$proj\index.html", [System.Text.Encoding]::UTF8)
$verMatch = [regex]::Match($indexHtml, 'styles\.css\?v=(\d+)')
$ver = if ($verMatch.Success) { $verMatch.Groups[1].Value } else { Get-Date -Format "yyyyMMddHHmm" }
$ci0 = [System.Globalization.CultureInfo]::GetCultureInfo("pt-BR")
$pdir = Join-Path $proj "p"
if (Test-Path $pdir) { Remove-Item $pdir -Recurse -Force }
New-Item -ItemType Directory $pdir | Out-Null
function HEnc($s) { return [System.Net.WebUtility]::HtmlEncode($s) }

# ---- historias (stories.js): texto proprio da camisa, senao o do time/selecao
$storyRaw = [System.IO.File]::ReadAllText("$proj\stories.js", [System.Text.Encoding]::UTF8)
$cut = $storyRaw.IndexOf("window.SETOR_XI_STORIES =")
if ($cut -lt 0) { throw "stories.js: bloco SETOR_XI_STORIES nao encontrado" }
function ParseStoryMap($raw) {
  $h = @{}
  foreach ($m in [regex]::Matches($raw, '(?m)^\s*"([^"]+)":\s*"((?:[^"\\]|\\.)*)"')) {
    $h[$m.Groups[1].Value] = $m.Groups[2].Value.Replace('\"', '"').Replace('\\', '\')
  }
  return $h
}
$teamStories = ParseStoryMap $storyRaw.Substring(0, $cut)
$ownStories = ParseStoryMap $storyRaw.Substring($cut)
function TeamOf($n) {
  $n = $n -replace '\s*\(Kids\)\s*$', ''
  $c = $n.IndexOf(' ' + [char]0x2014 + ' ')
  $h = if ($c -eq -1) { $n } else { $n.Substring(0, $c) }
  $h = $h -replace '\s+\d{4}(/\d{2,4})?\s*$', ''
  $h = $h -replace '(?i)^Corta-?Vento\s+', ''
  return $h.Trim()
}
function StoryFor($item) {
  $id = $item.Id
  if ($ownStories.ContainsKey($id)) { return @("especifica", $ownStories[$id]) }
  $short = $id -replace '^(retro|especial)-', ''
  if ($ownStories.ContainsKey($short)) { return @("especifica", $ownStories[$short]) }
  $tm = TeamOf $item.Name
  if ($teamStories.ContainsKey($tm)) { return @("time", $teamStories[$tm]) }
  return @("nenhuma", "")
}
$review = New-Object System.Text.StringBuilder
[void]$review.AppendLine("# Historias das camisas - para revisar")
[void]$review.AppendLine("")
foreach ($i in $items) {
  $isKids = ($i.Cat -eq "Kids")
  $sizes = if ($isKids) { "Tamanhos infantis, por idade." } else { "Tamanhos PP ao 4GG." }
  $hasPrice = ($i.Price -match '^\d+$')
  $priceText = if ($hasPrice) { "R$ " + ([int]$i.Price).ToString("N2", $ci0) } else { "Pre" + [char]0x00E7 + "o a combinar" }
  $url = "$site" + "p/" + $i.Id + "/"
  $imgAbs = $site + $i.Image
  $desc = "$($i.Name) na Setor XI. $priceText. $sizes Pedido pelo WhatsApp, pagamento por Pix."
  $ld = [ordered]@{ "@context" = "https://schema.org"; "@type" = "Product"; name = $i.Name; image = @($imgAbs); category = $i.Cat; url = $url }
  if ($hasPrice) { $ld["offers"] = [ordered]@{ "@type" = "Offer"; priceCurrency = "BRL"; price = ([int]$i.Price).ToString("0.00", [System.Globalization.CultureInfo]::InvariantCulture); url = $url } }
  $json = ($ld | ConvertTo-Json -Depth 5 -Compress) -replace '</', '<\/'
  $st = StoryFor $i
  [void]$review.AppendLine("### " + $i.Name)
  [void]$review.AppendLine("``" + $i.Id + "`` - tipo: " + $st[0])
  [void]$review.AppendLine("")
  [void]$review.AppendLine($(if ($st[1]) { $st[1] } else { "(sem historia: usa o texto padrao)" }))
  [void]$review.AppendLine("")
  $storyP = if ($st[1]) { "<p class=""pp__story"">" + (HEnc $st[1]) + "</p>" } else { "" }
  $page = $tpl
  $map = [ordered]@{
    "{{NAME_ENC}}" = [uri]::EscapeDataString($i.Name)
    "{{NAME}}" = (HEnc $i.Name); "{{DESC}}" = (HEnc $desc); "{{OGDESC}}" = (HEnc "$priceText - $sizes Pedido pelo WhatsApp."); "{{URL}}" = $url
    "{{IMAGE_ABS}}" = $imgAbs; "{{IMAGE}}" = $i.Image; "{{JSONLD}}" = $json; "{{ID}}" = $i.Id
    "{{STORY_P}}" = $storyP; "{{CATEGORY}}" = (HEnc $i.Cat); "{{PRICE_TEXT}}" = $priceText; "{{SIZES}}" = $sizes; "{{VER}}" = $ver
  }
  foreach ($k in $map.Keys) { $page = $page.Replace($k, $map[$k]) }
  $d = Join-Path $pdir $i.Id
  New-Item -ItemType Directory $d | Out-Null
  [System.IO.File]::WriteAllText((Join-Path $d "index.html"), $page, $utf8)
}

# ---- sitemap.xml (home + 1 pagina por camisa, com a foto)
$sb = New-Object System.Text.StringBuilder
[void]$sb.AppendLine('<?xml version="1.0" encoding="UTF-8"?>')
[void]$sb.AppendLine('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">')
$today = Get-Date -Format 'yyyy-MM-dd'
[void]$sb.AppendLine("  <url><loc>$site</loc><lastmod>$today</lastmod></url>")
foreach ($i in $items) {
  [void]$sb.AppendLine("  <url><loc>$(Esc ($site + 'p/' + $i.Id + '/'))</loc><lastmod>$today</lastmod><image:image><image:loc>$(Esc ($site + $i.Image))</image:loc><image:title>$(Esc $i.Name)</image:title></image:image></url>")
}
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
    $label = "<a href=""p/" + $i.Id + "/"">" + (Esc $i.Name) + "</a>"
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

if ($env:SXI_REVIEW) { [System.IO.File]::WriteAllText($env:SXI_REVIEW, $review.ToString(), $utf8) }
