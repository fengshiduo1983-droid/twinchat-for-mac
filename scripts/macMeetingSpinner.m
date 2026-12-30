#import <AppKit/AppKit.h>

// Minimal stable Node-API ABI for a main-process-only addon. No V8 headers.
typedef void *TwinValue;
extern int napi_get_cb_info(TwinValue, TwinValue, size_t *, TwinValue *, TwinValue *, TwinValue *);
extern int napi_get_buffer_info(TwinValue, TwinValue, void **, size_t *);
extern int napi_get_value_int32(TwinValue, TwinValue, int32_t *);
extern int napi_create_function(TwinValue, const char *, size_t, TwinValue (*)(TwinValue, TwinValue), void *, TwinValue *);

@interface TwinMeetingCover : NSView
@end
@implementation TwinMeetingCover
- (BOOL)isOpaque { return YES; }
- (void)drawRect:(NSRect)rect {
  [[NSColor colorWithWhite:0.93 alpha:1] setFill];
  NSRectFill(rect);
}
@end

static TwinValue update(TwinValue env, TwinValue info) {
  TwinValue args[2];
  size_t count = 2, length = 0;
  void *data = NULL;
  int32_t phase;
  if (![NSThread isMainThread] || napi_get_cb_info(env, info, &count, args, NULL, NULL)
      || count != 2 || napi_get_buffer_info(env, args[0], &data, &length)
      || length != sizeof(void *) || napi_get_value_int32(env, args[1], &phase)) return NULL;
  // Only BrowserWindow.getNativeWindowHandle() from the main process is accepted.
  NSView *host = (__bridge NSView *)*(void **)data;
  TwinMeetingCover *cover = nil;
  for (NSView *view in host.subviews)
    if ([view isKindOfClass:TwinMeetingCover.class]) cover = (TwinMeetingCover *)view;
  if (!phase) {
    [cover removeFromSuperview];
    return NULL;
  }
  if (!cover) {
    cover = [[TwinMeetingCover alloc] initWithFrame:host.bounds];
    cover.autoresizingMask = NSViewWidthSizable | NSViewHeightSizable;
    [host addSubview:cover positioned:NSWindowAbove relativeTo:nil];
  }
  if (phase == 2 && !cover.subviews.count) {
    NSProgressIndicator *spinner = [[NSProgressIndicator alloc] initWithFrame:NSZeroRect];
    spinner.style = NSProgressIndicatorStyleSpinning;
    spinner.controlSize = NSControlSizeRegular;
    spinner.indeterminate = YES;
    [spinner sizeToFit];
    [spinner setFrameOrigin:NSMakePoint(NSMidX(cover.bounds)-NSMidX(spinner.bounds),
                                        NSMidY(cover.bounds)-NSMidY(spinner.bounds))];
    spinner.autoresizingMask = NSViewMinXMargin | NSViewMaxXMargin | NSViewMinYMargin | NSViewMaxYMargin;
    [cover addSubview:spinner];
    [spinner startAnimation:nil];
  }
  return NULL;
}
TwinValue napi_register_module_v1(TwinValue env, TwinValue exports) {
  TwinValue fn;
  return napi_create_function(env, "update", 6, update, NULL, &fn) ? exports : fn;
}
