"""Installs the released APK on the emulator, and waits for it to bring itself up to date.

Fails unless the version on the website is the one that ends up running, also after a restart.
"""
import json
import re
import subprocess
import sys
import time
import urllib.request

PACKAGE = "app.heylo.mobile.test"


def adb(*args):
    return subprocess.run(["adb", *args], capture_output=True, text=True, errors="replace", timeout=180).stdout


def running():
    return [int(v) for v in re.findall(r"Heylo version (\d+)", adb("logcat", "-d"))]


def start():
    adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")


wanted = json.load(urllib.request.urlopen("https://heyloapp.web.app/app/latest.json"))["version"]
print(adb("install", "-r", "released/Heylo.apk").strip())
adb("logcat", "-G", "16M")
adb("logcat", "-c")
start()
end = time.time() + 240
while time.time() < end and wanted not in running():
    time.sleep(5)
seen = running()
print("versions that ran:", seen, "wanted:", wanted)
if wanted not in seen:
    print(adb("logcat", "-d", "-t", "300", "*:W"))
    sys.exit("The app did not update itself.")
if seen[0] == wanted:
    sys.exit("The APK already had this version, so this proves nothing. Publish something newer first.")
time.sleep(30)  # longer than the time after which a broken version is taken back
adb("shell", "am", "force-stop", PACKAGE)
adb("logcat", "-c")
start()
time.sleep(40)
if running() != [wanted]:
    sys.exit(f"After a restart it ran {running()}")
print(f"ok   updated itself from {seen[0]} to {wanted}, and stayed there")
