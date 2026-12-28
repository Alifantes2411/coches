; Instalador para Windows. Lo llama tools/escritorio.mjs, que le pasa ORIGEN, SALIDA, VERSION, KB y las listas de archivos
Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 64
!include "MUI2.nsh"
!include "FileFunc.nsh"
!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\Coches"
Name "The Last Tenth"
Caption "The Last Tenth ${VERSION}"
OutFile "${SALIDA}"
RequestExecutionLevel user ; se instala solo para ti: no pide permisos de administrador
InstallDir "$LOCALAPPDATA\Programs\Coches"
InstallDirRegKey HKCU "Software\Coches" "Carpeta"
BrandingText "The Last Tenth ${VERSION}"
VIProductVersion "${VERSION}.0"
VIAddVersionKey "ProductName" "The Last Tenth"
VIAddVersionKey "FileDescription" "Instalador de The Last Tenth"
VIAddVersionKey "FileVersion" "${VERSION}"
VIAddVersionKey "LegalCopyright" ""
!define MUI_ICON "${ICONO}"
!define MUI_UNICON "${ICONO}"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "The Last Tenth ${VERSION}"
!define MUI_PAGE_CUSTOMFUNCTION_PRE saltar
!insertmacro MUI_PAGE_WELCOME
!define MUI_PAGE_CUSTOMFUNCTION_PRE saltar
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!define MUI_FINISHPAGE_RUN "$INSTDIR\Coches.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Jugar ahora"
!define MUI_PAGE_CUSTOMFUNCTION_PRE saltar
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

; /ACTUALIZAR lo pone el propio juego: sin preguntas, solo la barra de progreso, y al acabar se vuelve a abrir
Var Actualiza
Function .onInit
  StrCpy $Actualiza 0
  ${GetParameters} $R0
  ClearErrors
  ${GetOptions} $R0 "/ACTUALIZAR" $R1
  IfErrors +3
  StrCpy $Actualiza 1
  SetAutoClose true
FunctionEnd
Function saltar
  StrCmp $Actualiza 1 0 +2
  Abort
FunctionEnd
Function .onInstSuccess
  StrCmp $Actualiza 1 0 +2
  Exec '"$INSTDIR\Coches.exe"'
FunctionEnd

; con el juego abierto, Windows no deja cambiar ni borrar el programa: se pide cerrarlo antes
!macro CERRADO un
Function ${un}cerrado
  otra:
  IfFileExists "$INSTDIR\Coches.exe" 0 libre
  ClearErrors
  FileOpen $0 "$INSTDIR\Coches.exe" a
  IfErrors 0 cerrar
  MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "The Last Tenth está abierto. Ciérralo y pulsa Reintentar." /SD IDCANCEL IDRETRY otra
  SetErrorLevel 2
  Quit
  cerrar:
  FileClose $0
  libre:
FunctionEnd
!macroend
!insertmacro CERRADO ""
!insertmacro CERRADO "un."

Section
  ; al actualizar, el juego se está cerrando: se le da medio minuto antes de preguntar
  StrCmp $Actualiza 1 0 listo
  StrCpy $R2 0
  espera:
  ClearErrors
  FileOpen $0 "$INSTDIR\Coches.exe" a
  IfErrors 0 suelto
  Sleep 500
  IntOp $R2 $R2 + 1
  IntCmp $R2 60 listo espera listo
  suelto:
  FileClose $0
  listo:
  Call cerrado
  !include "${LISTA}"
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  ; el juego se llamaba Coches: fuera los accesos con el nombre antiguo
  Delete "$DESKTOP\Coches.lnk"
  Delete "$SMPROGRAMS\Coches.lnk"
  ; el icono va en su propio archivo: el del programa, Windows lo recuerda por la ruta y seguiría saliendo el antiguo
  CreateShortCut "$DESKTOP\The Last Tenth.lnk" "$INSTDIR\Coches.exe" "" "$INSTDIR\resources\app\the-last-tenth.ico" 0
  CreateShortCut "$SMPROGRAMS\The Last Tenth.lnk" "$INSTDIR\Coches.exe" "" "$INSTDIR\resources\app\the-last-tenth.ico" 0
  WriteRegStr HKCU "Software\Coches" "Carpeta" "$INSTDIR"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "The Last Tenth"
  WriteRegStr HKCU "${CLAVE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\resources\app\the-last-tenth.ico"
  WriteRegStr HKCU "${CLAVE}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${CLAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegStr HKCU "${CLAVE}" "QuietUninstallString" '"$INSTDIR\Desinstalar.exe" /S'
  WriteRegDWORD HKCU "${CLAVE}" "EstimatedSize" ${KB}
  WriteRegDWORD HKCU "${CLAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLAVE}" "NoRepair" 1
  ; avisa a Windows de que vuelva a leer los iconos
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
  nsExec::Exec '"$SYSDIR\ie4uinit.exe" -show'
  Pop $0
SectionEnd

Section "Uninstall"
  Call un.cerrado
  ; solo lo que puso el instalador, uno a uno: si elegiste una carpeta con más cosas, no se tocan
  !include "${LISTA_BORRAR}"
  Delete "$DESKTOP\The Last Tenth.lnk"
  Delete "$SMPROGRAMS\The Last Tenth.lnk"
  Delete "$DESKTOP\Coches.lnk"
  Delete "$SMPROGRAMS\Coches.lnk"
  DeleteRegKey HKCU "${CLAVE}"
  DeleteRegKey HKCU "Software\Coches"
  MessageBox MB_YESNO|MB_ICONQUESTION|MB_DEFBUTTON2 "¿Borrar también tus ajustes, colores y piezas?" /SD IDNO IDNO fin
  RMDir /r "$APPDATA\Coches"
  fin:
SectionEnd
