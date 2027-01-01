import AppKit
import ServiceManagement

struct Companion {
    var opacity = 100
    var avoidEdges = true
    var hideFullscreen = true
    var suppressed = false
    var dimmed = false
    var nextCheck = 0.0
    var fadeStart: Double?
    var lastTick = 0.0

    mutating func load(_ defaults: UserDefaults) {
        defaults.register(defaults:["opacity":100,"avoidEdges":true,"hideFullscreen":true])
        opacity = defaults.integer(forKey:"opacity")
        avoidEdges = defaults.bool(forKey:"avoidEdges")
        hideFullscreen = defaults.bool(forKey:"hideFullscreen")
    }

    func save(_ defaults: UserDefaults) {
        defaults.set(opacity,forKey:"opacity")
        defaults.set(avoidEdges,forKey:"avoidEdges")
        defaults.set(hideFullscreen,forKey:"hideFullscreen")
    }

    // Quartz uses a top-left origin on the primary display, including for
    // secondary displays positioned above or to the left of it.
    static func covers(_ window: CGRect, _ display: CGRect, primaryTop: CGFloat) -> Bool {
        let bounds = CGRect(x:display.minX,y:primaryTop-display.maxY,width:display.width,height:display.height)
        return window.insetBy(dx:-1,dy:-1).contains(bounds)
    }

    // Screenshot selectors can belong to a background helper. The Dock also
    // owns a permanent full-display window, so size alone isn't enough.
    static func captureOverlay(layer: Int, bundle: String?) -> Bool {
        let id = bundle?.lowercased() ?? ""
        if id == "com.apple.dock" || id == "com.apple.windowserver" {return false}
        if id == "com.apple.screencaptureui" || id == "com.apple.screencapture" {return true}
        guard layer > 0 else {return false}
        let hosts = ["com.tencent.xinwechat","com.tencent.qq","com.electron.lark","com.bytedance.lark"]
        return layer >= NSWindow.Level.popUpMenu.rawValue ||
            hosts.contains { id == $0 || id.hasPrefix($0 + ".") }
    }

    func shouldSuppress(on frame: CGRect) -> Bool {
        let front = NSWorkspace.shared.frontmostApplication?.processIdentifier
        let own = ProcessInfo.processInfo.processIdentifier
        guard let top = NSScreen.screens.first?.frame.maxY,
              let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID)
        else {return suppressed}
        for case let w as NSDictionary in windows as NSArray {
            guard let pid = w[kCGWindowOwnerPID] as? pid_t, pid != own,
                  let layer = w[kCGWindowLayer] as? Int, layer >= 0,
                  (w[kCGWindowAlpha] as? Double ?? 1) > 0,
                  let rect = w[kCGWindowBounds] as? NSDictionary,
                  let bounds = CGRect(dictionaryRepresentation:rect),
                  Self.covers(bounds,frame,primaryTop:top) else {continue}
            if hideFullscreen && pid == front && layer == 0 {return true}
            let bundle = NSRunningApplication(processIdentifier:pid)?.bundleIdentifier
            if Self.captureOverlay(layer:layer,bundle:bundle) {return true}
        }
        return false
    }

    var targetAlpha: CGFloat { suppressed ? 0 : CGFloat(opacity)/100 * (dimmed ? 0.16 : 1) }

    mutating func alpha(now:Double,current:CGFloat,crossed:Bool) -> CGFloat {
        let dt = min(0.1,max(0,now-lastTick))
        lastTick = now
        if crossed {fadeStart=now}
        if suppressed {fadeStart=nil;return 0}
        let goal = targetAlpha
        if let start=fadeStart {
            let u = min(1,max(0,(now-start-0.05)/0.20))
            if u>=1 {fadeStart=nil}
            return goal*u*u*(3-2*u)
        }
        if abs(goal-current)<0.002 {return goal}
        return current+(goal-current)*(1-exp(-dt*19))
    }
}

