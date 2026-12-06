"""Download the free Kokoro-82M voice model (about 350 MB) into ./models."""
from pathlib import Path
from urllib.request import urlretrieve

BASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0/"
out = Path(__file__).resolve().parent / "models"
out.mkdir(exist_ok=True)
for name in ("kokoro-v1.0.onnx", "voices-v1.0.bin"):
    dest = out / name
    if dest.exists():
        print("already have", name)
        continue
    print("downloading", name, "...")
    urlretrieve(BASE + name, dest)
print("models ready in", out)
