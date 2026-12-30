package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"
)

func message(s string, icon uintptr) {
	m, _ := syscall.UTF16PtrFromString(s)
	title, _ := syscall.UTF16PtrFromString("Mafumafu Songbook")
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(title)), icon)
}
func main() {
	self, e := os.Executable()
	if e == nil {
		book := filepath.Dir(filepath.Dir(self))
		cmd := exec.Command(filepath.Join(book, "Songbook.exe"), "--repair-index")
		cmd.Dir = book
		e = cmd.Run()
	}
	if e != nil {
		message("検索索引を更新できません。フォルダ全体を展開し、書き込み権限を確認してください。\n修复失败，请确认已完整解压且文件夹可写。\nCould not rebuild the index. Extract the whole folder and check write access.", 16)
		os.Exit(1)
	}
	message("検索索引を再作成しました。ページを再読み込みしてください。\n索引已重建，请刷新页面。\nSearch index rebuilt. Reload the page.", 64)
}
