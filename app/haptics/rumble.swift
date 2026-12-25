// Shakes an Xbox controller on a USB cable for the Mac app. macOS says such a controller can vibrate but passes
// nothing on, so this hands Apple's driver the controller's own message, as output report 1 of its HID device.
// Reads lines of four numbers from 0 to 1: left grip, right grip, left trigger, right trigger.
// Prints "ready" when such a controller is there and "gone" when it is not.
import Foundation
import IOKit.hid

let run = 0x12 as UInt8  // Each message lasts 0.18 s, so the motors stop by themselves if the game does.
var pad: IOHIDDevice?, wanted: [UInt8] = [0, 0, 0, 0], sent: [UInt8] = [0, 0, 0, 0], heard = Date(), when = Date.distantPast
func say(_ s: String) { print(s); fflush(stdout) }
func number(_ d: IOHIDDevice, _ key: String) -> Int { IOHIDDeviceGetProperty(d, key as CFString) as? Int ?? 0 }
// Apple's driver for these: on a cable, made by Microsoft, and taking exactly 13 bytes.
func fits(_ d: IOHIDDevice) -> Bool {
  IOHIDDeviceGetProperty(d, kIOHIDTransportKey as CFString) as? String == "USB" && number(d, kIOHIDVendorIDKey) == 0x45e && number(d, kIOHIDMaxOutputReportSizeKey) == 13
}
func send(_ v: [UInt8]) {
  guard let d = pad else { return }
  let on = v.contains { $0 > 0 }
  let m: [UInt8] = [0x09, 0, 0, 0x09, 0, 0x0f, v[2], v[3], v[0], v[1], on ? run : 0, 0, 0]
  let r = IOHIDDeviceSetReport(d, kIOHIDReportTypeOutput, 1, m, m.count)
  if r != kIOReturnSuccess { FileHandle.standardError.write("rumble failed \(String(UInt32(bitPattern: r), radix: 16))\n".data(using: .utf8)!); pad = nil; say("gone") }
  sent = v; when = Date()
}
let hub = IOHIDManagerCreate(kCFAllocatorDefault, IOOptionBits(kIOHIDOptionsTypeNone))
IOHIDManagerSetDeviceMatching(hub, [kIOHIDVendorIDKey: 0x45e, kIOHIDPrimaryUsagePageKey: 1, kIOHIDPrimaryUsageKey: 5] as CFDictionary)
IOHIDManagerRegisterDeviceMatchingCallback(hub, { _, _, _, d in
  guard pad == nil, fits(d) else { return }
  let r = IOHIDDeviceOpen(d, IOOptionBits(kIOHIDOptionsTypeNone))
  if r == kIOReturnSuccess { pad = d; say("ready") } else { FileHandle.standardError.write("cannot open \(String(UInt32(bitPattern: r), radix: 16))\n".data(using: .utf8)!) }
}, nil)
IOHIDManagerRegisterDeviceRemovalCallback(hub, { _, _, _, d in if d === pad { pad = nil; say("gone") } }, nil)
IOHIDManagerScheduleWithRunLoop(hub, CFRunLoopGetMain(), CFRunLoopMode.defaultMode.rawValue)
Thread.detachNewThread {
  while let line = readLine() {
    let v = line.split(separator: " ").compactMap { Float($0) }.filter { $0.isFinite }.map { UInt8(max(0, min(1, $0)) * 100) }
    if v.count == 4 { DispatchQueue.main.async { wanted = v; heard = Date() } }
  }
  // The game has gone.
  DispatchQueue.main.async { send([0, 0, 0, 0]); exit(0) }
}
// Only the newest values count, at most 30 times a second.
Timer.scheduledTimer(withTimeInterval: 0.033, repeats: true) { _ in
  if Date().timeIntervalSince(heard) > 0.4 { wanted = [0, 0, 0, 0] }
  if wanted != sent || wanted.contains(where: { $0 > 0 }) && Date().timeIntervalSince(when) > 0.08 { send(wanted) }
}
RunLoop.main.run()
