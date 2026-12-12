"""Import the attached résumé into JobDesk through its local Profile API."""

import json
import os
import sys
from datetime import datetime
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

PROFILE_URL = "http://127.0.0.1:8000/api/profile"
PROFILE = {
    "name": "Pranati S. R.",
    "contact": "Chennai, Tamil Nadu  |  +91 94429 65051  |  pranatisr06@gmail.com  |  github.com/pranati2006",
    "education": (
        "# Vellore Institute of Technology, Chennai || 2024–2028\n"
        "B.Tech in Computer Science and Engineering (Data Science), Third Year | Current CGPA: 9.56/10\n"
        "The Camford International School :: Class XII: 97% | Class X: 97%"
    ),
    "experience": (
        "# AI Engineering & Full-Stack Intern, Lunorsoft (VIT startup)\n"
        "- Contributed to an online learning platform through AI engineering, AI feature integration, "
        "and full-stack development.\n"
        "# Frontend Developer Intern, EMAK Software Company\n"
        "- Developed frontend architecture for two enterprise auto-finance applications and designed "
        "modular, responsive interfaces for financial workflows."
    ),
    "projects": (
        "# Cross-Domain Road Damage Detection  |  Python, Ultralytics YOLOv8, RDD2022\n"
        "- Trained a YOLOv8n baseline on RDD2022 to detect cracks and potholes across four classes. "
        "The baseline reached 54.47% mAP50 and 25.08% mAP50–95 on Japan validation data.\n"
        "- Benchmarked GhostYOLO at 38% fewer parameters (1.87M vs. 3.01M) and 47.58% mAP50, "
        "quantifying the model size and accuracy trade-off.\n"
        "- Explored confidence-filtered pseudo-labeling for adapting the detector to Indian road imagery.\n"
        "# Space Traffic Management and Collision Avoidance  |  React.js, CesiumJS, FastAPI\n"
        "- Built a satellite monitoring web app with 3D orbital visualization and grid-based screening "
        "for potential close approaches.\n"
        "- Filtered candidate pairs by altitude, time, and square latitude–longitude grid cells, "
        "reducing runtime by 60–70% compared with clustering and pairwise calculations.\n"
        "# Startup Success Predictor  |  Machine Learning, Deep Learning\n"
        "- Built a web app that predicts startup success, defined using the number of positive reviews "
        "and installations.\n"
        "- Compared 10 models across multiple families, including deep learning models such as transformers. "
        "A decision tree performed best in the evaluation.\n"
        "# Shared Gallery  |  Full-Stack Web Application\n"
        "- Built a group photo-sharing app using full-stack development, user authentication, uploads, "
        "and cloud storage. Friends can browse a shared gallery without saving copies to their devices.\n"
        "# Customizable Data Table  |  Frontend Component\n"
        "- Used component-based frontend design and configurable form inputs to build a reusable data-entry "
        "table for multiple web applications.\n"
        "# Task Manager  |  Full-Stack Web Application\n"
        "- Built a full-stack task manager with user authorization, persistent task data, and a user-friendly "
        "interface for managing tasks across sessions."
    ),
    "skills": (
        "Programming :: Python, Java, C, C++, R, JavaScript, TypeScript, SQL\n"
        "Web :: React.js, CesiumJS, FastAPI, Node.js, Express.js, HTML5, CSS3\n"
        "AI/ML and Data :: Machine learning, deep learning, decision trees, transformers, YOLOv8, "
        "object detection, pseudo-labeling, data preprocessing, predictive analytics, Tableau\n"
        "Databases and Tools :: MySQL, MongoDB, Oracle, Git, GitHub, Kanban, cloud computing fundamentals"
    ),
    "activities": (
        "# Google Developer Groups (GDG), VIT Chennai  |  Member\n"
        "- Collaborate on team software projects in GitHub and use Agile Kanban to organize tasks "
        "and track progress.\n"
        "Designers Club, Modeling Department Member  |  The Camford International School, House Captain\n"
        "Full-Stack Web Development Certification (Launched)  |  Machine Learning Specialization (in progress)"
    ),
    "languages": "English (professional proficiency), Tamil (native/bilingual)",
}


def call_profile(profile=None):
    if profile is None:
        request = Request(PROFILE_URL)
    else:
        request = Request(
            PROFILE_URL,
            data=json.dumps(profile).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="PUT",
        )
    with urlopen(request, timeout=10) as response:
        return json.load(response)


def main():
    current = call_profile()
    if not isinstance(current, dict) or not PROFILE.keys() <= current.keys():
        raise ValueError("The Profile API is incompatible. Start the updated JobDesk server first.")
    if current == PROFILE:
        print("Your résumé is already in JobDesk. Refresh the browser and open Profile.")
        return
    if any(current.values()):
        answer = input("Replace your existing JobDesk profile with the attached résumé? [y/N] ")
        if answer.strip().lower() not in {"y", "yes"}:
            print("Import canceled.")
            return
        root = Path(os.environ.get("LOCALAPPDATA") or Path.home())
        backup_dir = root / "JobDesk" / "profile-backups"
        backup_dir.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.now().strftime("%Y%m%d-%H%M%S-%f")
        backup = backup_dir / f"profile-{timestamp}.json"
        backup.write_text(json.dumps(current, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
        print(f"Previous profile backed up to {backup}")
    if call_profile(PROFILE) != PROFILE:
        raise ValueError("JobDesk did not return the expected profile. Check Profile before retrying.")
    print("Imported. Refresh JobDesk, open Profile, and select Preview PDF.")


if __name__ == "__main__":
    try:
        main()
    except HTTPError as error:
        sys.exit(f"JobDesk responded with HTTP {error.code}. Check that the updated server is running.")
    except URLError as error:
        sys.exit(f"Could not reach JobDesk at 127.0.0.1:8000. Start JobDesk and retry. ({error.reason})")
    except (OSError, ValueError) as error:
        sys.exit(str(error))
