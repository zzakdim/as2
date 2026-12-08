import StoreKit

/// In-app purchase with StoreKit 2: one non-consumable, **Remove Ads** (no interstitials; hints and extra trays become free).
///
/// - Product id comes from Info.plist `KindredNoAdsProductID` (create it in App Store Connect ▸
///   In-App Purchases as Non-Consumable). Test locally with `Kindred.storekit` (Scheme ▸ Run ▸
///   Options ▸ StoreKit Configuration).
/// - Entitlements are re-checked from Apple on every launch, so the pass can't be lost by
///   reinstalling, and refunds are honoured.
/// - "Restore purchases" calls `AppStore.sync()` (required by App Review for non-consumables).
@MainActor
final class Store {
    static let shared = Store()

    /// Game-side name ("noads") ↔ App Store product id.
    let productIDs: [String: String] = [
        "noads": (Bundle.main.object(forInfoDictionaryKey: "KindredNoAdsProductID") as? String) ?? "com.example.kindred.noads",
    ]
    private var products: [String: Product] = [:]
    private var updates: Task<Void, Never>?

    /// Called with (gameName, displayPrice) and with the owned set whenever it changes.
    var onPrice: ((String, String) -> Void)?
    var onEntitlements: (([String]) -> Void)?

    func start() {
        updates = Task { [weak self] in
            for await result in Transaction.updates {          // purchases made elsewhere, refunds, Ask to Buy
                if case .verified(let transaction) = result { await transaction.finish() }
                await self?.refreshEntitlements()
            }
        }
        Task {
            await loadProducts()
            await refreshEntitlements()
        }
    }

    func loadProducts() async {
        do {
            let list = try await Product.products(for: Array(productIDs.values))
            for product in list {
                guard let name = productIDs.first(where: { $0.value == product.id })?.key else { continue }
                products[name] = product
                onPrice?(name, product.displayPrice)
            }
        } catch {
            print("StoreKit products failed to load: \(error.localizedDescription)")
        }
    }

    func refreshEntitlements() async {
        var owned: [String] = []
        for await result in Transaction.currentEntitlements {
            if case .verified(let transaction) = result, transaction.revocationDate == nil,
               let name = productIDs.first(where: { $0.value == transaction.productID })?.key {
                owned.append(name)
            }
        }
        onEntitlements?(owned)
    }

    /// Returns (success, message to show the player or nil).
    func purchase(_ name: String) async -> (Bool, String?) {
        if products[name] == nil { await loadProducts() }
        guard let product = products[name] else { return (false, "The store isn't available right now. Please try again later.") }
        do {
            switch try await product.purchase() {
            case .success(let verification):
                guard case .verified(let transaction) = verification else { return (false, "The purchase couldn't be verified.") }
                await transaction.finish()
                await refreshEntitlements()
                return (true, nil)
            case .pending:
                return (false, "Your purchase is waiting for approval.")
            case .userCancelled:
                return (false, nil)
            @unknown default:
                return (false, nil)
            }
        } catch {
            return (false, "Purchase failed: \(error.localizedDescription)")
        }
    }

    func restore() async -> String {
        do {
            try await AppStore.sync()
            await refreshEntitlements()
            return "Purchases restored."
        } catch {
            return "Couldn't restore purchases: \(error.localizedDescription)"
        }
    }
}
