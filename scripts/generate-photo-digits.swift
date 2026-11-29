// Writes lib/photo-digits.mjs: the shapes of the figures and the full stop of Pretendard Light (SIL Open Font License),
// with their widths and how each pair is drawn together, so the proof shot's date is lettered as in the supplied layout
// without sending the whole font to the visitor. Needs the font installed:
//   swift scripts/generate-photo-digits.swift ~/Library/Fonts/Pretendard-Light.otf > lib/photo-digits.mjs
import CoreText
import Foundation

let url = URL(fileURLWithPath: CommandLine.arguments[1]) as CFURL
let descriptors = CTFontManagerCreateFontDescriptorsFromURL(url) as! [CTFontDescriptor]
let font = CTFontCreateWithFontDescriptor(descriptors[0], 1000, nil)
let letters = Array("0123456789.")
func n(_ v: CGFloat) -> String { String(Int(v.rounded())) }

func glyph(_ letter: Character) -> (CGGlyph, CGFloat) {
  var units = Array(String(letter).utf16)
  var glyphs = [CGGlyph](repeating: 0, count: units.count)
  CTFontGetGlyphsForCharacters(font, &units, &glyphs, units.count)
  var advance = CGSize.zero
  CTFontGetAdvancesForGlyphs(font, .horizontal, &glyphs, &advance, 1)
  return (glyphs[0], advance.width)
}

print("// Made by scripts/generate-photo-digits.swift from Pretendard Light (SIL Open Font License); do not edit.")
print("// Each letter: [its width, its outline], in thousandths of the size, with the baseline at 0.")
print("export const PHOTO_GLYPHS = Object.freeze({")
for letter in letters {
  let (id, advance) = glyph(letter)
  var d = ""
  CTFontCreatePathForGlyph(font, id, nil)!.applyWithBlock { pointer in
    let element = pointer.pointee
    func at(_ i: Int) -> String { "\(n(element.points[i].x)) \(n(-element.points[i].y))" }
    switch element.type {
    case .moveToPoint: d += "M\(at(0))"
    case .addLineToPoint: d += "L\(at(0))"
    case .addQuadCurveToPoint: d += "Q\(at(0)) \(at(1))"
    case .addCurveToPoint: d += "C\(at(0)) \(at(1)) \(at(2))"
    case .closeSubpath: d += "Z"
    @unknown default: break
    }
  }
  print("  '\(letter)': [\(n(advance)), '\(d)'],")
}
print("})")
print("")
print("// how much nearer (or farther) the second letter of a pair stands than the widths alone would put it")
print("export const PHOTO_KERNS = Object.freeze({")
for first in letters {
  for second in letters {
    let text = NSAttributedString(string: String([first, second]), attributes: [NSAttributedString.Key(kCTFontAttributeName as String): font])
    let line = CTLineCreateWithAttributedString(text)
    // where the second letter is really drawn (a caret's place between them lies only half way)
    var places: [CGPoint] = []
    for run in CTLineGetGlyphRuns(line) as! [CTRun] {
      var of = [CGPoint](repeating: .zero, count: CTRunGetGlyphCount(run))
      CTRunGetPositions(run, CFRange(location: 0, length: 0), &of)
      places += of
    }
    let kern = places[1].x - glyph(first).1
    if abs(kern) >= 1 { print("  '\(first)\(second)': \(n(kern)),") }
  }
}
print("})")
