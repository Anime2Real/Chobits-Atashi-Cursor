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
    var companion = Companion()
    let pointer = Pointer()
    var replaceCursor = true, trackingMenu = false, sawCoverage = false
    var coveredAt = -Double.infinity, movedAt = -Double.infinity
    let release = Bundle.main.object(forInfoDictionaryKey:"AtashiRelease") as? String ?? "3.0"
    var wheelMonitor: Any?
    var scroll = ScrollToss()
    var revealTimer: Timer?
    var purple = false
    var wheelToss = false
    var clickJump = true
    var distance = 48
    var verticalGap = 24
    static let defaultHeight = 112
    var height = Desktop.defaultHeight, trail = true, audio = false, hidden = false
    var timer: Timer?
    var pollingHz = 0.0
    var previous: NSPoint?
    var pressed = false, ready = false, busy = false
    var suspended = Set<Notification.Name>()
    var paused: Bool { hidden || companion.suppressed || !suspended.isEmpty }
    var busySince = 0.0, lastFailure = -Double.infinity
    var generation = 0
    var failures = 0
    var message = "正在加载…"

    func applicationDidFinishLaunching(_ notification: Notification) {
        if !testing {
            companion.load(defaults)
            defaults.register(defaults: ["clickJump":true,"height":Self.defaultHeight,"trail":true,"distance":48,"replaceCursor":true])
            replaceCursor = defaults.bool(forKey:"replaceCursor")
            wheelToss = defaults.bool(forKey:"wheelToss")
            clickJump = defaults.bool(forKey:"clickJump")
            distance = defaults.integer(forKey:"distance")
            verticalGap = defaults.object(forKey:"verticalGap") as? Int ?? (distance == 0 ? 0 : 24)
            height = defaults.integer(forKey:"height")
            trail = defaults.bool(forKey:"trail")
            purple = defaults.bool(forKey:"purple")
            audio = defaults.bool(forKey:"audio")
        }
        status.button?.image = NSImage(systemSymbolName:"star.fill",accessibilityDescription:"Atashi")
        status.button?.toolTip = "Atashi · v\(release)"
        menu()
        panel.alphaValue=CGFloat(companion.opacity)/100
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
                     NSWorkspace.screensDidSleepNotification, NSWorkspace.didWakeNotification,
                     NSWorkspace.sessionDidBecomeActiveNotification, NSWorkspace.screensDidWakeNotification] {
            events.addObserver(self,selector:#selector(powerChanged(_:)),name:note,object:nil)
        }
        for note in [NSWorkspace.activeSpaceDidChangeNotification, NSWorkspace.didActivateApplicationNotification] {
            events.addObserver(self,selector:#selector(refreshDisplay),name:note,object:nil)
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
        func item(_ title:String,_ key:String,_ checked:Bool=false,in parent:NSMenu?=nil) {
            let i = (parent ?? m).addItem(withTitle:title,action:#selector(selectItem(_:)),keyEquivalent:"")
            i.target = self
            i.representedObject = key
            i.state = checked ? .on : .off
            if key=="quit" { i.keyEquivalent="q" }
        }
        m.addItem(withTitle:"Atashi   ·   v\(release)",action:nil,keyEquivalent:"")
        if !ready { m.addItem(withTitle:message,action:nil,keyEquivalent:"") }
        m.addItem(.separator())
        if !ready && failures>2 {item("重新加载角色","retry")}
        item(hidden ? "显示 Atashi" : "隐藏 Atashi","toggle")
        if !hidden {
            let pause=NSMenu()
            m.addItem(withTitle:"暂时隐藏",action:nil,keyEquivalent:"").submenu=pause
            item("15 分钟","pause15",in:pause)
            item("1 小时","pause60",in:pause)
        } else if let timer=revealTimer {
            let time=DateFormatter.localizedString(from:timer.fireDate,dateStyle:.none,timeStyle:.short)
            m.addItem(withTitle:time+" 自动显示",action:nil,keyEquivalent:"")
        }
        if !hidden && ready {
            item("跳一下","jump")
            item("抛星星","toss")
            m.addItem(.separator())
            let colors=NSMenu()
            m.addItem(withTitle:"角色颜色",action:nil,keyEquivalent:"").submenu=colors
            item("淡粉色","pink",!purple,in:colors)
            item("深紫色","purple",purple,in:colors)
            let sizes=NSMenu()
            m.addItem(withTitle:"角色大小 · \(height) pt",action:nil,keyEquivalent:"").submenu=sizes
            for (n,title) in [(96,"小"),(Self.defaultHeight,"默认"),(132,"中"),(184,"大")] {
                item(title+" · \(n) pt",String(n),height==n,in:sizes)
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
            item("滚轮抛星","wheel",wheelToss)
            item("星光拖尾","trail",trail)
            item("互动音效","audio",audio)
        }
        companionMenu(m)
        m.addItem(.separator())
        let help=NSMenu()
        m.addItem(withTitle:"帮助与设置",action:nil,keyEquivalent:"").submenu=help
        item("关于 Atashi…","about",in:help)
        item("查看更新…","updates",in:help)
        item("反馈问题…","feedback",in:help)
        help.addItem(.separator())
        item("恢复默认设置…","reset",in:help)
        item("退出 Atashi","quit")
        status.menu = m
    }

    @objc func selectItem(_ sender:NSMenuItem) {
        guard let key=sender.representedObject as? String else {return}
        switch key {
        case "quit": NSApp.terminate(nil);return
        case "retry":
            failures=0
            message="正在加载…"
            menu()
            view.reload()
            return
        case "toggle": setHidden(!hidden)
        case "pause15","pause60": setHidden(true,seconds:key=="pause15" ? 900 : 3600)
        case "wheel": wheelToss.toggle()
        case "about": showInfo();return
        case "updates": openProject("/releases");return
        case "feedback": openProject("/issues/new");return
        case "reset":
            if !testing {
                let alert=NSAlert()
                alert.messageText="恢复默认设置？"
                alert.informativeText="重置外观、互动、光标和避让设置。保留登录启动和当前隐藏状态。"
                alert.addButton(withTitle:"取消")
                alert.addButton(withTitle:"恢复默认设置")
                guard alert.runModal() == .alertSecondButtonReturn else {return}
            }
            resetSettings()
        case "offset": distance=sender.tag
        case "verticalGap": verticalGap=sender.tag
        case "login": toggleLogin();menu();return
        case "opacity": companion.opacity=sender.tag
        case "avoidEdges": companion.avoidEdges.toggle()
        case "fullscreen": companion.hideFullscreen.toggle();refreshDisplay()
        case "clickJump": clickJump.toggle()
        case "cursor": replaceCursor.toggle();resetPointer()
        case "pink","purple": purple = key=="purple"
        case "trail": trail.toggle()
        case "audio": audio.toggle()
        case "jump","toss":
            view.evaluateJavaScript("window.atashi.action('\(key)')")
            return
        default: if let n=Int(key){height=n}
        }
        if !testing {
            companion.save(defaults)
            defaults.set(replaceCursor,forKey:"replaceCursor")
            defaults.set(wheelToss,forKey:"wheelToss")
            defaults.set(clickJump,forKey:"clickJump")
            defaults.set(distance,forKey:"distance")
            defaults.set(verticalGap,forKey:"verticalGap")
            defaults.set(height,forKey:"height")
            defaults.set(purple,forKey:"purple")
            defaults.set(trail,forKey:"trail")
            defaults.set(audio,forKey:"audio")
        }
        configure()
        menu()
    }

    func configure() {
        resetPointer()
        updateWheel()
        previous=nil
        if ready { view.evaluateJavaScript("window.atashi.configure(\(height),\(trail),\(audio),\(paused),\(distance),\(verticalGap),\(clickJump),\(purple))") }
    }
    @objc func powerChanged(_ note:Notification) {
        let wasActive = suspended.isEmpty
        switch note.name {
        case NSWorkspace.didWakeNotification: suspended.remove(NSWorkspace.willSleepNotification)
        case NSWorkspace.screensDidWakeNotification: suspended.remove(NSWorkspace.screensDidSleepNotification)
        case NSWorkspace.sessionDidBecomeActiveNotification: suspended.remove(NSWorkspace.sessionDidResignActiveNotification)
        default: suspended.insert(note.name)
        }
        guard wasActive != suspended.isEmpty else {return}
        generation+=1
        busy=false
        refreshDisplay()
        configure()
        updateTimer()
    }
    @objc func resetPointer() {
        movedAt = -Double.infinity
        coveredAt = -Double.infinity
        pointer.restore()
    }
    func applicationWillTerminate(_ notification: Notification) { resetPointer() }
    func menuWillOpen(_ menu: NSMenu) {
        trackingMenu=true
        resetPointer()
        if let login=menu.items.first(where:{$0.representedObject as? String == "login"}) {refreshLogin(login)}
    }
    func menuDidClose(_ menu: NSMenu) { trackingMenu=false;resetPointer();previous=nil }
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
        pointer.replace(!testing && NSEvent.pressedMouseButtons==0 && !pressed && now<companion.nextCheck && live && ready && replaceCursor && !paused && !trackingMenu
            && !companion.dimmed && panel.alphaValue>=0.45
            && panel.isVisible && panel.occlusionState.contains(.visible)
            && panel.screen?.visibleFrame.contains(NSEvent.mouseLocation)==true)
    }
    func updateTimer() {
        updateWheel()
        resetPointer()
        timer?.invalidate()
        timer=nil
        pollingHz=0
        guard ready && !hidden && suspended.isEmpty && !testing else {return}
        schedulePoll(60)
    }
    func schedulePoll(_ hz:Double) {
        if pollingHz == hz {return}
        pollingHz=hz
        timer?.invalidate()
        let t=Timer(timeInterval:1/hz,repeats:true){ [weak self] _ in self?.poll() }
        t.tolerance=0.1/hz
        RunLoop.main.add(t,forMode:.common)
        timer=t
    }
    func poll() {
        guard !hidden && suspended.isEmpty && ready else {return}
        let now=ProcessInfo.processInfo.systemUptime
        if busy {
            updateCursor()
            if now-busySince>3 {recoverRenderer()}
            return
        }
        let point=NSEvent.mouseLocation
        let down = !trackingMenu && NSEvent.pressedMouseButtons & 1 != 0
        if let previous,point != previous {
            if !companion.suppressed && now-movedAt>=0.4 {companion.nextCheck=0}
            movedAt=now
        }
        let still=point==previous && down==pressed
        schedulePoll(companion.suppressed ? 5 : (still && now-movedAt>3 && companion.fadeStart==nil ? 30 : 60))
        if still && now<companion.nextCheck && companion.fadeStart==nil &&
            panel.alphaValue==companion.targetAlpha && !trackingMenu {
            if pointer.ownsHide {updateCursor()}
            return
        }
        defer {updateCursor()}
        let frame=previous != nil && panel.frame.contains(point) ? panel.frame : screen().frame
        let changed=panel.frame != frame
        if changed {panel.alphaValue=0;panel.setFrame(frame,display:true)}
        updateCompanion(point,now:now,crossed:changed)
        if companion.suppressed {previous=point;return}
        if point==previous && down==pressed && !changed {return}
        previous=point
        pressed=down
        busy=true
        busySince=now
        let token=generation
        view.evaluateJavaScript("window.atashi.move(\(point.x-frame.minX),\(frame.maxY-point.y),\(down),\(changed))"){
            [weak self] _,error in
            guard let self, token==self.generation else {return}
            self.busy=false
            if error != nil {self.recoverRenderer()}
        }
    }
    func applicationDidChangeScreenParameters(_ notification:Notification) { refreshDisplay() }
    func webViewWebContentProcessDidTerminate(_ webView:WKWebView) {
        recoverRenderer()
    }
    func recoverRenderer() {
        generation+=1
        ready=false
        busy=false
        let now=ProcessInfo.processInfo.systemUptime
        failures = now-lastFailure>60 ? 1 : failures+1
        lastFailure=now
        updateTimer()
        message=failures<=2 ? "正在恢复角色…" : "渲染已暂停"
        menu()
        if failures<=2 {view.reload()}
    }
    func webView(_ webView:WKWebView,didFinish navigation:WKNavigation!) {
        view.evaluateJavaScript("typeof window.atashi === 'object'"){ [self] result,error in
            ready = result as? Bool == true
            guard ready else {recoverRenderer();return}
            menu()
            configure()
            updateTimer()
            if testing {
                if failures==0 {recoverRenderer();return}
                guard failures==1 else {exit(19)}
                print("Recovery check passed")
                check()
            }
        }
    }
    func checkParkedClick() {
        view.callAsyncJavaScript("""
            const base = atashi.inspect()
            atashi.move(640,270,true,false)
            atashi.move(640,270,false,false)
            for (let i=0; i<120; i++) {
                await new Promise(requestAnimationFrame)
                const state = atashi.inspect()
                if (Math.hypot(state.x-base.x,state.y-base.y)>1) return false
                if (state.air>.5) return true
            }
            return false
            """, arguments: [:], in: nil, in: .page) { [self] result in
            guard case .success(let value) = result, value as? Bool == true else {exit(32)}
            print("Stationary click kept the parked position")
            checkPause()
        }
    }
    func checkPause() {
        powerChanged(Notification(name:NSWorkspace.willSleepNotification))
        powerChanged(Notification(name:NSWorkspace.screensDidSleepNotification))
        powerChanged(Notification(name:NSWorkspace.didWakeNotification))
        guard paused && timer==nil && !pointer.ownsHide else {exit(20)}
        view.evaluateJavaScript("atashi.inspect().frames"){ [self] result,_ in
            guard let before=result as? Int else {exit(21)}
            DispatchQueue.main.asyncAfter(deadline:.now()+0.25){ [self] in
                view.evaluateJavaScript("atashi.inspect().frames"){ [self] result,_ in
                    guard result as? Int == before else {exit(22)}
                    powerChanged(Notification(name:NSWorkspace.screensDidWakeNotification))
                    guard !paused else {exit(23)}
                    view.evaluateJavaScript("atashi.move(640,270,false,true)")
                    DispatchQueue.main.asyncAfter(deadline:.now()+0.35){ [self] in
                        view.evaluateJavaScript("atashi.inspect().frames"){ [self] result,_ in
                            guard (result as? Int ?? 0)>before else {exit(24)}
                            print("Suspend and wake checks passed")
                            checkMenu()
                        }
                    }
                }
            }
        }
    }
    func checkMenu() {
        func select(_ key:String) {
            let entries=status.menu!.items
            let item=(entries + entries.flatMap { $0.submenu?.items ?? [] }).first { $0.representedObject as? String == key }!
            selectItem(item)
        }
        select("pause15")
        guard hidden && revealTimer != nil else {exit(25)}
        select("toggle")
        guard !hidden && revealTimer == nil else {exit(26)}
        select("wheel")
        guard wheelToss else {exit(27)}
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
        guard let level=status.menu?.item(withTitle:"透明度")?.submenu?.item(withTag:70),
              status.menu?.items.contains(where:{$0.representedObject as? String == "login"}) == true else {exit(13)}
        selectItem(level)
        select("avoidEdges")
        select("fullscreen")
        guard companion.opacity==70 && !companion.avoidEdges && !companion.hideFullscreen else {exit(14)}
        select("clickJump")
        select("96")
        select("purple")
        select("trail")
        view.evaluateJavaScript("atashi.move(640,270,false,false);atashi.action('wheel',-1);atashi.inspect()"){ result,_ in
            guard let state=result as? [String:Any], state["size"] as? Int==96,state["distance"] as? Int==0,
                  state["verticalGap"] as? Int==36, state["clickJump"] as? Bool==false,
                  state["purple"] as? Bool==true, state["trail"] as? Bool==false, state["kind"] as? String=="toss" else {exit(9)}
            select("reset")
            guard self.height==112 && self.distance==48 && self.verticalGap==24 && !self.wheelToss &&
                  !self.purple && self.trail && self.clickJump && self.companion.opacity==100 else {exit(28)}
            print("Menu checks passed")
            select("quit")
        }
    }
    func check(){
        let display=CGRect(x:-1440,y:900,width:1440,height:900)
        let full=CGRect(x:-1440,y:-900,width:1440,height:900)
        guard Companion.covers(full,display,primaryTop:900),
              !Companion.covers(full.insetBy(dx:0,dy:24),display,primaryTop:900) else {exit(15)}
        guard Companion.captureOverlay(layer:3,bundle:"com.tencent.xinWeChat"),
              Companion.captureOverlay(layer:25,bundle:"com.tencent.qq.helper"),
              Companion.captureOverlay(layer:8,bundle:"com.electron.lark"),
              Companion.captureOverlay(layer:0,bundle:"com.apple.screencaptureui"),
              Companion.captureOverlay(layer:1000,bundle:nil),
              !Companion.captureOverlay(layer:0,bundle:"com.tencent.xinWeChat"),
              !Companion.captureOverlay(layer:20,bundle:"com.apple.dock"),
              !Companion.captureOverlay(layer:3,bundle:"org.anime2real.atashi") else {exit(33)}
        print("Screenshot overlay checks passed")
        var demo=Companion()
        demo.opacity=70
        guard demo.alpha(now:1,current:1,crossed:true)==0,
              abs(demo.alpha(now:1.15,current:0,crossed:false)-0.35)<0.001,
              demo.alpha(now:1.30,current:0,crossed:false)==0.70 else {exit(16)}
        demo.dimmed=true
        guard demo.alpha(now:1.40,current:0.7,crossed:false)<0.25 else {exit(17)}
        demo.suppressed=true
        guard demo.alpha(now:1.50,current:0.2,crossed:false)==0 else {exit(18)}
        // Block this run loop on purpose. The mock fails its first restore.
        let mock=Pointer(simulated:true)
        mock.replace(true)
        guard mock.ownsHide else {exit(30)}
        Thread.sleep(forTimeInterval:0.65)
        guard !mock.ownsHide else {exit(31)}
        print("Independent cursor recovery and retry passed")
        var gesture=ScrollToss()
        guard gesture.direction(time:0,x:0,y:1,began:false,momentum:false) == -1,
              gesture.direction(time:0.1,x:0,y:1,began:true,momentum:false) == nil,
              gesture.direction(time:1.3,x:0,y:1,began:false,momentum:true) == nil,
              gesture.direction(time:2,x:3,y:1,began:true,momentum:false) == nil,
              gesture.direction(time:2.1,x:0,y:0,began:true,momentum:false) == nil,
              gesture.direction(time:2.2,x:0,y:-1,began:false,momentum:false) == 1 else {exit(29)}
        print("Companion and scroll checks passed")
        guard ready, panel.ignoresMouseEvents, !panel.canBecomeKey, !panel.isOpaque else {exit(3)}
        view.evaluateJavaScript("atashi.move(200,220,false,true);atashi.move(640,270,false,false)")
        DispatchQueue.main.asyncAfter(deadline:.now()+4.5){ [self] in
            view.evaluateJavaScript("atashi.inspect()"){ result,error in
                print(result as Any,error as Any)
                guard let state=result as? [String:Any],let count=state["frames"] as? Int,count>4,
                      let x=state["x"] as? Double,abs(x-640)>47,abs(x-640)<49,
                      state["size"] as? Int == 112,
                      let y=state["y"] as? Double, abs(y-190)<1,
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
                    self.checkParkedClick()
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
