import UIKit
#if canImport(UserMessagingPlatform)
import UserMessagingPlatform
#endif

/// Ad consent (GDPR/UK/Swiss users) through Google's User Messaging Platform, which Google requires
/// before serving ads in the EEA. Compiled only when the UMP package is added together with AdMob
/// (see ios/README.md). Without it, `gather` just says ads may be requested (no ads SDK, no consent
/// needed: the built-in simulated ad collects nothing).
///
/// Flow (per Google's UMP guide): refresh consent info on every launch → show the form if
/// required → only then start the ads SDK and request ads. Players can change their choice later
/// from Settings ▸ "Ad privacy choices" when `privacyOptionsRequired` is true.
enum Consent {
    #if canImport(UserMessagingPlatform)
    static func gather(from controller: UIViewController, child: Bool, done: @escaping (_ canRequestAds: Bool) -> Void) {
        let params = RequestParameters()
        params.isTaggedForUnderAgeOfConsent = child   // under-13s: no consent form, no personalised ads
        ConsentInformation.shared.requestConsentInfoUpdate(with: params) { error in
            if let error { print("Consent info update failed: \(error.localizedDescription)") }
            ConsentForm.loadAndPresentIfRequired(from: controller) { formError in
                if let formError { print("Consent form failed: \(formError.localizedDescription)") }
                done(ConsentInformation.shared.canRequestAds)
            }
        }
    }

    static var privacyOptionsRequired: Bool {
        ConsentInformation.shared.privacyOptionsRequirementStatus == .required
    }

    static func showPrivacyOptions(from controller: UIViewController) {
        ConsentForm.presentPrivacyOptionsForm(from: controller) { error in
            if let error { print("Privacy options form failed: \(error.localizedDescription)") }
        }
    }
    #else
    static func gather(from controller: UIViewController, child: Bool, done: @escaping (_ canRequestAds: Bool) -> Void) { done(true) }
    static var privacyOptionsRequired: Bool { false }
    static func showPrivacyOptions(from controller: UIViewController) {}
    #endif
}
