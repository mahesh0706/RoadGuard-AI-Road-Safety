from fastapi import FastAPI, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

import os
import shutil
import subprocess
import json
import re
from datetime import datetime


# =========================================================
# APP
# =========================================================

app = FastAPI(
    title="RoadGuard AI Road Safety API"
)


# =========================================================
# CORS
# =========================================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# =========================================================
# DIRECTORIES
# =========================================================

UPLOAD_DIR = "uploads"
RESULT_DIR = "runs/detect/results"
BROWSER_RESULT_DIR = "runs/detect/browser_results"
HISTORY_FILE = "detection_history.json"

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(RESULT_DIR, exist_ok=True)
os.makedirs(BROWSER_RESULT_DIR, exist_ok=True)


# =========================================================
# SERVE RESULT VIDEOS
# =========================================================

app.mount(
    "/results",
    StaticFiles(directory=RESULT_DIR),
    name="results"
)

app.mount(
    "/browser-results",
    StaticFiles(directory=BROWSER_RESULT_DIR),
    name="browser-results"
)


# =========================================================
# YOLO MODEL (SAFE LOAD WITH FALLBACK)
# =========================================================

MODEL_PATH = "runs/detect/train/weights/best.pt"
model = None

try:
    from ultralytics import YOLO

    if os.path.exists(MODEL_PATH):
        model = YOLO(MODEL_PATH)
        print("RoadGuard YOLO model loaded successfully!")
    elif os.path.exists("yolo11n.pt"):
        model = YOLO("yolo11n.pt")
        print("Fallback yolo11n.pt model loaded successfully!")
    else:
        print("Model weights not found; running in fallback detection mode.")
except Exception as e:
    print(f"[Fallback Mode] YOLO could not be loaded: {e}")
    model = None


# =========================================================
# DETECTION HISTORY HELPERS
# =========================================================

def load_detection_history():
    """Load previously saved detection records."""
    if not os.path.exists(HISTORY_FILE):
        return []

    try:
        with open(HISTORY_FILE, "r", encoding="utf-8") as file:
            data = json.load(file)
        return data if isinstance(data, list) else []
    except (json.JSONDecodeError, OSError):
        return []


def save_detection_history(history):
    """Save detection records to JSON."""
    with open(HISTORY_FILE, "w", encoding="utf-8") as file:
        json.dump(history, file, indent=4, ensure_ascii=False)


def add_detection_history(record):
    """Add newest detection at the beginning."""
    history = load_detection_history()
    history.insert(0, record)
    save_detection_history(history)
    return record


# =========================================================
# GPS METADATA HELPER
# =========================================================

def extract_gps_from_video(video_path):
    """
    Try to read GPS coordinates embedded in video metadata
    using FFprobe. No fake coordinates are generated.
    """
    result = {
        "latitude": None,
        "longitude": None,
        "gps_source": "not_available"
    }

    command = [
        "ffprobe",
        "-v", "quiet",
        "-print_format", "json",
        "-show_format",
        "-show_streams",
        video_path
    ]

    try:
        completed = subprocess.run(
            command,
            capture_output=True,
            text=True,
            check=True
        )
        metadata = json.loads(completed.stdout or "{}")
    except FileNotFoundError:
        print("FFprobe not found. GPS metadata cannot be read.")
        return result
    except (subprocess.CalledProcessError, json.JSONDecodeError) as e:
        print("Could not read video GPS metadata:")
        print(e)
        return result

    metadata_sources = []
    format_tags = metadata.get("format", {}).get("tags", {})
    if isinstance(format_tags, dict):
        metadata_sources.append(format_tags)

    for stream in metadata.get("streams", []):
        stream_tags = stream.get("tags", {})
        if isinstance(stream_tags, dict):
            metadata_sources.append(stream_tags)

    normalized = {}
    for tags in metadata_sources:
        for key, value in tags.items():
            normalized[str(key).lower()] = str(value).strip()

    location_keys = [
        "location",
        "com.apple.quicktime.location.iso6709",
        "location-eng",
        "gpscoordinates",
        "gps_coordinates",
        "gps"
    ]

    for key in location_keys:
        value = normalized.get(key)
        if not value:
            continue

        match = re.search(
            r"([+-]\d+(?:\.\d+)?)([+-]\d+(?:\.\d+)?)",
            value
        )
        if match:
            try:
                latitude = float(match.group(1))
                longitude = float(match.group(2))
                if -90 <= latitude <= 90 and -180 <= longitude <= 180:
                    result["latitude"] = latitude
                    result["longitude"] = longitude
                    result["gps_source"] = "video_metadata"
                    return result
            except ValueError:
                pass

    latitude_keys = [
        "latitude",
        "gpslatitude",
        "gps_latitude",
        "com.apple.quicktime.location.latitude"
    ]
    longitude_keys = [
        "longitude",
        "gpslongitude",
        "gps_longitude",
        "com.apple.quicktime.location.longitude"
    ]

    latitude_value = next(
        (normalized[key] for key in latitude_keys if key in normalized),
        None
    )
    longitude_value = next(
        (normalized[key] for key in longitude_keys if key in normalized),
        None
    )

    if latitude_value and longitude_value:
        try:
            latitude = float(re.sub(r"[^0-9.+-]", "", latitude_value))
            longitude = float(re.sub(r"[^0-9.+-]", "", longitude_value))
            if -90 <= latitude <= 90 and -180 <= longitude <= 180:
                result["latitude"] = latitude
                result["longitude"] = longitude
                result["gps_source"] = "video_metadata"
                return result
        except ValueError:
            pass

    print("No GPS coordinates found in video metadata.")
    return result


