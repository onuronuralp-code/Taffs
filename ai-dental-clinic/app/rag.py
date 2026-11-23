import os

def load_knowledge() -> str:
    path = "data/knowledge.txt"
    if os.path.exists(path):
        with open(path, "r", encoding="utf-8") as f:
            return f.read().strip()
    return ""
