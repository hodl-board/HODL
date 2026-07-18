import UIKit

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?
    private let appBackgroundColor = UIColor(
        red: 9.0 / 255.0,
        green: 11.0 / 255.0,
        blue: 16.0 / 255.0,
        alpha: 1.0
    )

    private func resizeWindow(for windowScene: UIWindowScene) {
        guard let window else { return }
        let bounds = windowScene.coordinateSpace.bounds
        window.frame = bounds
        window.rootViewController?.view.frame = bounds
        window.rootViewController?.view.setNeedsLayout()
        window.rootViewController?.view.layoutIfNeeded()
    }

    func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let storyboard = UIStoryboard(name: "Main", bundle: nil)
        guard let rootViewController = storyboard.instantiateInitialViewController() else { return }
        let window = UIWindow(frame: windowScene.coordinateSpace.bounds)
        window.windowScene = windowScene
        window.backgroundColor = appBackgroundColor
        rootViewController.view.backgroundColor = appBackgroundColor
        rootViewController.view.frame = window.bounds
        rootViewController.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        window.rootViewController = rootViewController
        self.window = window
        window.makeKeyAndVisible()
        window.layoutIfNeeded()
    }

    func sceneDidBecomeActive(_ scene: UIScene) {
        guard let windowScene = scene as? UIWindowScene else { return }
        resizeWindow(for: windowScene)
    }

    func sceneWillEnterForeground(_ scene: UIScene) {
        guard let windowScene = scene as? UIWindowScene else { return }
        resizeWindow(for: windowScene)
    }
}
