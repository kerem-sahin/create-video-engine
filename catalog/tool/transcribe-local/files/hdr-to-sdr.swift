// hdr-to-sdr: an iPhone HDR (HLG/Dolby Vision) clip -> SDR BT.709 with Apple's own tone mapping.
//
//   swift hdr-to-sdr.swift <in.mov> <out.mov>
//
// Why: ffmpeg without zscale can only change the colour matrix, not tone-map; faces come out pale and flat
// (a real Kör Nokta selfie, 9 Dec 2026). AVFoundation renders the clip through a BT.709 video composition,
// the same conversion Photos uses when it shares an HDR video. Sound is copied, timing is kept; normalize.mjs
// then makes the constant-frame-rate working copy from this file. Prints "ok" or "error: …" (exit 1).
import AVFoundation

let args = CommandLine.arguments
guard args.count == 3 else { print("usage: swift hdr-to-sdr.swift <in.mov> <out.mov>"); exit(64) }
let src = URL(fileURLWithPath: args[1])
let dst = URL(fileURLWithPath: args[2])
try? FileManager.default.removeItem(at: dst)
let asset = AVURLAsset(url: src)
let done = DispatchSemaphore(value: 0)
var failed = false
Task {
    do {
        let comp = try await AVMutableVideoComposition.videoComposition(withPropertiesOf: asset)
        comp.colorPrimaries = AVVideoColorPrimaries_ITU_R_709_2
        comp.colorTransferFunction = AVVideoTransferFunction_ITU_R_709_2
        comp.colorYCbCrMatrix = AVVideoYCbCrMatrix_ITU_R_709_2
        guard let ex = AVAssetExportSession(asset: asset, presetName: AVAssetExportPresetHighestQuality) else {
            print("error: no export session for this file"); failed = true; done.signal(); return
        }
        ex.videoComposition = comp
        try await ex.export(to: dst, as: .mov)
        print("ok")
    } catch {
        print("error: \(error)")
        failed = true
    }
    done.signal()
}
done.wait()
exit(failed ? 1 : 0)
