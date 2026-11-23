VERSION 5.00
Begin {C62A69F0-16DC-11CE-9E98-00AA00574A4F} frmCompanySearch 
   Caption         =   "SELECT COMPANY NAME — Bulk Sheet 2.0"
   ClientHeight    =   5880
   ClientLeft      =   120
   ClientTop       =   465
   ClientWidth     =   7800
   OleObjectBlob   =   "frmCompanySearch.frx":0000
   StartUpPosition =   1  'CenterOwner
End
Attribute VB_Name = "frmCompanySearch"
Attribute VB_GlobalNameSpace = False
Attribute VB_Creatable = False
Attribute VB_PredeclaredId = True
Attribute VB_Exposed = False
Option Explicit

Private Sub UserForm_Initialize()
    Me.Caption = "SELECT COMPANY NAME — Bulk Sheet 2.0"
    Me.txtSearch.Value = ""

    With Me.lstCompanies
        .ColumnCount = 3
        .ColumnWidths = "270 pt;75 pt;0 pt"
    End With

    LoadCompanyList ""
    Me.txtSearch.SetFocus
End Sub

Private Function GetMasterSheet() As Worksheet
    On Error Resume Next
    Set GetMasterSheet = ThisWorkbook.Worksheets("Registered_Companies")
    If GetMasterSheet Is Nothing Then
        Set GetMasterSheet = ThisWorkbook.Worksheets("Registered Company")
    End If
    On Error GoTo 0
End Function

Private Sub txtSearch_Change()
    LoadCompanyList Me.txtSearch.Value
End Sub

Private Sub txtSearch_KeyDown(ByVal KeyCode As MSForms.ReturnInteger, ByVal Shift As Integer)
    If KeyCode = vbKeyDown And Me.lstCompanies.ListCount > 0 Then
        Me.lstCompanies.SetFocus
        Me.lstCompanies.ListIndex = 0
        KeyCode = 0
    ElseIf KeyCode = vbKeyReturn And Me.lstCompanies.ListCount > 0 Then
        If Me.lstCompanies.ListIndex = -1 Then Me.lstCompanies.ListIndex = 0
        SelectCompany
        KeyCode = 0
    ElseIf KeyCode = vbKeyEscape Then
        Unload Me
        KeyCode = 0
    End If
End Sub

Private Sub lstCompanies_KeyDown(ByVal KeyCode As MSForms.ReturnInteger, ByVal Shift As Integer)
    If KeyCode = vbKeyReturn Then
        SelectCompany
        KeyCode = 0
    ElseIf KeyCode = vbKeyEscape Then
        Unload Me
        KeyCode = 0
    End If
End Sub

Private Sub LoadCompanyList(ByVal SearchText As String)
    Dim ws As Worksheet
    Dim lastRow As Long
    Dim i As Long
    Dim CompanyName As String
    Dim CompanyCode As String
    Dim q As String

    Set ws = GetMasterSheet()
    If ws Is Nothing Then
        MsgBox "Company Master sheet ('Registered_Companies') not found!", vbCritical
        Exit Sub
    End If

    Me.lstCompanies.Clear
    q = Trim(SearchText)
    lastRow = ws.Cells(ws.Rows.Count, "A").End(xlUp).Row

    For i = 2 To lastRow
        CompanyName = Trim(CStr(ws.Cells(i, "A").Value))
        CompanyCode = Trim(CStr(ws.Cells(i, "B").Value))

        If CompanyName <> "" Then
            If q = "" Or InStr(1, CompanyName, q, vbTextCompare) > 0 Or InStr(1, CompanyCode, q, vbTextCompare) > 0 Then
                Me.lstCompanies.AddItem CompanyName
                Me.lstCompanies.List(Me.lstCompanies.ListCount - 1, 1) = CompanyCode
                Me.lstCompanies.List(Me.lstCompanies.ListCount - 1, 2) = i
            End If
        End If
    Next i

    If Me.lstCompanies.ListCount > 0 Then
        Me.lstCompanies.ListIndex = 0
    End If
End Sub

Private Sub lstCompanies_DblClick(ByVal Cancel As MSForms.ReturnBoolean)
    SelectCompany
End Sub

Private Sub cmdSelect_Click()
    SelectCompany
End Sub

Private Sub SelectCompany()
    Dim wsMaster As Worksheet
    Dim wsBulk As Worksheet
    Dim MasterRow As Long
    Dim targetRow As Long

    If Me.lstCompanies.ListIndex = -1 Then
        MsgBox "Please select a Company Name.", vbExclamation
        Exit Sub
    End If

    Set wsMaster = GetMasterSheet()
    If wsMaster Is Nothing Then
        MsgBox "Company Master sheet ('Registered_Companies') not found!", vbCritical
        Exit Sub
    End If

    MasterRow = CLng(Me.lstCompanies.List(Me.lstCompanies.ListIndex, 2))

    If gTargetCell Is Nothing Then
        Unload Me
        Exit Sub
    End If

    On Error GoTo ErrorHandler
    Application.EnableEvents = False

    Set wsBulk = gTargetCell.Worksheet
    targetRow = gTargetCell.Row

    ' Exact Column Mapping: Registered_Companies (A:Name, B:Code, C:Address, D:GST, E:Phone, F:Bank, G:IFSC, H:BankName)
    '                   --> Bulk_Bills_Template1 (A:Name, B:Code, C:GST, D:Bank, E:IFSC, F:BankName, G:Address)
    ' Column H (Bill Received Date) is NEVER modified.
    wsBulk.Cells(targetRow, "A").Value = Trim(CStr(wsMaster.Cells(MasterRow, "A").Value))
    wsBulk.Cells(targetRow, "B").NumberFormat = "@"
    wsBulk.Cells(targetRow, "B").Value = Trim(CStr(wsMaster.Cells(MasterRow, "B").Value))
    wsBulk.Cells(targetRow, "C").Value = Trim(CStr(wsMaster.Cells(MasterRow, "D").Value))
    wsBulk.Cells(targetRow, "D").NumberFormat = "@"
    wsBulk.Cells(targetRow, "D").Value = Trim(CStr(wsMaster.Cells(MasterRow, "F").Value))
    wsBulk.Cells(targetRow, "E").Value = Trim(CStr(wsMaster.Cells(MasterRow, "G").Value))
    wsBulk.Cells(targetRow, "F").Value = Trim(CStr(wsMaster.Cells(MasterRow, "H").Value))
    wsBulk.Cells(targetRow, "G").Value = Trim(CStr(wsMaster.Cells(MasterRow, "C").Value))

    Application.EnableEvents = True
    Unload Me
    Exit Sub

ErrorHandler:
    Application.EnableEvents = True
    MsgBox "Company Details Fetch Error: " & Err.Description, vbCritical
End Sub

Private Sub cmdCancel_Click()
    Unload Me
End Sub
