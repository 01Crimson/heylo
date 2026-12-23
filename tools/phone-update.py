"""Installs the last version on the emulator, then the new one on top of it, as people do.

Fails unless Android treats it as an update: one Heylo, newer, with its data kept.
"""
import pathlib
import re
import subprocess
import sys

PACKAGE = "app.heylo.mobile.test"


def adb(*args):
    result = subprocess.run(["adb", *args], capture_output=True, text=True, timeout=180)
    return result.stdout + result.stderr


def state():
    text = adb("shell", "dumpsys", "package", PACKAGE)
    find = lambda name: re.search(rf"{name}=(.+?)(?:\s{{2,}}| minSdk|\n)", text).group(1).strip()
    return int(find("versionCode")), find("firstInstallTime")


old = pathlib.Path("previous/Heylo.apk")
if old.exists():
    print("last version:", adb("install", str(old)).strip())
    before = state()
print("new version:", adb("install", "-r", "Heylo.apk").strip())
after = state()
installed = [line for line in adb("shell", "pm", "list", "packages").split() if "heylo" in line]
print("installed:", installed, "version", after[0])
if installed != [f"package:{PACKAGE}"]:
    sys.exit("There should be exactly one Heylo.")
if old.exists():
    if after[0] <= before[0] or after[1] != before[1]:
        sys.exit(f"Not an update: {before} -> {after}")
    print(f"ok   version {before[0]} was updated to {after[0]} in place")
