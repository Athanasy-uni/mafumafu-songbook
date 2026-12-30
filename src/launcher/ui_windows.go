package main

import (
	"fmt"
	"os"
	"syscall"
	"unsafe"
)

func ptr(s string) *uint16 { p, _ := syscall.UTF16PtrFromString(s); return p }
func openURL(url string) error {
	fn := syscall.NewLazyDLL("shell32.dll").NewProc("ShellExecuteW")
	n, _, _ := fn.Call(0, uintptr(unsafe.Pointer(ptr("open"))), uintptr(unsafe.Pointer(ptr(url))), 0, 0, 1)
	if n <= 32 {
		return fmt.Errorf("ブラウザを開けません。%d", n)
	}
	return nil
}
func alert(msg string) {
	syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW").Call(0, uintptr(unsafe.Pointer(ptr(msg))), uintptr(unsafe.Pointer(ptr("まふまふ　歌詞集"))), 16)
}

func locateBook(dir string, interactive bool) (*os.Root, string, error) {
	return openBook(dir)
}
