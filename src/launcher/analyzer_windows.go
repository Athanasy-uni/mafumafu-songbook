package main

// WinRT JapanesePhoneticAnalyzer.GetWords (no MonoRuby). Only used for new
// lines. Reject rewritten or partial text so offsets cannot drift in the reader.
import (
	"runtime"
	"syscall"
	"unicode/utf16"
	"unsafe"
)

var combase = syscall.NewLazyDLL("combase.dll")
var roInit = combase.NewProc("RoInitialize")
var roDone = combase.NewProc("RoUninitialize")
var hNew = combase.NewProc("WindowsCreateString")
var hDelete = combase.NewProc("WindowsDeleteString")
var copyMemory = syscall.NewLazyDLL("kernel32.dll").NewProc("RtlMoveMemory")
var hRaw = combase.NewProc("WindowsGetStringRawBuffer")
var activate = combase.NewProc("RoGetActivationFactory")

type inspectable struct{ vt *[9]uintptr }

func (o *inspectable) release() { syscall.SyscallN(o.vt[2], uintptr(unsafe.Pointer(o))) }
func newString(s string) uintptr {
	v := utf16.Encode([]rune(s))
	var h uintptr
	if len(v) == 0 {
		return 0
	}
	r, _, _ := hNew.Call(uintptr(unsafe.Pointer(&v[0])), uintptr(len(v)), uintptr(unsafe.Pointer(&h)))
	if int32(r) < 0 {
		return 0
	}
	return h
}
func (o *inspectable) text(slot int) string {
	var h uintptr
	r, _, _ := syscall.SyscallN(o.vt[slot], uintptr(unsafe.Pointer(o)), uintptr(unsafe.Pointer(&h)))
	if int32(r) < 0 || h == 0 {
		return ""
	}
	defer hDelete.Call(h)
	var n uint32
	p, _, _ := hRaw.Call(h, uintptr(unsafe.Pointer(&n)))
	if p == 0 || n == 0 {
		return ""
	}
	buf := make([]uint16, n)
	copyMemory.Call(uintptr(unsafe.Pointer(&buf[0])), p, uintptr(n)*2)
	return string(utf16.Decode(buf))
}
func nativeWords(s string) ([]word, bool) {
	runtime.LockOSThread()
	defer runtime.UnlockOSThread()
	if roInit.Find() != nil {
		return nil, false
	}
	r, _, _ := roInit.Call(1)
	if int32(r) < 0 {
		return nil, false
	}
	defer roDone.Call()
	class := newString("Windows.Globalization.JapanesePhoneticAnalyzer")
	if class == 0 {
		return nil, false
	}
	defer hDelete.Call(class)
	guid := syscall.GUID{Data1: 0x88ab9e90, Data2: 0x93de, Data3: 0x41b2, Data4: [8]byte{0xb4, 0xd5, 0x8e, 0xdb, 0x22, 0x7f, 0xd1, 0xc2}}
	var factory, view *inspectable
	r, _, _ = activate.Call(class, uintptr(unsafe.Pointer(&guid)), uintptr(unsafe.Pointer(&factory)))
	if int32(r) < 0 || factory == nil {
		return nil, false
	}
	defer factory.release()
	input := newString(s)
	if input == 0 {
		return nil, false
	}
	defer hDelete.Call(input)
	r, _, _ = syscall.SyscallN(factory.vt[6], uintptr(unsafe.Pointer(factory)), input, uintptr(unsafe.Pointer(&view)))
	if int32(r) < 0 || view == nil {
		return nil, false
	}
	defer view.release()
	var n uint32
	r, _, _ = syscall.SyscallN(view.vt[7], uintptr(unsafe.Pointer(view)), uintptr(unsafe.Pointer(&n)))
	if int32(r) < 0 || n == 0 || n > uint32(len(s)) {
		return nil, false
	}
	words := make([]word, 0, n)
	pos := 0
	for i := uint32(0); i < n; i++ {
		var token *inspectable
		r, _, _ = syscall.SyscallN(view.vt[6], uintptr(unsafe.Pointer(view)), uintptr(i), uintptr(unsafe.Pointer(&token)))
		if int32(r) < 0 || token == nil {
			return nil, false
		}
		surface, y := token.text(6), token.text(7)
		token.release()
		if len(surface) == 0 || len(surface) > len(s) || surface != s[:len(surface)] {
			return nil, false
		}
		s = s[len(surface):]
		end := pos + len(utf16.Encode([]rune(surface)))
		words = append(words, word{pos, end, y})
		pos = end
	}
	return words, s == ""
}
