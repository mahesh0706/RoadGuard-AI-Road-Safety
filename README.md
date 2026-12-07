

<img width="1920" height="956" alt="image" src="https://github.com/user-attachments/assets/b9a613d2-22e8-4aa0-b065-30cfa8fe8c78" />
<img width="1920" height="958" alt="image" src="https://github.com/user-attachments/assets/d30c4693-41e3-4908-a6b7-26b38f656ac0" />
<img width="1920" height="958" alt="image" src="https://github.com/user-attachments/assets/b31a26c9-cfb4-427d-a0e4-48919f02ba1a" />
# RoadGuard — AI Road Defect & Pothole Detection System

Full-stack road safety monitoring application built with **FastAPI**, **Ultralytics YOLO11n**, **OpenCV**, **FFmpeg**, and **React (Vite)** to analyze dashcam videos and track road surface hazards.

## Features
- **Dashcam Video Analysis:** Upload dashcam clips (`MP4`, `MOV`, `AVI`) and run frame-by-frame pothole and road-defect detection using **YOLO11n** (`yolo11n.pt`).
- **Browser-Compatible Playback:** Transcodes processed videos with **FFmpeg** (`libx264`) and extracts metadata using **FFprobe**.
- **Detection History & Dashboard:** Logs detection counts and analysis records in `detection_history.json` with summary cards, road condition map view, and detection history table.

## Tech Stack
- **Backend:** Python, FastAPI, Uvicorn, Ultralytics YOLO11n, OpenCV, FFmpeg / FFprobe
- **Frontend:** React, Vite, HTML5, CSS3, JavaScript