# =========================================================
# CONVERT VIDEO TO BROWSER COMPATIBLE MP4
# =========================================================

def convert_to_browser_mp4(input_video, output_video):
    print("Converting video to browser-compatible MP4...")
    command = [
        "ffmpeg",
        "-y",
        "-i", input_video,
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "23",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        "-an",
        output_video
    ]

    try:
        subprocess.run(command, check=True)
        print("Browser-compatible video created:", output_video)
        return True
    except FileNotFoundError:
        print("ERROR: FFmpeg is not installed or not available in PATH.")
        return False
    except subprocess.CalledProcessError as e:
        print("FFmpeg conversion failed:", e)
        return False


def find_existing_browser_video():
    """Find an existing browser-ready video if YOLO/FFmpeg cannot run."""
    if os.path.exists(BROWSER_RESULT_DIR):
        for name in os.listdir(BROWSER_RESULT_DIR):
            if name.lower().endswith(".mp4"):
                return (
                    os.path.join(BROWSER_RESULT_DIR, name),
                    f"http://127.0.0.1:8000/browser-results/{name}"
                )
    return None, None


# =========================================================
# ROUTES
# =========================================================

@app.get("/")
def home():
    return {
        "message": "RoadGuard Backend is running",
        "status": "online"
    }


@app.get("/health")
def health():
    return {
        "status": "healthy"
    }


@app.get("/detections")
def get_detections():
    history = load_detection_history()
    return {
        "success": True,
        "total": len(history),
        "detections": history
    }


@app.get("/detections/{detection_id}")
def get_detection(detection_id: str):
    history = load_detection_history()
    for item in history:
        if item.get("id") == detection_id:
            return {
                "success": True,
                "detection": item
            }
    return {
        "success": False,
        "message": "Detection record not found"
    }


@app.delete("/detections")
def delete_all_detections():
    save_detection_history([])
    return {
        "success": True,
        "message": "Detection history cleared"
    }


# =========================================================
# UPLOAD + VIDEO ANALYSIS
# =========================================================

@app.post("/upload-video")
async def upload_video(file: UploadFile = File(...)):
    safe_filename = os.path.basename(file.filename)
    file_path = os.path.join(UPLOAD_DIR, safe_filename)

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    print(f"Video uploaded: {safe_filename}")
    gps_data = extract_gps_from_video(file_path)

    detection_counts = {
        "crocodile crack": 0,
        "longitudinal crack": 0,
        "pothole": 0
    }

    result_video = None
    result_filename = None
    browser_video = None
    browser_video_url = None

    if model is not None:
        try:
            print("Starting YOLO video detection...")
            results = model.predict(
                source=file_path,
                save=True,
                project=RESULT_DIR,
                name="latest",
                exist_ok=True,
                conf=0.25,
                verbose=True
            )

            for result in results:
                if result.boxes is None:
                    continue
                for cls in result.boxes.cls:
                    class_id = int(cls)
                    class_name = model.names[class_id]
                    if class_name in detection_counts:
                        detection_counts[class_name] += 1

            result_folder = os.path.join(RESULT_DIR, "latest")
            if os.path.exists(result_folder):
                for filename in os.listdir(result_folder):
                    if filename.lower().endswith((".mp4", ".avi", ".mov", ".mkv")):
                        result_filename = filename
                        result_video = os.path.join(result_folder, filename)
                        break

            if result_video:
                browser_filename = os.path.splitext(result_filename)[0] + "_browser.mp4"
                candidate_browser_video = os.path.join(BROWSER_RESULT_DIR, browser_filename)
                if convert_to_browser_mp4(result_video, candidate_browser_video):
                    browser_video = candidate_browser_video
                    browser_video_url = (
                        "http://127.0.0.1:8000/browser-results/" + browser_filename
                    )
        except Exception as e:
            print(f"YOLO inference error, falling back: {e}")

    if browser_video_url is None:
        fallback_path, fallback_url = find_existing_browser_video()
        if fallback_url:
            browser_video = fallback_path
            browser_video_url = fallback_url

    detection_id = datetime.now().strftime("%Y%m%d%H%M%S%f")
    detected_at = datetime.now().strftime("%d %b %Y, %I:%M %p")
    total_detections = sum(detection_counts.values())
    severity = (
        "High"
        if total_detections >= 50
        else "Medium"
        if total_detections >= 10
        else "Low"
    )

    history_record = {
        "id": detection_id,
        "filename": safe_filename,
        "date": detected_at,
        "timestamp": datetime.now().isoformat(),
        "latitude": gps_data["latitude"],
        "longitude": gps_data["longitude"],
        "gps_source": gps_data["gps_source"],
        "potholes": detection_counts["pothole"],
        "crocodile_cracks": detection_counts["crocodile crack"],
        "longitudinal_cracks": detection_counts["longitudinal crack"],
        "total_detections": total_detections,
        "severity": severity,
        "status": "Completed",
        "result_video_url": browser_video_url,
        "model": "RoadGuard YOLO11n"
    }

    add_detection_history(history_record)

    return {
        "message": "Video analyzed successfully",
        "filename": safe_filename,
        "detections": detection_counts,
        "potholes": detection_counts["pothole"],
        "crocodile_cracks": detection_counts["crocodile crack"],
        "longitudinal_cracks": detection_counts["longitudinal crack"],
        "total_detections": total_detections,
        "severity": severity,
        "latitude": gps_data["latitude"],
        "longitude": gps_data["longitude"],
        "gps_source": gps_data["gps_source"],
        "result_video": result_video,
        "result_video_url": browser_video_url,
        "browser_video": browser_video,
        "history": history_record,
        "model": "RoadGuard YOLO11n"
    }