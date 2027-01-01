import AppKit

// This accessory app never takes focus. Only enable cursor replacement if
// WindowServer supports background cursor control and we can verify visibility.
// See https://github.com/brocketdesign/cat-cursor/blob/main/Sources/Overlay.swift
final class Pointer {
    typealias Connection = @convention(c) () -> Int32
    typealias Property = @convention(c) (Int32,Int32,CFString,CFTypeRef) -> Int32
    typealias Visibility = @convention(c) () -> UInt32
    private var visibility: Visibility?
    private let lock = NSLock()
    private var hiddenByUs = false
    private var expiry: DispatchTime = .now()
    private let watchdog = DispatchSource.makeTimerSource(queue: .global(qos:.userInitiated))
    var ownsHide: Bool { lock.withLock { hiddenByUs } }
    var available: Bool { visibility != nil }
    var visible: Bool { visibility?() != 0 }

    private var hide: () -> Bool = { CGDisplayHideCursor(CGMainDisplayID()) == .success }
    private var show: () -> Bool = { CGDisplayShowCursor(CGMainDisplayID()) == .success }

    init(simulated: Bool = false) {
        watchdog.setEventHandler { [weak self] in
            guard let self else {return}
            self.lock.withLock {
                guard self.hiddenByUs else {return}
                if DispatchTime.now() >= self.expiry { self.releaseHide() }
                else { self.watchdog.schedule(deadline:self.expiry) }
            }
        }
        watchdog.resume()
        if simulated {
            visibility = { 1 }
            hide = { true }
            var attempts=0
            show = { attempts+=1;return attempts>1 }
            return
        }
        guard let lib = dlopen(nil, RTLD_LAZY),
              let read = dlsym(lib,"CGCursorIsVisible"),
              let write = dlsym(lib,"CGSSetConnectionProperty"),
              let connection = dlsym(lib,"CGSMainConnectionID") ?? dlsym(lib,"_CGSDefaultConnection") else { return }
        let id = unsafeBitCast(connection,to:Connection.self)()
        let setProperty = unsafeBitCast(write,to:Property.self)
        if setProperty(id,id,"SetsCursorInBackground" as CFString,kCFBooleanTrue) == 0 {
            visibility = unsafeBitCast(read,to:Visibility.self)
        }
    }

    deinit { restore(); watchdog.cancel() }

    // Balance only our own hide. Retry failed restores even if polling has
    // stopped (sleep, hidden panel or a blocked main run loop).
    private func releaseHide() {
        guard hiddenByUs else {return}
        if show() {
            hiddenByUs=false
            watchdog.schedule(deadline:.distantFuture)
        } else {
            expiry = .now() + .milliseconds(100)
            watchdog.schedule(deadline:expiry)
        }
    }

    func restore() { lock.withLock { releaseHide() } }

    func replace(_ active: Bool) {
        lock.withLock {
            guard active && available else {releaseHide();return}
            if visible {
                releaseHide()
                if !hiddenByUs { hiddenByUs = hide() }
            }
            // Require fresh main-thread activity while the star covers the pointer.
            if hiddenByUs {
                expiry = .now() + .milliseconds(350)
                watchdog.schedule(deadline:expiry)
            }
        }
    }
}
