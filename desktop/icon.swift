import AppKit

// Draw the icon at each target resolution without any external asset dependencies.
func icon(_ size:Int) -> Data {
    let b=NSBitmapImageRep(bitmapDataPlanes:nil,pixelsWide:size,pixelsHigh:size,bitsPerSample:8,
                          samplesPerPixel:4,hasAlpha:true,isPlanar:false,colorSpaceName:.deviceRGB,bytesPerRow:0,bitsPerPixel:0)!
    NSGraphicsContext.saveGraphicsState()
    NSGraphicsContext.current=NSGraphicsContext(bitmapImageRep:b)
    let scale=CGFloat(size)/256
    NSGraphicsContext.current!.cgContext.scaleBy(x:scale,y:scale)
    func color(_ hex:Int)->NSColor {
        NSColor(srgbRed:CGFloat(hex>>16)/255,green:CGFloat(hex>>8&255)/255,blue:CGFloat(hex&255)/255,alpha:1)
    }
    func paint(_ path:NSBezierPath,_ fill:Int){
        color(fill).setFill();path.fill()
        color(0x56364c).setStroke();path.lineWidth=3;path.lineJoinStyle = .round;path.stroke()
    }
    let tile=NSBezierPath(roundedRect:NSRect(x:20,y:20,width:216,height:216),xRadius:48,yRadius:48)
    NSGradient(starting:color(0xffc1c2),ending:color(0x464078))!.draw(in:tile,angle:90)
    let hood=NSBezierPath()
    hood.move(to:.init(x:32,y:53))
    hood.curve(to:.init(x:128,y:214),controlPoint1:.init(x:64,y:111),controlPoint2:.init(x:38,y:214))
    hood.curve(to:.init(x:224,y:53),controlPoint1:.init(x:218,y:214),controlPoint2:.init(x:192,y:111))
    hood.curve(to:.init(x:32,y:53),controlPoint1:.init(x:188,y:45),controlPoint2:.init(x:68,y:45))
    paint(hood,0xf2bade)
    let face=NSBezierPath()
    face.move(to:.init(x:128,y:94))
    face.curve(to:.init(x:128,y:195),controlPoint1:.init(x:40,y:94),controlPoint2:.init(x:66,y:195))
    face.curve(to:.init(x:128,y:94),controlPoint1:.init(x:190,y:195),controlPoint2:.init(x:216,y:94))
    paint(face,0xffefcc)
    color(0x211420).set()
    for x in [83,159] { NSBezierPath(ovalIn:NSRect(x:x,y:128,width:14,height:31)).fill() }
    let mouth=NSBezierPath()
    mouth.move(to:.init(x:123,y:115));mouth.line(to:.init(x:128,y:119));mouth.line(to:.init(x:133,y:115))
    mouth.lineWidth=3;mouth.lineCapStyle = .round;mouth.stroke()
    let star=NSBezierPath()
    for i in 0..<10 {
        let a=CGFloat(i)*CGFloat.pi/5,r:CGFloat=i%2==0 ? 38 : 20
        let p=NSPoint(x:128+r*sin(a),y:66+r*cos(a))
        if i==0 {star.move(to:p)} else {star.line(to:p)}
    }
    star.close();paint(star,0xffe484)
    NSGraphicsContext.restoreGraphicsState()
    return b.representation(using:.png,properties:[:])!
}
for size in [16,32,128,256,512] {
    for density in [1,2] {
        let name="icon_\(size)x\(size)"+(density==1 ? "" : "@2x")+".png"
        try icon(size*density).write(to:URL(fileURLWithPath:CommandLine.arguments[1]+"/"+name))
    }
}
