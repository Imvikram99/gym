"""Check a Gym PPL device archive before offering it as a build artifact."""
import datetime
import json
import pathlib
import plistlib
import subprocess
import sys
import tempfile
import zipfile


def require(condition, message):
    if not condition:
        raise ValueError(message)


def verify(path, mode):
    require(mode in ("personal", "adhoc"), "Unknown build kind")
    with zipfile.ZipFile(path) as archive:
        files = set(archive.namelist())
        require(archive.testzip() is None, "Corrupted archive")
        prefix = "Payload/App.app/"
        require(prefix + "Info.plist" in files, "Missing the iPhone app bundle")
        read = lambda name: archive.read(prefix + name)
        info = plistlib.loads(read("Info.plist"))
        require(info["CFBundleIdentifier"] == "com.imvikram99.gym", "Wrong app ID")
        require(info.get("DTPlatformName") == "iphoneos" and
                "iPhoneOS" in info.get("CFBundleSupportedPlatforms", []), "Expected a device build")
        require(1 in info.get("UIDeviceFamily", []), "Missing iPhone support")
        require(info.get("NSMotionUsageDescription"), "Missing Motion & Fitness explanation")
        binary = read(info["CFBundleExecutable"])
        with tempfile.TemporaryDirectory() as tmp:
            exe = pathlib.Path(tmp, "App")
            exe.write_bytes(binary)
            subprocess.run(["xcrun", "lipo", str(exe), "-verify_arch", "arm64"], check=True)
            commands = subprocess.check_output(["xcrun", "vtool", "-show-build", str(exe)], text=True)
            require(any(line.split() == ["platform", "IOS"] for line in commands.splitlines()),
                    "Not an iOS device executable")
        require(b'opengym-flavor' in read("public/index.html"), "Missing mobile app")
        config = json.loads(read("capacitor.config.json"))
        require("LocalNotificationsPlugin" in config["packageClassList"], "Missing notifications")
        require(any(n.startswith(prefix + "Frameworks/Capacitor.framework/") for n in files),
                "Missing embedded Capacitor framework")
        for folder, suffix in (("still", ".webp"), ("clip", ".mp4")):
            count = sum(n.startswith(prefix + "public/exercise-media/" + folder + "/")
                        and n.endswith(suffix) for n in files)
            require(count >= 6554, "Incomplete exercise media")
        profile = prefix + "embedded.mobileprovision"
        if mode == "personal":
            require(profile not in files and "BAAppGroupID" not in info, "Unexpected personal signing data")
        else:
            require(prefix + "_CodeSignature/CodeResources" in files, "Missing signature")
            decoded = subprocess.check_output(["security", "cms", "-D"], input=archive.read(profile))
            profile = plistlib.loads(decoded)
            ent = profile["Entitlements"]
            require(profile.get("ProvisionedDevices"), "No registered devices")
            require(profile["ExpirationDate"] > datetime.datetime.utcnow(), "Expired profile")
            require(ent["application-identifier"].endswith("." + info["CFBundleIdentifier"]), "Profile mismatch")
            require(ent.get("com.apple.developer.healthkit") and
                    "TAG" in ent.get("com.apple.developer.nfc.readersession.formats", []) and
                    "group.com.imvikram99.gym" in ent.get("com.apple.security.application-groups", []),
                    "Missing HealthKit, NFC or App Group entitlement")
    print("Verified iPhone device bundle, architecture, plugins, catalogue and packaging for " + mode)


if __name__ == "__main__":
    verify(*sys.argv[1:])
