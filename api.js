const API_BASE_URL = "http://127.0.0.1:8000";

export async function getDetections() {
  const response = await fetch(`${API_BASE_URL}/detections`);

  if (!response.ok) {
    throw new Error("Failed to fetch detections");
  }

  return response.json();
}

export async function getHealth() {
  const response = await fetch(`${API_BASE_URL}/health`);

  if (!response.ok) {
    throw new Error("Backend is not running");
  }

  return response.json();
}