extension Desktop {
    func companionMenu(_ menu:NSMenu) {
        func option(_ parent:NSMenu,_ label:String,_ key:String,_ checked:Bool=false) -> NSMenuItem {
            let entry=parent.addItem(withTitle:label,action:#selector(selectItem(_:)),keyEquivalent:"")
            entry.target=self
            entry.representedObject=key
            entry.state=checked ? .on : .off
            return entry
        }
        menu.addItem(.separator())
        let levels=NSMenu()
        menu.addItem(withTitle:"透明度",action:nil,keyEquivalent:"").submenu=levels
        for n in [50,70,85,100] {
            option(levels,"\(n)%","opacity",companion.opacity==n).tag=n
        }
        _=option(menu,"避让菜单栏和 Dock","avoidEdges",companion.avoidEdges)
        _=option(menu,"全屏时自动隐藏","fullscreen",companion.hideFullscreen)
        let login=option(menu,"登录时启动","login")
        refreshLogin(login)
    }

    func refreshLogin(_ entry:NSMenuItem) {
        let state=SMAppService.mainApp.status
        entry.title=state == .requiresApproval ? "登录时启动 · 前往系统设置批准…" : "登录时启动"
        entry.state=state == .enabled ? .on : .off
    }

    func toggleLogin() {
        guard !testing else {return}
        let service=SMAppService.mainApp
        do {
            switch service.status {
            case .enabled: try service.unregister()
            case .requiresApproval: SMAppService.openSystemSettingsLoginItems()
            default:
                try service.register()
                if service.status == .requiresApproval {SMAppService.openSystemSettingsLoginItems()}
            }
        } catch {
            let alert=NSAlert()
            alert.messageText="无法更改登录启动项"
            alert.informativeText=error.localizedDescription
            alert.runModal()
        }
    }

    @objc func refreshDisplay() {resetPointer();companion.nextCheck=0;previous=nil}

    func updateCompanion(_ point:NSPoint, now:Double, crossed:Bool) {
        let frame=panel.frame
        if crossed || now>=companion.nextCheck {
            let suppress=companion.shouldSuppress(on:frame)
            // While moving, limit the time we can mistake an overlay for the desktop.
            companion.nextCheck=now+(suppress ? 0.18 : (now-movedAt<0.4 ? 0.12 : 0.75))
            if suppress != companion.suppressed {
                companion.suppressed=suppress
                resetPointer()
                configure()
            }
        }
        let visible=panel.screen?.visibleFrame ?? frame
        companion.dimmed=companion.avoidEdges && (trackingMenu || !visible.contains(point))
        if crossed || companion.dimmed {resetPointer()}
        let alpha=companion.alpha(now:now,current:panel.alphaValue,crossed:crossed)
        if panel.alphaValue != alpha {panel.alphaValue=alpha}
    }
}

// One toss per vertical gesture or wheel burst, never during momentum.
struct ScrollToss {
    private var last = -Double.infinity
    private var fired = -Double.infinity

    mutating func direction(time:Double, x:Double, y:Double, began:Bool, momentum:Bool) -> Int? {
        // Some trackpads begin with a zero-delta phase marker.
        if x==0 && y==0 {
            if began {last = -Double.infinity}
            return nil
        }
        let fresh = began || time-last>0.28
        last=time
        guard fresh, !momentum, abs(y)>abs(x), time-fired>1.05 else {return nil}
        fired=time
        return y>0 ? -1 : 1
    }
}

extension Desktop {
    func updateWheel() {
        guard wheelToss && ready && !paused && !testing else {
            if let monitor=wheelMonitor {NSEvent.removeMonitor(monitor);wheelMonitor=nil}
            return
        }
        guard wheelMonitor==nil else {return}
        wheelMonitor=NSEvent.addGlobalMonitorForEvents(matching:.scrollWheel) { [weak self] e in
            guard let self, self.ready, self.wheelToss, !self.paused, !self.trackingMenu,
                  !self.companion.dimmed, NSEvent.pressedMouseButtons==0,
                  e.modifierFlags.intersection([.control,.command,.option,.shift]).isEmpty,
                  let dir=self.scroll.direction(time:e.timestamp,x:e.scrollingDeltaX,y:e.scrollingDeltaY,
                      began:e.phase.contains(.began),momentum:!e.momentumPhase.isEmpty) else {return}
            self.resetPointer()
            self.view.evaluateJavaScript("window.atashi.action('wheel',\(dir))")
        }
    }

    func setHidden(_ value:Bool, seconds:TimeInterval?=nil) {
        revealTimer?.invalidate()
        revealTimer=nil
        hidden=value
        if hidden { panel.orderOut(nil) } else { panel.orderFrontRegardless() }
        if let seconds {
            let timer=Timer(fire:Date().addingTimeInterval(seconds),interval:0,repeats:false) { [weak self] _ in
                self?.setHidden(false)
                self?.configure()
                self?.menu()
            }
            RunLoop.main.add(timer,forMode:.common)
            revealTimer=timer
        }
        updateTimer()
    }

    func resetSettings() {
        resetPointer()
        height=Self.defaultHeight
        distance=48
        verticalGap=24
        clickJump=true
        replaceCursor=true
        trail=true
        audio=false
        purple=false
        wheelToss=false
        companion.opacity=100
        companion.avoidEdges=true
        companion.hideFullscreen=true
        refreshDisplay()
    }

    func showInfo() {
        let alert=NSAlert()
        alert.messageText="Atashi · v"+release
        alert.informativeText="《Chobits》非官方同人作品，角色相关权利归原权利人所有。\n\n移动鼠标追星，轻晃抚摸。点击会穿透角色。可选的滚轮抛星不会拦截滚动。\n\n指针和滚动数据仅在本机处理。"
        alert.addButton(withTitle:"好")
        alert.addButton(withTitle:"项目主页")
        if alert.runModal() == .alertSecondButtonReturn {openProject("")}
    }

    func openProject(_ path:String) {
        if let url=URL(string:"https://github.com/Anime2Real/Chobits-Atashi-Cursor"+path) {
            NSWorkspace.shared.open(url)
        }
    }
}
