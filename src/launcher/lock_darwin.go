package main

import (
	"os"
	"syscall"
)

func acquire(r *os.Root) (func(), error) {
	d, err := r.Open("data")
	if err != nil {
		return nil, err
	}
	if err = syscall.Flock(int(d.Fd()), syscall.LOCK_EX); err != nil {
		d.Close()
		return nil, err
	}
	return func() { syscall.Flock(int(d.Fd()), syscall.LOCK_UN); d.Close() }, nil
}
