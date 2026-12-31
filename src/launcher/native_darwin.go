package main

/*
#cgo LDFLAGS: -framework Foundation -framework CoreFoundation
#import <Foundation/Foundation.h>
#import <CoreFoundation/CoreFoundation.h>

// CFStringTokenizer and JS both use UTF-16 offsets.
static char *japaneseWords(const char *raw) {
 @autoreleasepool {
  NSString *line=[NSString stringWithUTF8String:raw];
  CFStringTokenizerRef tok=CFStringTokenizerCreate(NULL,(CFStringRef)line,CFRangeMake(0,line.length),
   kCFStringTokenizerUnitWord,(CFLocaleRef)[NSLocale localeWithLocaleIdentifier:@"ja_JP"]);
  if (!tok) return NULL;
  NSMutableArray *arr=[NSMutableArray array];
  while(CFStringTokenizerAdvanceToNextToken(tok)){
   CFRange r=CFStringTokenizerGetCurrentTokenRange(tok);
   NSString *s=[line substringWithRange:NSMakeRange(r.location,r.length)];
   NSString *y=@"";
   if([s rangeOfCharacterFromSet:[NSCharacterSet characterSetWithRange:NSMakeRange(0x3400,0xa000-0x3400)]].location!=NSNotFound){
    CFStringRef val=CFStringTokenizerCopyCurrentTokenAttribute(tok,kCFStringTokenizerAttributeLatinTranscription);
    if(val){
     y=[(NSString*)val stringByApplyingTransform:NSStringTransformLatinToHiragana reverse:NO] ?: @"";
     CFRelease(val);
    }
   }
   [arr addObject:@[@(r.location),@(r.length),s,y]];
  }
  CFRelease(tok);
  NSData *json=[NSJSONSerialization dataWithJSONObject:arr options:0 error:nil];
  if(!json) return NULL;
  return strndup(json.bytes,json.length);
 }
}
*/
import "C"

import (
	"encoding/json"
	"fmt"
	"strings"
	"unicode/utf16"
	"unsafe"
)

func segment(line string, known map[string]string, l lineTokens) (lineTokens, error) {
	n := len(utf16.Encode([]rune(line)))
	set := func(i int) { l.boundary[i>>3] |= 1 << (i & 7) }
	in := C.CString(line)
	defer C.free(unsafe.Pointer(in))
	res := C.japaneseWords(in)
	if res == nil {
		return l, fmt.Errorf("Japanese tokenizer unavailable")
	}
	defer C.free(unsafe.Pointer(res))
	l.native = make(map[int]string)
	var parts [][]any
	if err := json.Unmarshal([]byte(C.GoString(res)), &parts); err != nil {
		return l, err
	}
	units := utf16.Encode([]rune(line))
	for _, a := range parts {
		start := int(a[0].(float64))
		end := start + int(a[1].(float64))
		surface := a[2].(string)
		y := a[3].(string)
		if start < 0 || end > n || start >= end {
			return l, fmt.Errorf("invalid token offsets")
		}
		set(start)
		if validReading.MatchString(y) {
			l.native[start] = y
		}
		set(end)
		if end == start+1 && strings.Contains("のにはへをともがでやか", surface) {
			l.particles = append(l.particles, start)
		}
		// A single kanji may have only its verb-stem reading in the lyric
		// dictionary. For a new compound (e.g. 天文学者), prefer the native
		// reading of the suffix. Original lines never take this path.
		suffix := end == start+1 && start > 0 && units[start-1] >= 0x3400 && units[start-1] <= 0x9fff
		if (known[surface] == "" || suffix && known[surface] != y) && validReading.MatchString(y) {
			l.extra = append(l.extra, word{start, end, y})
		}
	}
	return l, nil
}
