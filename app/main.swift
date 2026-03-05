import Cocoa
import UserNotifications

// ---------------------------------------------------------------------------
// MARK: - Kaomoji Canon
//
// 12-face Unicode+ canon (brow-first, "Swiss").
// Each face has a primary form and a safe fallback for environments
// where rendering is inconsistent.
// ---------------------------------------------------------------------------

struct Kaomoji {
    enum Mood: Int, CaseIterable {
        case affiliative       //  1. Affiliative baseline
        case bashful           //  2. Bashful warmth
        case delight           //  3. Bright delight
        case curious           //  4. Alert curiosity
        case surprised         //  5. Genuine surprise
        case serious           //  6. Steady seriousness
        case concerned         //  7. Quiet concern / gentle apology
        case hurt              //  8. Visible hurt / strong impact
        case strain            //  9. Strain / hard stop
        case awkward           // 10. Awkward uncertainty / hedging
        case skeptical         // 11. Skeptical / dry side-eye
        case displeased        // 12. Firm displeasure / resolve

        var label: String {
            switch self {
            case .affiliative: return "Affiliative"
            case .bashful:     return "Bashful"
            case .delight:     return "Delight"
            case .curious:     return "Curious"
            case .surprised:   return "Surprised"
            case .serious:     return "Serious"
            case .concerned:   return "Concerned"
            case .hurt:        return "Hurt"
            case .strain:      return "Strain"
            case .awkward:     return "Awkward"
            case .skeptical:   return "Skeptical"
            case .displeased:  return "Displeased"
            }
        }
    }

    struct Face {
        let mood: Mood
        let primary: String
        let fallback: String
    }

    static let canon: [Face] = [
        Face(mood: .affiliative, primary: "（＾‿＾）",   fallback: "（＾＿＾）"),
        Face(mood: .bashful,     primary: "（＾ᴗ＾；）", fallback: "（＾＿＾；）"),
        Face(mood: .delight,     primary: "（＾▽＾）",   fallback: "（＾Ｏ＾）"),
        Face(mood: .curious,     primary: "（•＿•）",    fallback: "（・＿・）"),
        Face(mood: .surprised,   primary: "（⊙o⊙）",    fallback: "（ﾟoﾟ）"),
        Face(mood: .serious,     primary: "（￣＿￣）",   fallback: "（－＿－）"),
        Face(mood: .concerned,   primary: "（´･＿･）",   fallback: "（´＿｀）"),
        Face(mood: .hurt,        primary: "（；﹏；）",   fallback: "（；＿；）"),
        Face(mood: .strain,      primary: "（＞﹏＜）",   fallback: "（＞＿＜）"),
        Face(mood: .awkward,     primary: "（～﹏～）",   fallback: "（～＿～）"),
        Face(mood: .skeptical,   primary: "（¬‿¬）",    fallback: "（¬＿¬）"),
        Face(mood: .displeased,  primary: "（｀︿´）",   fallback: "（｀＿´）"),
    ]

    /// Look up the canonical face for a mood.
    static func face(for mood: Mood) -> Face {
        canon[mood.rawValue]
    }

    /// All 12 primary faces.
    static func all() -> [String] {
        canon.map { $0.primary }
    }

    /// A random face from the canon.
    static func random() -> String {
        canon.randomElement()?.primary ?? "（＾‿＾）"
    }

    /// A specific mood's primary face.
    static func random(mood: Mood) -> String {
        face(for: mood).primary
    }
}

class AppDelegate: NSObject, NSApplicationDelegate, UNUserNotificationCenterDelegate {
    private var statusItem: NSStatusItem!

    func applicationDidFinishLaunching(_ notification: Notification) {
        let center = UNUserNotificationCenter.current()
        center.delegate = self
        center.requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }

        statusItem = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)

        if let button = statusItem.button {
            button.title = Kaomoji.random(mood: .affiliative)
        }

        let menu = NSMenu()
        menu.addItem(NSMenuItem(title: "Send Notification", action: #selector(sendNotification), keyEquivalent: "n"))
        menu.addItem(NSMenuItem(title: "Random Face", action: #selector(randomFace), keyEquivalent: "r"))
        menu.addItem(NSMenuItem.separator())

        // Mood submenu
        let moodItem = NSMenuItem(title: "Mood", action: nil, keyEquivalent: "")
        let moodMenu = NSMenu()
        for mood in Kaomoji.Mood.allCases {
            let mi = NSMenuItem(title: mood.label, action: #selector(pickMood(_:)), keyEquivalent: "")
            mi.representedObject = mood
            moodMenu.addItem(mi)
        }
        moodItem.submenu = moodMenu
        menu.addItem(moodItem)

        menu.addItem(NSMenuItem.separator())
        menu.addItem(NSMenuItem(title: "About Kao", action: #selector(showAbout), keyEquivalent: ""))
        menu.addItem(NSMenuItem.separator())
        menu.addItem(NSMenuItem(title: "Quit", action: #selector(quit), keyEquivalent: "q"))
        statusItem.menu = menu
    }

    @objc func randomFace() {
        statusItem.button?.title = Kaomoji.random()
    }

    @objc func pickMood(_ sender: NSMenuItem) {
        guard let mood = sender.representedObject as? Kaomoji.Mood else { return }
        statusItem.button?.title = Kaomoji.random(mood: mood)
    }

    @objc func sendNotification() {
        let face = Kaomoji.random()
        let content = UNMutableNotificationContent()
        content.title = "Kao \(face)"
        content.body = face
        content.sound = .default

        let request = UNNotificationRequest(
            identifier: UUID().uuidString,
            content: content,
            trigger: nil
        )
        UNUserNotificationCenter.current().add(request)
    }

    // Show notifications even when the app is in the foreground
    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound])
    }

    @objc func showAbout() {
        NSApp.activate(ignoringOtherApps: true)

        let alert = NSAlert()
        alert.messageText = "Kao"
        alert.informativeText = "A simple menubar app.\n\nVersion 0.1.0\n\n© 2026 Stuffbucket. MIT License."
        alert.alertStyle = .informational
        alert.addButton(withTitle: "OK")
        alert.runModal()
    }

    @objc func quit() {
        NSApplication.shared.terminate(nil)
    }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.run()
