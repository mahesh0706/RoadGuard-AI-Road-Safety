<img width="1920" height="1080" alt="Screenshot 2026-12-07 232753" src="https://github.com/user-attachments/assets/110b0dfc-fafc-4aca-9922-4a16711bacd2" />




# RoadGuard — AI Road Defect & Pothole Detection System

Full-stack road safety monitoring application built with **FastAPI**, **Ultralytics YOLO11n**, **OpenCV**, **FFmpeg**, and **React (Vite)** to analyze dashcam videos and track road surface hazards.

## Features
- **Dashcam Video Analysis:** Upload dashcam clips (`MP4`, `MOV`, `AVI`) and run frame-by-frame pothole and road-defect detection using **YOLO11n** (`yolo11n.pt`).
- **Browser-Compatible Playback:** Transcodes processed videos with **FFmpeg** (`libx264`) and extracts metadata using **FFprobe**.
- **Detection History & Dashboard:** Logs detection counts and analysis records in `detection_history.json` with summary cards, road condition map view, and detection history table.

## Tech Stack
- **Backend:** Python, FastAPI, Uvicorn, Ultralytics YOLO11n, OpenCV, FFmpeg / FFprobe
- **Frontend:** React, Vite, HTML5, CSS3, JavaScript
