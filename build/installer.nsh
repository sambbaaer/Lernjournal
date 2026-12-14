; Nur die Installation pro Benutzer registriert die beiden Startwege.
!macro customInstall
  WriteRegStr HKCU "Software\Classes\lernjournal" "" "URL:Lernjournal"
  WriteRegStr HKCU "Software\Classes\lernjournal" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\lernjournal\DefaultIcon" "" '"$appExe",0'
  WriteRegStr HKCU "Software\Classes\lernjournal\shell\open\command" "" '"$appExe" -- "%1"'

  ; Eine bestehende Standardanwendung belassen.
  ReadRegStr $0 HKCU "Software\Classes\.ajournal" ""
  StrCmp $0 "" 0 +2
  WriteRegStr HKCU "Software\Classes\.ajournal" "" "Lernjournal.Archive"
  WriteRegNone HKCU "Software\Classes\.ajournal\OpenWithProgids" "Lernjournal.Archive"
  WriteRegStr HKCU "Software\Classes\Lernjournal.Archive" "" "Lernjournal-Projekt"
  WriteRegStr HKCU "Software\Classes\Lernjournal.Archive\DefaultIcon" "" '"$INSTDIR\resources\ajournal.ico",0'
  WriteRegStr HKCU "Software\Classes\Lernjournal.Archive\shell\open" "" "In Lernjournal importieren"
  WriteRegStr HKCU "Software\Classes\Lernjournal.Archive\shell\open\command" "" '"$appExe" -- "%1"'
!macroend

!macro customUnInstall
  ; Eine inzwischen von einer anderen Installation übernommene Zuordnung belassen.
  ReadRegStr $0 HKCU "Software\Classes\lernjournal\shell\open\command" ""
  StrCmp $0 '"$INSTDIR\Lernjournal.exe" -- "%1"' 0 +2
  DeleteRegKey HKCU "Software\Classes\lernjournal"
  ReadRegStr $0 HKCU "Software\Classes\Lernjournal.Archive\shell\open\command" ""
  StrCmp $0 '"$INSTDIR\Lernjournal.exe" -- "%1"' 0 ljDone
  DeleteRegKey HKCU "Software\Classes\Lernjournal.Archive"
  DeleteRegValue HKCU "Software\Classes\.ajournal\OpenWithProgids" "Lernjournal.Archive"
  DeleteRegKey /ifempty HKCU "Software\Classes\.ajournal\OpenWithProgids"
  ReadRegStr $0 HKCU "Software\Classes\.ajournal" ""
  StrCmp $0 "Lernjournal.Archive" 0 ljDone
  DeleteRegValue HKCU "Software\Classes\.ajournal" ""
  DeleteRegKey /ifempty HKCU "Software\Classes\.ajournal"
  ljDone:
!macroend
