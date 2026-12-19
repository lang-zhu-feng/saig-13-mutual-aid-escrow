$ErrorActionPreference='Stop'
Set-Location -LiteralPath $PSScriptRoot
$secret=Read-Host 'Set a private reviewer password (12-96 characters)' -AsSecureString
$env:TUNTUN_REVIEW_PASSWORD=[System.Net.NetworkCredential]::new('', $secret).Password
try {
 if(-not $env:TUNTUN_REVIEW_PASSWORD -or $secret.Length -lt 12){throw 'Use at least 12 characters.'}
 node -e "const {transact,one,db}=require('./storage.cjs');try{transact(()=>{if(one('SELECT who FROM members WHERE who=2'))throw Error('Reviewer already exists. No changes made.');require('./accounts.cjs').reviewer(process.env.TUNTUN_REVIEW_PASSWORD)}); console.log('Reviewer created.')}catch(e){console.error(e.message);process.exitCode=1}finally{db.close()}"
} finally {Remove-Item Env:TUNTUN_REVIEW_PASSWORD; $secret.Dispose()}

