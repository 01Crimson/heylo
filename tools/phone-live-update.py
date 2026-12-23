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
    try:
        return subprocess.run(["adb", *args], capture_output=True, text=True, errors="replace", timeout=60).stdout
    except subprocess.TimeoutExpired:
        print("note the virtual phone didn't answer:", args[:2], flush=True)
        return ""


def running():
    return [int(v) for v in re.findall(r"Heylo version (\d+)", log())]


# Written to a file here all along, so it is still there if the virtual phone crashes.
def record():
    adb("logcat", "-c")
    subprocess.Popen(["adb", "logcat", "-v", "time"], stdout=open("phone.log", "w"), stderr=subprocess.STDOUT)


def log():
    return open("phone.log", errors="replace").read()


def start():
    adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")


time.sleep(30)  # it is slow right after starting
wanted = json.load(urllib.request.urlopen("https://heyloapp.web.app/app/latest.json"))["version"]
print(adb("install", "-r", "released/Heylo.apk").strip())
record()
start()
end = time.time() + 240
while time.time() < end and wanted not in running():
    time.sleep(8)
seen = running()
print("versions that ran:", seen, "wanted:", wanted)
if wanted not in seen:
    lines = log().splitlines()
    picked = [l for l in lines if re.search(r"Heylo|heylo|LiveUpdate|Capacitor|chromium|FATAL|lowmem|ActivityManager: (Kill|Proc)", l)]
    print(len(lines), "lines", *[l[:260] for l in picked[-90:]], "--- last lines", *[l[:200] for l in lines[-25:]], sep="\n")
    sys.exit("The app did not update itself.")
if seen[0] == wanted:
    sys.exit("The APK already had this version, so this proves nothing. Publish something newer first.")
time.sleep(30)  # longer than the time after which a broken version is taken back
adb("shell", "am", "force-stop", PACKAGE)
record()
start()
time.sleep(40)
if set(running()) != {wanted}:
    sys.exit(f"After a restart it ran {running()}")
print(f"ok   updated itself from {seen[0]} to {wanted}, and stayed there")
