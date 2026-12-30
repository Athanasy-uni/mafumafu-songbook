package main

import (
	"os"
	"syscall"
	"unsafe"
)

var lockFileEx = syscall.NewLazyDLL("kernel32.dll").NewProc("LockFileEx")

// Synchronous, exclusive byte-range lock shared by editing and repair.
// Windows releases the lock on handle close, including after process failure.
func acquire(root *os.Root) (func(), error) {
	f, e := root.OpenFile("data/.songbook.lock", os.O_CREATE|os.O_RDWR, 0600)
	if e != nil {
		return nil, e
	}
	var o syscall.Overlapped
	ok, _, err := lockFileEx.Call(f.Fd(), 2, 0, 1, 0, uintptr(unsafe.Pointer(&o)))
	if ok == 0 {
		f.Close()
		return nil, err
	}
	return func() { f.Close() }, nil
}
