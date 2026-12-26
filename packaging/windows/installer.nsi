Unicode true
Name "The Binding of Otto 0.5.0"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\The Binding of Otto"
RequestExecutionLevel user
SetCompressor /SOLID lzma
ShowInstDetails show
VIProductVersion "0.5.0.0"
VIAddVersionKey "ProductName" "The Binding of Otto"
VIAddVersionKey "FileDescription" "The Binding of Otto offline game installer"
VIAddVersionKey "CompanyName" "LinuxDave and family"
VIAddVersionKey "FileVersion" "0.5.0"
VIAddVersionKey "LegalCopyright" "LinuxDave and family"
Page directory
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section
 SetShellVarContext current
 SetOutPath "$INSTDIR"
 File "${PAYLOAD}/The-Binding-of-Otto.html"
 File "${PAYLOAD}/Read-Me.txt"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateDirectory "$SMPROGRAMS\The Binding of Otto"
 CreateShortCut "$SMPROGRAMS\The Binding of Otto\Play The Binding of Otto.lnk" "$INSTDIR\The-Binding-of-Otto.html"
 CreateShortCut "$SMPROGRAMS\The Binding of Otto\Uninstall.lnk" "$INSTDIR\Uninstall.exe"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LinuxDaveBindingOfOtto" "DisplayName" "The Binding of Otto"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LinuxDaveBindingOfOtto" "DisplayVersion" "0.5.0"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LinuxDaveBindingOfOtto" "Publisher" "LinuxDave and family"
 WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LinuxDaveBindingOfOtto" "UninstallString" '$\"$INSTDIR\Uninstall.exe$\"'
SectionEnd
Section "Uninstall"
 SetShellVarContext current
 Delete "$INSTDIR\The-Binding-of-Otto.html"
 Delete "$INSTDIR\Read-Me.txt"
 Delete "$INSTDIR\Uninstall.exe"
 Delete "$SMPROGRAMS\The Binding of Otto\Play The Binding of Otto.lnk"
 Delete "$SMPROGRAMS\The Binding of Otto\Uninstall.lnk"
 RMDir "$SMPROGRAMS\The Binding of Otto"
 RMDir "$INSTDIR"
 DeleteRegKey HKCU "Software\Microsoft\Windows\CurrentVersion\Uninstall\LinuxDaveBindingOfOtto"
SectionEnd
