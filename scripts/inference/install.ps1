param([string]$ChatModelPath,[string]$EmbeddingModelPath)
$ErrorActionPreference='Stop'
$taskRoot=[System.IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\..'))
$taskRuntime=Join-Path $taskRoot '.local-inference'
$taskExistingManifest=Join-Path $taskRuntime 'manifest.json'
if(Test-Path -LiteralPath $taskExistingManifest){
 $taskExisting=Get-Content -LiteralPath $taskExistingManifest -Raw | ConvertFrom-Json
 if($taskExisting.legacyChat -or $taskExisting.chat.modelId -ne 'mentoria-qwen-coder-1.5b'){throw 'Ya existe una instalación con modelos versionados. Usa activate-qwen.mjs o la copia privada de configuración; este inicializador no la sobrescribe.'}
}
$taskDownload=Join-Path $taskRuntime 'downloads'
$taskBinaryDir=Join-Path $taskRuntime 'bin\b11683-vulkan'
New-Item -ItemType Directory -Path $taskDownload,(Join-Path $taskRuntime 'models') -Force | Out-Null
function Find-CachedModel([string]$model,[string]$tag) {
 $taskCache=Join-Path $env:USERPROFILE '.ollama\models'
 $taskManifest=Get-Content -LiteralPath (Join-Path $taskCache ('manifests\registry.ollama.ai\library\'+$model+'\'+$tag)) -Raw | ConvertFrom-Json
 $taskLayer=$taskManifest.layers | Where-Object { $_.mediaType -eq 'application/vnd.ollama.image.model' } | Select-Object -First 1
 $taskSource=Join-Path $taskCache ('blobs\'+$taskLayer.digest.Replace(':','-'))
 if ((Get-FileHash -LiteralPath $taskSource -Algorithm SHA256).Hash.ToLowerInvariant() -ne $taskLayer.digest.Substring(7)) { throw 'La huella de la caché no coincide.' }
 return $taskSource
}
if (-not $ChatModelPath) { $ChatModelPath=Find-CachedModel 'qwen2.5-coder' '1.5b' }
if (-not $EmbeddingModelPath) { $EmbeddingModelPath=Find-CachedModel 'nomic-embed-text' 'latest' }
function Copy-Gguf([string]$source,[string]$name) {
 $taskResolved=[System.IO.Path]::GetFullPath($source)
 $taskStream=[System.IO.File]::OpenRead($taskResolved)
 try { $taskHeader=New-Object byte[] 4; [void]$taskStream.Read($taskHeader,0,4); if([System.Text.Encoding]::ASCII.GetString($taskHeader) -ne 'GGUF'){ throw 'El archivo no es GGUF.' } } finally { $taskStream.Dispose() }
 $taskDestination=Join-Path $taskRuntime ('models\'+$name)
 if($taskResolved -ne $taskDestination){Copy-Item -LiteralPath $taskResolved -Destination $taskDestination}
 return @{file=('models/'+$name);sha256=(Get-FileHash -LiteralPath $taskDestination -Algorithm SHA256).Hash.ToLowerInvariant();size=(Get-Item -LiteralPath $taskDestination).Length}
}
$taskChat=Copy-Gguf $ChatModelPath 'qwen2.5-coder-1.5b.gguf'
$taskEmbedding=Copy-Gguf $EmbeddingModelPath 'nomic-embed-text.gguf'
$taskRelease=Invoke-RestMethod 'https://api.github.com/repos/ggml-org/llama.cpp/releases/tags/b11683' -Headers @{'User-Agent'='MentorIA-FP'}
$taskAsset=$taskRelease.assets | Where-Object { $_.name -eq 'llama-b11683-bin-win-vulkan-x64.zip' }
$taskZip=Join-Path $taskDownload $taskAsset.name
if(-not (Test-Path -LiteralPath $taskZip)){Invoke-WebRequest $taskAsset.browser_download_url -OutFile $taskZip}
if(('sha256:'+(Get-FileHash -LiteralPath $taskZip -Algorithm SHA256).Hash.ToLowerInvariant()) -ne $taskAsset.digest){throw 'La huella del ejecutable no coincide con la publicación oficial.'}
Expand-Archive -LiteralPath $taskZip -DestinationPath $taskBinaryDir -Force
$taskKeyPath=Join-Path $taskRuntime 'api-key'
if(-not(Test-Path -LiteralPath $taskKeyPath)){$taskBytes=New-Object byte[] 32;$taskRng=[System.Security.Cryptography.RandomNumberGenerator]::Create();try{$taskRng.GetBytes($taskBytes)}finally{$taskRng.Dispose()};[System.IO.File]::WriteAllText($taskKeyPath,([BitConverter]::ToString($taskBytes).Replace('-','').ToLowerInvariant()))}
$taskChat.modelId='mentoria-qwen-coder-1.5b';$taskEmbedding.modelId='mentoria-embed';$taskEmbedding.prefixMode='nomic-v1.5'
$taskManifest=@{release='b11683';backend='Vulkan';binary='bin/b11683-vulkan/llama-server.exe';chat=$taskChat;embedding=$taskEmbedding}
[System.IO.File]::WriteAllText((Join-Path $taskRuntime 'manifest.json'),($taskManifest|ConvertTo-Json -Depth 6))
Write-Output 'Runtime preparado. Configura los destinos y las claves privadas del servidor antes de activar LOCAL_INFERENCE_ENABLED=1.'
