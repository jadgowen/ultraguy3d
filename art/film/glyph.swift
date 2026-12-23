import AppKit
// letters' outlines, as SVG
let F = NSFont.monospacedSystemFont(ofSize: 100, weight: .black) as CTFont
func svg(_ s: String) {
  var x: CGFloat = 0; var d = ""
  for ch in s.utf16 {
    var c = ch; var g: CGGlyph = 0; CTFontGetGlyphsForCharacters(F, &c, &g, 1)
    
    if let p0 = CTFontCreatePathForGlyph(F, g, nil) {
      let p = p0.normalized(using: .winding), bb = p.boundingBoxOfPath; x -= bb.minX
      p.applyWithBlock { e in let q = e.pointee.points; func P(_ i: Int) -> String { "\(q[i].x + x) \(100 - q[i].y)" }
        switch e.pointee.type { case .moveToPoint: d += "M\(P(0)) "; case .addLineToPoint: d += "L\(P(0)) "; case .addQuadCurveToPoint: d += "Q\(P(0)) \(P(1)) "; case .addCurveToPoint: d += "C\(P(0)) \(P(1)) \(P(2)) "; default: d += "Z " } } }
    let bw = CTFontCreatePathForGlyph(F, g, nil)!.boundingBoxOfPath; let pair: CGFloat = ch == 76 ? -9 : ch == 82 ? 1 : ch == 65 ? 2 : 5; x += bw.maxX + pair
  }
  try! "<svg xmlns='http://www.w3.org/2000/svg' width='600' height='140'><path d='\(d)'/></svg>".write(toFile: "cards/\(s).svg", atomically: true, encoding: .utf8)
}
svg("ULTRAGUY"); svg("3D")
