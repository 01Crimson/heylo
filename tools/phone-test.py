"""Starts the test app on an Android emulator and walks through the first screens.

Prints small screenshots into the log, because the emulator is gone afterwards.
"""
import base64
import io
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

from PIL import Image

PACKAGE = "app.heylo.mobile.test"


def adb(*args, binary=False):
    result = subprocess.run(["adb", *args], capture_output=True, timeout=90)
    return result.stdout if binary else result.stdout.decode(errors="replace")


def nodes():
    for _ in range(4):
        adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
        text = adb("shell", "cat", "/sdcard/ui.xml")
        if text.startswith("<?xml"):
            return [n.attrib for n in ET.fromstring(text).iter("node")]
        time.sleep(2)
    return []


def label(node):
    return node.get("text") or node.get("content-desc") or ""


def wait(text, seconds=60):
    end = time.time() + seconds
    while time.time() < end:
        found = nodes()
        frozen = [label(n) for n in found if "isn't responding" in label(n)]
        if any("heylo" in f.lower() for f in frozen):
            sys.exit(frozen[0])
        if frozen:
            # The virtual phone is slow right after starting, and its own apps freeze at times.
            print("note", frozen[0], flush=True)
            tap(next(n for n in found if label(n) == "Wait"))
            time.sleep(5)
            continue
        for node in found:
            if text.lower() in label(node).lower():
                print(f"ok   found '{text}'", flush=True)
                return node
        time.sleep(2)
    picture("failed")
    print("On screen:", [label(n) for n in nodes() if label(n)])
    print(adb("logcat", "-d", "-t", "150", "*:E"))
    sys.exit(f"Never saw '{text}'")


def tap(node):
    x1, y1, x2, y2 = map(int, re.findall(r"\d+", node["bounds"]))
    adb("shell", "input", "tap", str((x1 + x2) // 2), str((y1 + y2) // 2))


def picture(name):
    image = Image.open(io.BytesIO(adb("exec-out", "screencap", "-p", binary=True))).convert("RGB")
    image.thumbnail((360, 800))
    out = io.BytesIO()
    image.save(out, "JPEG", quality=70)
    print(f"PICTURE {name} {base64.b64encode(out.getvalue()).decode()}", flush=True)


adb("logcat", "-c")
adb("shell", "monkey", "-p", PACKAGE, "-c", "android.intent.category.LAUNCHER", "1")
wait("Meet Someone New", 150)
time.sleep(2)
picture("welcome")
tap(wait("Skip"))
wait("Create your account")
time.sleep(2)
picture("signup")
wait("Continue with Google")
tap(wait("Log in"))
wait("Forgot password?")
time.sleep(2)
picture("login")
tap(wait("Continue with Google"))
time.sleep(8)
picture("google")
print("After tapping Google:", [label(n) for n in nodes() if label(n)])
crash = adb("logcat", "-d", "-b", "crash")
if PACKAGE in crash:
    sys.exit(crash)
print("ok   no crashes")
