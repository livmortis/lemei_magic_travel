import subprocess
lines = [l.strip() for l in open("texts.txt", encoding="utf-8") if l.strip()]
for i, line in enumerate(lines, 1):
    name, text = line.split("|", 1)
    out = "n_%02d.mp3" % i
    r = subprocess.run(["/workspace/.ttsenv/bin/edge-tts", "--voice", "zh-CN-XiaoyiNeural", "--rate=-8%", "--pitch=+15Hz", "--text", text, "--write-media", out], capture_output=True, text=True)
    print(out, name, r.returncode, r.stderr[-200:] if r.returncode else "", flush=True)
