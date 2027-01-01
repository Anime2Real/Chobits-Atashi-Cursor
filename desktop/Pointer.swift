import AppKit

// This accessory app never takes focus. Only enable cursor replacement if
// WindowServer supports background cursor control and we can verify visibility.
// See https://github.com/brocketdesign/cat-cursor/blob/main/Sources/Overlay.swift
final class Pointer {
    typealias Connection = @convention(c) () -> Int32
    typealias Property = @convention(c) (Int32,Int32,CFString,CFTypeRef) -> Int32
    typealias Visibility = @convention(c) () -> UInt32
    private var visibility: Visibility?
    private(set) var ownsHide = false
    var available: Bool { visibility != nil }
    var visible: Bool { visibility?() != 0 }

    init() {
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

    func restore() {
        if ownsHide && CGDisplayShowCursor(CGMainDisplayID()) == .success { ownsHide=false }
    }

    func replace(_ active: Bool) {
        guard active && available else {restore();return}
        // Another foreground application can replace the cursor during a move.
        guard visible else {return}
        restore()
        if !ownsHide { ownsHide = CGDisplayHideCursor(CGMainDisplayID()) == .success }
    }
}
