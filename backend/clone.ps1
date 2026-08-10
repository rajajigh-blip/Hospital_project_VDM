$dir = "F:\Hospital-Admission-System-main\backend\src\main\java\com\example\demo"

$entitySrc = Get-Content -Path "$dir\entity\StockOfficerAccess.java" -Raw
$entityDst = $entitySrc -replace "StockOfficerAccess", "StockReceivedAccess" -replace "stock_officer_access", "stock_received_access"
Set-Content -Path "$dir\entity\StockReceivedAccess.java" -Value $entityDst

$repoSrc = Get-Content -Path "$dir\repository\StockOfficerAccessRepository.java" -Raw
$repoDst = $repoSrc -replace "StockOfficerAccess", "StockReceivedAccess"
Set-Content -Path "$dir\repository\StockReceivedAccessRepository.java" -Value $repoDst

$serviceSrc = Get-Content -Path "$dir\service\StockOfficerAccessService.java" -Raw
$serviceDst = $serviceSrc -replace "StockOfficerAccess", "StockReceivedAccess" -replace "Stock Officer", "Stock Received Officer"
Set-Content -Path "$dir\service\StockReceivedAccessService.java" -Value $serviceDst

$ctrlSrc = Get-Content -Path "$dir\controller\StockOfficerAccessController.java" -Raw
$ctrlDst = $ctrlSrc -replace "StockOfficerAccess", "StockReceivedAccess" -replace "stock-officer-access", "stock-received-access" -replace "STOCK_OFFICER", "STOCK_RECEIVED"
Set-Content -Path "$dir\controller\StockReceivedAccessController.java" -Value $ctrlDst

Write-Output "Done creating StockReceivedAccess backend classes."
