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

    static func fullscreen(on frame: CGRect) -> Bool {
        guard let pid = NSWorkspace.shared.frontmostApplication?.processIdentifier,
              pid != ProcessInfo.processInfo.processIdentifier,
              let top = NSScreen.screens.first?.frame.maxY,
              let windows = CGWindowListCopyWindowInfo([.optionOnScreenOnly,.excludeDesktopElements],kCGNullWindowID) as? [[String:Any]] else {return false}
        for w in windows where w[kCGWindowOwnerPID as String] as? pid_t == pid &&
                               w[kCGWindowLayer as String] as? Int == 0 {
            guard let rect = w[kCGWindowBounds as String] as? NSDictionary,
                  let bounds = CGRect(dictionaryRepresentation:rect) else {continue}
            if covers(bounds,frame,primaryTop:top) {return true}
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

    @objc func refreshDisplay() {companion.nextCheck=0;previous=nil}

    func updateCompanion(_ point:NSPoint, now:Double, crossed:Bool) {
        if !crossed && point==previous && now<companion.nextCheck && companion.fadeStart==nil &&
           !trackingMenu && panel.alphaValue==companion.targetAlpha {return}
        let frame=panel.frame
        if crossed || now>=companion.nextCheck {
            companion.nextCheck=now+0.75
            let suppress=companion.hideFullscreen && Companion.fullscreen(on:frame)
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
