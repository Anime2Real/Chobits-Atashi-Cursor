import AppKit
import WebKit

final class Overlay: NSPanel {
    override var canBecomeKey: Bool { false }
    override var canBecomeMain: Bool { false }
}

final class Desktop: NSObject, NSApplicationDelegate, WKNavigationDelegate, WKScriptMessageHandler, NSMenuDelegate {
    let testing = CommandLine.arguments.contains("--check")
    let defaults = UserDefaults.standard
    let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.squareLength)
    let panel = Overlay(contentRect: .zero, styleMask: [.borderless,.nonactivatingPanel],
                        backing: .buffered, defer: false)
    let view: WKWebView = {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.mediaTypesRequiringUserActionForPlayback = []
        return WKWebView(frame: .zero, configuration: config)
    }()
    let pointer = Pointer()
    var replaceCursor = true, trackingMenu = false, sawCoverage = false
    var coveredAt = -Double.infinity, movedAt = -Double.infinity
    var clickJump = true
    var distance = 48
    var verticalGap = 24
    var height = 132, trail = true, audio = false, hidden = false
    var timer: Timer?
    var previous: NSPoint?
    var pressed = false, ready = false, busy = false
    var failures = 0
    var message = "正在加载…"

    func applicationDidFinishLaunching(_ notification: Notification) {
        if !testing {
            defaults.register(defaults: ["clickJump":true,"height":132,"trail":true,"distance":48,"replaceCursor":true])
            replaceCursor = defaults.bool(forKey:"replaceCursor")
            clickJump = defaults.bool(forKey:"clickJump")
            distance = defaults.integer(forKey:"distance")
            verticalGap = defaults.object(forKey:"verticalGap") as? Int ?? (distance == 0 ? 0 : 24)
            height = defaults.integer(forKey:"height")
            trail = defaults.bool(forKey:"trail")
            audio = defaults.bool(forKey:"audio")
        }
        status.button?.image = NSImage(systemSymbolName:"star.fill",accessibilityDescription:"Atashi")
        status.button?.toolTip = "Atashi · V3.0"
        menu()
        panel.level = .floating
        panel.isOpaque = false
        panel.backgroundColor = .clear
        panel.hasShadow = false
        panel.ignoresMouseEvents = true
        panel.hidesOnDeactivate = false
        panel.collectionBehavior = [.canJoinAllSpaces,.fullScreenAuxiliary,.ignoresCycle,.stationary]
        view.setValue(false, forKey:"drawsBackground")
        view.underPageBackgroundColor = .clear
        view.navigationDelegate = self
        view.configuration.userContentController.add(self,name:"starCoverage")
        let events=NSWorkspace.shared.notificationCenter
        for note in [NSWorkspace.willSleepNotification, NSWorkspace.sessionDidResignActiveNotification,
                     NSWorkspace.screensDidSleepNotification] {
            events.addObserver(self,selector:#selector(resetPointer),name:note,object:nil)
        }
        panel.contentView = view
        panel.setFrame(screen().frame, display:false)
        panel.orderFrontRegardless()
        let page = Bundle.main.url(forResource:"pet",withExtension:"html")!
        view.loadFileURL(page,allowingReadAccessTo:page.deletingLastPathComponent())
        if testing { DispatchQueue.main.asyncAfter(deadline:.now()+16){ exit(2) } }
    }

    func screen() -> NSScreen {
        let p = NSEvent.mouseLocation
        return NSScreen.screens.first { $0.frame.contains(p) } ?? NSScreen.main!
    }

    func menu() {
        let m = NSMenu()
        m.delegate=self
        func item(_ title:String,_ key:String,_ checked:Bool=false) {
            let i = m.addItem(withTitle:title,action:#selector(selectItem(_:)),keyEquivalent:"")
            i.target = self
            i.representedObject = key
            i.state = checked ? .on : .off
            if key=="quit" { i.keyEquivalent="q" }
        }
        m.addItem(withTitle:"Atashi   ·   3.0 预览版",action:nil,keyEquivalent:"")
        if !ready { m.addItem(withTitle:message,action:nil,keyEquivalent:"") }
        m.addItem(.separator())
        item(hidden ? "显示 Atashi" : "隐藏 Atashi","toggle")
        if !hidden && ready {
            item("跳一下","jump")
            item("抛星星","toss")
            m.addItem(.separator())
            for (n,title) in [(96,"小"),(132,"中"),(184,"大")] {
                item("角色大小   ·   "+title,String(n),height==n)
            }
            m.addItem(.separator())
            let offset = m.addItem(withTitle:"鼠标偏移距离",action:nil,keyEquivalent:"")
            let axes = NSMenu()
            offset.submenu=axes
            func axis(_ title:String,_ key:String,_ current:Int,_ standard:Int,_ values:[Int]) {
                let options=NSMenu()
                axes.addItem(withTitle:title,action:nil,keyEquivalent:"").submenu=options
                for n in values {
                    let label = "\(n) pt" + (n == 0 ? " · 不偏移" : n == standard ? " · 默认" : "")
                    let i=options.addItem(withTitle:label,action:#selector(selectItem(_:)),keyEquivalent:"")
                    i.target=self
                    i.representedObject=key
                    i.tag=n
                    i.state = current == n ? .on : .off
                }
            }
            axis("水平距离","offset",distance,48,[0,24,48,72,96,120])
            axis("竖直留白","verticalGap",verticalGap,24,[0,12,24,36,48,72,96,120])
            if pointer.available {
                item("移动时隐藏系统光标","cursor",replaceCursor)
            } else {
                m.addItem(withTitle:"系统不支持隐藏光标",action:nil,keyEquivalent:"")
            }
            item("点击时跳跃","clickJump",clickJump)
            item("星光拖尾","trail",trail)
            item("互动音效","audio",audio)
        }
        m.addItem(.separator())
        item("退出 Atashi","quit")
        status.menu = m
    }

    @objc func selectItem(_ sender:NSMenuItem) {
        guard let key=sender.representedObject as? String else {return}
        switch key {
        case "quit": NSApp.terminate(nil);return
        case "toggle":
            hidden.toggle()
            if hidden { panel.orderOut(nil) } else { panel.orderFrontRegardless() }
            updateTimer()
        case "offset": distance=sender.tag
        case "verticalGap": verticalGap=sender.tag
        case "clickJump": clickJump.toggle()
        case "cursor": replaceCursor.toggle();resetPointer()
        case "trail": trail.toggle()
        case "audio": audio.toggle()
        case "jump","toss":
            view.evaluateJavaScript("window.atashi.action('\(key)')")
            return
        default: if let n=Int(key){height=n}
        }
        if !testing {
            defaults.set(replaceCursor,forKey:"replaceCursor")
            defaults.set(clickJump,forKey:"clickJump")
            defaults.set(distance,forKey:"distance")
            defaults.set(verticalGap,forKey:"verticalGap")
            defaults.set(height,forKey:"height")
            defaults.set(trail,forKey:"trail")
            defaults.set(audio,forKey:"audio")
        }
        configure()
        menu()
    }

    func configure() {
        previous=nil
        if ready { view.evaluateJavaScript("window.atashi.configure(\(height),\(trail),\(audio),\(hidden),\(distance),\(verticalGap),\(clickJump))") }
    }
    @objc func resetPointer() {
        movedAt = -Double.infinity
        coveredAt = -Double.infinity
        pointer.restore()
    }
    func applicationWillTerminate(_ notification: Notification) { resetPointer() }
    func menuWillOpen(_ menu: NSMenu) { trackingMenu=true;resetPointer() }
    func menuDidClose(_ menu: NSMenu) { trackingMenu=false;resetPointer() }
    func userContentController(_ controller:WKUserContentController,didReceive msg:WKScriptMessage) {
        guard msg.frameInfo.isMainFrame, msg.name=="starCoverage" else { return }
        if testing && msg.body as? Bool == true { sawCoverage=true }
        coveredAt = msg.body as? Bool == true ? ProcessInfo.processInfo.systemUptime : -Double.infinity
        updateCursor()
    }
    func updateCursor() {
        let now=ProcessInfo.processInfo.systemUptime
        // Expire on a stalled web process, and restore at rest even at zero offset.
        let live = now-coveredAt < 0.32 && now-movedAt < 1.6
        pointer.replace(!testing && !pressed && live && ready && replaceCursor && !hidden && !trackingMenu
            && panel.isVisible && panel.occlusionState.contains(.visible)
            && panel.screen?.visibleFrame.contains(NSEvent.mouseLocation)==true)
    }
    func updateTimer() {
        resetPointer()
        timer?.invalidate()
        guard ready && !hidden && !testing else {return}
        let t=Timer(timeInterval:1/60,repeats:true){ [weak self] _ in self?.poll() }
        t.tolerance=0.002
        RunLoop.main.add(t,forMode:.common)
        timer=t
    }
    func poll() {
        defer { updateCursor() }
        guard !busy && !hidden && ready else {return}
        let point=NSEvent.mouseLocation
        if let previous,point != previous {movedAt=ProcessInfo.processInfo.systemUptime}
        let down=NSEvent.pressedMouseButtons & 1 != 0
        if point==previous && down==pressed {return}
        let frame=screen().frame
        let changed=panel.frame != frame
        if changed {panel.setFrame(frame,display:true)}
        previous=point
        pressed=down
        busy=true
        view.evaluateJavaScript("window.atashi.move(\(point.x-frame.minX),\(frame.maxY-point.y),\(down),\(changed))"){
            [weak self] _,_ in self?.busy=false
        }
    }
    func applicationDidChangeScreenParameters(_ notification:Notification) { previous=nil }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView) {
        ready=false
        busy=false
        failures+=1
        updateTimer()
        if failures<=2 { webView.reload() } else { message="渲染中断，请重新打开";menu() }
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        view.evaluateJavaScript("typeof window.atashi === 'object'"){ [self] result,error in
            ready = result as? Bool == true
            if !ready {message="无法加载 3D 角色"}
            menu()
            configure()
            updateTimer()
            if testing {check()}
        }
    }
    func checkMenu() {
        func select(_ key:String) {
            let item=status.menu!.items.first { $0.representedObject as? String == key }!
            selectItem(item)
        }
        select("toggle")
        guard hidden && !panel.isVisible else {exit(7)}
        select("toggle")
        guard !hidden && panel.isVisible else {exit(8)}
        func choose(_ axis:String,_ value:Int) {
            guard let option=status.menu?.item(withTitle:"鼠标偏移距离")?.submenu?
                .item(withTitle:axis)?.submenu?.item(withTag:value) else {exit(10)}
            selectItem(option)
        }
        choose("水平距离",0)
        guard verticalGap == 24 else {exit(12)}
        choose("竖直留白",36)
        if pointer.available {
            select("cursor")
            guard !replaceCursor else {exit(11)}
            select("cursor")
        }
        select("clickJump")
        select("96")
        select("trail")
        select("toss")
        view.evaluateJavaScript("atashi.inspect()"){ result,_ in
            guard let state=result as? [String:Any], state["size"] as? Int==96,state["distance"] as? Int==0,
                  state["verticalGap"] as? Int==36, state["clickJump"] as? Bool==false,
                  state["trail"] as? Bool==false, state["kind"] as? String=="toss" else {exit(9)}
            print("Menu checks passed")
            select("quit")
        }
    }
    func check(){
        guard ready, panel.ignoresMouseEvents, !panel.canBecomeKey, !panel.isOpaque else {exit(3)}
        view.evaluateJavaScript("atashi.move(200,220,false,true);atashi.move(640,270,false,false)")
        DispatchQueue.main.asyncAfter(deadline:.now()+4.5){ [self] in
            view.evaluateJavaScript("atashi.inspect()"){ result,error in
                print(result as Any,error as Any)
                guard let state=result as? [String:Any],let count=state["frames"] as? Int,count>4,
                      let x=state["x"] as? Double,abs(x-640)>47,abs(x-640)<49,
                      let y=state["y"] as? Double, abs(y-180)<1,
                      state["offset"] as? Double == 48 else {exit(4)}
                let cfg=WKSnapshotConfiguration()
                cfg.rect=CGRect(x:x-160,y:y-145,width:320,height:290)
                self.view.takeSnapshot(with:cfg){ image,error in
                    guard let image, let data=image.tiffRepresentation,
                          let bitmap=NSBitmapImageRep(data:data),
                          let png=bitmap.representation(using:.png,properties:[:]) else {exit(5)}
                    if let file=ProcessInfo.processInfo.environment["ATASHI_CHECK_IMAGE"] {
                        try? png.write(to:URL(fileURLWithPath:file))
                    }
                    print("alpha",bitmap.colorAt(x:0,y:0)?.alphaComponent as Any,bitmap.colorAt(x:bitmap.pixelsWide/2,y:bitmap.pixelsHigh/2)?.alphaComponent as Any)
                    guard bitmap.colorAt(x:0,y:0)?.alphaComponent == 0,
                          (bitmap.colorAt(x:bitmap.pixelsWide/2,y:bitmap.pixelsHigh/2)?.alphaComponent ?? 0)>0.9 else { exit(6) }
                    guard self.sawCoverage && self.coveredAt == -Double.infinity else {exit(12)}
                    self.checkMenu()
                }
            }
        }
    }
}
let app=NSApplication.shared
app.setActivationPolicy(.accessory)
let delegate=Desktop()
app.delegate=delegate
app.run()
