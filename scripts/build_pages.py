from pathlib import Path
from shutil import copy2, copytree

root = Path(__file__).resolve().parent.parent
output = root / "pages-dist"
(output / "docs").mkdir(parents=True, exist_ok=True)
for filename in ("index.html", "archive.html", "desk.css", "desk.mjs", "run.mjs", "dashboard.html", "login.html", "studio.css", "studio.js", "app.js", "site.css", "style.css", "core.mjs", "sw.js", "manifest.webmanifest", "icon.svg"):
    source = root / filename
    if source.is_file():
        copy2(source, output / filename)
for source in (root / "docs").iterdir():
    if source.suffix in {".html", ".md", ".json", ".pdf", ".png", ".jpg", ".svg"} or source.name == "presentation.css":
        copy2(source, output / "docs" / source.name)
copytree(root / "lab", output / "lab", dirs_exist_ok=True)
copytree(root / "semester", output / "semester", dirs_exist_ok=True)
copytree(root / "topology", output / "topology", dirs_exist_ok=True)

copytree(root / "room", output / "room", dirs_exist_ok=True)
