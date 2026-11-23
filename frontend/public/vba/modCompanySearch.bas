Attribute VB_Name = "modCompanySearch"
Option Explicit

Public gTargetCell As Range

Public Sub ShowCompanySearch(ByVal TargetCell As Range)
    Set gTargetCell = TargetCell
    frmCompanySearch.Show vbModal
End Sub
