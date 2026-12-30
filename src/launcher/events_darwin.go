package main

/*
#cgo CFLAGS: -x objective-c -fblocks
#cgo LDFLAGS: -framework AppKit
#import <AppKit/AppKit.h>

extern void songbookOpen(void);

@interface SongbookDelegate : NSObject <NSApplicationDelegate>
@end
@implementation SongbookDelegate
- (void)applicationDidFinishLaunching:(NSNotification *)notification {
    songbookOpen();
}
- (BOOL)applicationShouldHandleReopen:(NSApplication *)app hasVisibleWindows:(BOOL)visible {
    songbookOpen();
    return NO;
}
@end

// Look up the HTTP handler without launching it or opening a URL.
static NSString *defaultBrowserID(void) {
    NSWorkspace *ws = [NSWorkspace sharedWorkspace];
    NSURL *app = [ws URLForApplicationToOpenURL:[NSURL URLWithString:@"http://127.0.0.1/"]];
    return app ? [[NSBundle bundleWithURL:app] bundleIdentifier] : nil;
}
static char *browserID(void) {
    @autoreleasepool {
        NSString *bid = defaultBrowserID();
        return strdup(bid ? [bid UTF8String] : "");
    }
}
static void activateBrowser(void) {
    dispatch_async(dispatch_get_main_queue(), ^{
        NSString *bid = defaultBrowserID();
        if (!bid) return;
        NSRunningApplication *browser = [[NSRunningApplication runningApplicationsWithBundleIdentifier:bid] firstObject];
        if (!browser) return;
        if (@available(macOS 14.0, *)) [NSApp yieldActivationToApplication:browser];
        [browser activateWithOptions:0];
    });
}
static void runSongbook(void) {
    @autoreleasepool {
        NSApplication *app = [NSApplication sharedApplication];
        SongbookDelegate *delegate = [[SongbookDelegate alloc] init];
        [app setActivationPolicy:NSApplicationActivationPolicyAccessory];
        [app setDelegate:delegate];
        [app run];
        [app setDelegate:nil];
        [delegate release];
    }
}
static void stopSongbook(void) {
    dispatch_async(dispatch_get_main_queue(), ^{
        [NSApp stop:nil];
        // Wake the loop if the last tab was closed while Finder was idle.
        [NSApp postEvent:[NSEvent otherEventWithType:NSEventTypeApplicationDefined
            location:NSZeroPoint modifierFlags:0 timestamp:0 windowNumber:0
            context:nil subtype:0 data1:0 data2:0] atStart:YES];
    });
}
*/
import "C"

import (
	"runtime"
	"unsafe"
)

func defaultBrowser() string {
	id := C.browserID()
	defer C.free(unsafe.Pointer(id))
	return C.GoString(id)
}

func init() {
	runtime.LockOSThread()
	interactiveLoop = func(root string, life *lifetime, open func() error, serve func() error) error {
		action := finderAction{life: life, open: open, focus: func() bool { return focusReader(defaultBrowser(), root) }, activate: func() { C.activateBrowser() }}
		openFromFinder = action.handle
		done := make(chan error, 1)
		go func() {
			done <- serve()
			C.stopSongbook()
		}()
		C.runSongbook()
		return <-done
	}
}
