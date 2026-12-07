import { useEffect, useRef, useState } from "react";
import "./App.css";
import { getDetections } from "./api";

const tableHeaderStyle = {
  padding: "14px 16px",
  fontSize: "12px",
  color: "#64748b",
  fontWeight: 700,
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  borderBottom: "1px solid #e6ebf2",
};

const tableCellStyle = {
  padding: "15px 16px",
  fontSize: "13px",
  color: "#334155",
  borderBottom: "1px solid #eef2f7",
  verticalAlign: "middle",
};

const BACKEND_URL = "http://127.0.0.1:8000";

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

  const [video, setVideo] = useState(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [processedVideoUrl, setProcessedVideoUrl] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisComplete, setAnalysisComplete] = useState(false);

  const [analysisResult, setAnalysisResult] = useState(null);
  const [resultVideoUrl, setResultVideoUrl] = useState("");

  const [detectionFilter, setDetectionFilter] = useState("All");
  const [detectionSearch, setDetectionSearch] = useState("");

  const [detections, setDetections] = useState([]);
  const [detectionsLoading, setDetectionsLoading] = useState(true);
  const [detectionsError, setDetectionsError] = useState("");

  const fileInputRef = useRef(null);

  const fetchDetections = async () => {
    try {
      setDetectionsLoading(true);
      const data = await getDetections();
      const list = Array.isArray(data) ? data : data?.detections || [];
      setDetections(list);
      setDetectionsError("");
    } catch (error) {
      console.error("Failed to fetch detections:", error);
      setDetectionsError("Unable to load detection history.");
    } finally {
      setDetectionsLoading(false);
    }
  };

  useEffect(() => {
    fetchDetections();
  }, []);

  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
    };
  }, [videoUrl]);

  const menuItems = [
    { name: "Dashboard", icon: "▦" },
    { name: "Live Map", icon: "⌖" },
    { name: "Detections", icon: "◉" },
    { name: "Roads", icon: "⌁" },
    { name: "Analytics", icon: "▥" },
  ];

  const handleVideoSelect = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("video/")) {
      alert("Please select a valid video file.");
      return;
    }

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }

    const localUrl = URL.createObjectURL(file);
    setVideo(file);
    setVideoUrl(localUrl);

    setAnalysisComplete(false);
    setAnalysisResult(null);
    setResultVideoUrl("");
    setProcessedVideoUrl("");
  };

  const removeVideo = () => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }

    setVideo(null);
    setVideoUrl("");
    setAnalysisComplete(false);
    setAnalysisResult(null);
    setResultVideoUrl("");
    setProcessedVideoUrl("");

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const startAnalysis = async () => {
    if (!video) {
      alert("Please select a video first.");
      return;
    }

    setIsAnalyzing(true);
    setAnalysisComplete(false);
    setAnalysisResult(null);
    setResultVideoUrl("");
    setProcessedVideoUrl("");

    try {
      const formData = new FormData();
      formData.append("file", video);

      const response = await fetch(`${BACKEND_URL}/upload-video`, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        throw new Error(`Backend error: ${response.status}`);
      }

      const data = await response.json();
      setAnalysisResult(data);
      await fetchDetections();

      let nextProcessedUrl = "";
      if (data.result_video_url) {
        nextProcessedUrl = data.result_video_url;
      } else if (data.result_video) {
        const normalizedPath = String(data.result_video)
          .replace(/\\/g, "/")
          .replace(/^.*runs\/detect\/results\//, "");
        nextProcessedUrl = `${BACKEND_URL}/results/${normalizedPath}`;
      }

      if (nextProcessedUrl) {
        const cacheBustedUrl = `${nextProcessedUrl}${
          nextProcessedUrl.includes("?") ? "&" : "?"
        }t=${Date.now()}`;

        setResultVideoUrl(cacheBustedUrl);
        setProcessedVideoUrl(cacheBustedUrl);
      }

      setAnalysisComplete(true);
    } catch (error) {
      console.error("UPLOAD / ANALYSIS ERROR:", error);
      setAnalysisComplete(false);
      alert("Video analysis failed.\n\nPlease make sure FastAPI backend is running.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const openVideoPage = () => {
    setActivePage("Video Analysis");
  };

  const latestDetection = detections.length > 0 ? detections[0] : null;

  const potholeCount = Number(
    analysisResult?.detections?.pothole ?? analysisResult?.potholes ?? 0
  );
  const crocodileCrackCount = Number(
    analysisResult?.detections?.["crocodile crack"] ??
      analysisResult?.crocodile_cracks ??
      0
  );
  const longitudinalCrackCount = Number(
    analysisResult?.detections?.["longitudinal crack"] ??
      analysisResult?.longitudinal_cracks ??
      0
  );
  const totalDetections = Number(
    analysisResult?.total_detections ??
      potholeCount + crocodileCrackCount + longitudinalCrackCount
  );

  const historyPotholes = detections.reduce(
    (sum, item) => sum + Number(item.potholes || 0),
    0
  );
  const historyTotalDetections = detections.reduce(
    (sum, item) => sum + Number(item.total_detections || 0),
    0
  );

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-icon">🛣️</div>
          <div>
            <h2>RoadGuard</h2>
            <span>AI Road Safety</span>
          </div>
        </div>

        <div className="menu-section">
          <p className="menu-title">MAIN MENU</p>
          {menuItems.map((item) => (
            <button
              key={item.name}
              className={`menu-item ${activePage === item.name ? "active" : ""}`}
              onClick={() => setActivePage(item.name)}
            >
              <span className="menu-icon">{item.icon}</span>
              {item.name}
            </button>
          ))}
        </div>

        <div className="sidebar-bottom">
          <button
            className={`menu-item ${activePage === "Settings" ? "active" : ""}`}
            onClick={() => setActivePage("Settings")}
          >
            <span className="menu-icon">⚙</span>
            Settings
          </button>

          <div className="system-status">
            <span className="status-dot"></span>
            <div>
              <strong>AI System Online</strong>
              <small>All services running</small>
            </div>
          </div>
        </div>
      </aside>

      <main className="main">
        <header className="header">
          <div>
            <p className="breadcrumb">RoadGuard / {activePage}</p>
            <h1>{activePage}</h1>
          </div>

          <div className="header-actions">
            <button className="notification">
              🔔<span></span>
            </button>

            <div className="profile">
              <div className="avatar">A</div>
              <div>
                <strong>Admin</strong>
                <small>Administrator</small>
              </div>
              <span>⌄</span>
            </div>
          </div>
        </header>

        {activePage === "Dashboard" && (
          <div className="content">
            <section className="welcome">
              <div>
                <span className="eyebrow">AI-POWERED ROAD MONITORING</span>
                <h2>Road Safety Overview</h2>
                <p>
                  Monitor potholes and road-surface conditions detected through dashcam analysis.
                </p>
              </div>

              <button className="upload-btn" onClick={openVideoPage}>
                + Analyze Video
              </button>
            </section>

            <section className="stats">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Potholes</span>
                  <div className="stat-icon blue">◉</div>
                </div>
                <h3>{analysisComplete ? potholeCount : "—"}</h3>
                <p className="positive">
                  AI Detection<span>current analysis</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Crocodile Cracks</span>
                  <div className="stat-icon red">!</div>
                </div>
                <h3>{analysisComplete ? crocodileCrackCount : "—"}</h3>
                <p className="danger">
                  YOLO Detection<span>current analysis</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Longitudinal Cracks</span>
                  <div className="stat-icon orange">●</div>
                </div>
                <h3>{analysisComplete ? longitudinalCrackCount : "—"}</h3>
                <p className="positive">
                  YOLO Detection<span>current analysis</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Detections</span>
                  <div className="stat-icon green">✓</div>
                </div>
                <h3>{analysisComplete ? totalDetections : "—"}</h3>
                <p className="positive">
                  AI Results<span>current analysis</span>
                </p>
              </div>
            </section>

            <section className="dashboard-grid">
              <div className="card map-card">
                <div className="card-header">
                  <div>
                    <h3>Road Condition Map</h3>
                    <p>Live pothole detection locations</p>
                  </div>
                  <button className="view-btn" onClick={() => setActivePage("Live Map")}>
                    View Full Map →
                  </button>
                </div>

                <div className="map">
                  <div className="map-road road-one"></div>
                  <div className="map-road road-two"></div>
                  <div className="map-road road-three"></div>
                  <div className="map-road road-four"></div>
                  <div className="map-marker marker-1 high">!</div>
                  <div className="map-marker marker-2 medium">!</div>
                  <div className="map-marker marker-3 high">!</div>
                  <div className="map-marker marker-4 low">!</div>
                  <div className="map-marker marker-5 medium">!</div>
                  <div className="map-label">📍 Nellore Road Network</div>
                </div>

                <div className="map-legend">
                  <div>
                    <span className="legend-dot high-dot"></span>High Severity
                  </div>
                  <div>
                    <span className="legend-dot medium-dot"></span>Medium
                  </div>
                  <div>
                    <span className="legend-dot low-dot"></span>Low
                  </div>
                </div>
              </div>

              <div className="card detections-card">
                <div className="card-header">
                  <div>
                    <h3>Recent Detections</h3>
                    <p>Latest potholes identified by AI</p>
                  </div>
                  <button className="more-btn">•••</button>
                </div>

                <div className="detection-list">
                  <div className="detection">
                    <div className="detection-icon high-bg">!</div>
                    <div className="detection-info">
                      <strong>Pothole Detection</strong>
                      <span>AI Road Analysis</span>
                    </div>
                    <div className="detection-right">
                      <b className="severity high-text">AI</b>
                      <small>YOLO11n</small>
                    </div>
                  </div>

                  <div className="detection">
                    <div className="detection-icon medium-bg">!</div>
                    <div className="detection-info">
                      <strong>Crocodile Crack</strong>
                      <span>Road surface defect</span>
                    </div>
                    <div className="detection-right">
                      <b className="severity medium-text">AI</b>
                      <small>Detection</small>
                    </div>
                  </div>

                  <div className="detection">
                    <div className="detection-icon low-bg">!</div>
                    <div className="detection-info">
                      <strong>Longitudinal Crack</strong>
                      <span>Road surface defect</span>
                    </div>
                    <div className="detection-right">
                      <b className="severity low-text">AI</b>
                      <small>Detection</small>
                    </div>
                  </div>
                </div>

                <button className="full-list" onClick={() => setActivePage("Detections")}>
                  View All Detections →
                </button>
              </div>
            </section>

            <section className="bottom-grid">
              <div className="card">
                <div className="card-header">
                  <div>
                    <h3>AI Model</h3>
                    <p>Road defect detection model</p>
                  </div>
                  <strong className="confidence">YOLO11n</strong>
                </div>

                <div className="progress-container">
                  <div className="progress-bar">
                    <div className="progress-fill"></div>
                  </div>
                  <div className="progress-info">
                    <span>Trained model</span>
                    <span>Active</span>
                  </div>
                </div>
              </div>

              <div className="card">
                <div className="card-header">
                  <div>
                    <h3>Detection Status</h3>
                    <p>Current AI processing status</p>
                  </div>
                  <strong className="vehicle-count">
                    {analysisComplete ? totalDetections : "—"}
                  </strong>
                </div>

                <div className="vehicle-status">
                  <span className="status-dot"></span>
                  {analysisComplete
                    ? "Analysis completed successfully"
                    : "Waiting for video analysis"}
                </div>
              </div>
            </section>
          </div>
        )}

        {activePage === "Video Analysis" && (
          <div className="video-page">
            <div className="video-intro">
              <div>
                <span className="eyebrow">AI VIDEO ANALYSIS</span>
                <h2>Analyze Dashcam Footage</h2>
                <p>Upload a dashcam video to identify road-surface defects and potholes.</p>
              </div>

              <button className="back-btn" onClick={() => setActivePage("Dashboard")}>
                ← Back to Dashboard
              </button>
            </div>

            <div className="video-layout">
              <div className="card video-upload-card">
                <div className="card-header">
                  <div>
                    <h3>Dashcam Video</h3>
                    <p>Supported formats: MP4, MOV, AVI</p>
                  </div>
                </div>

                {!video ? (
                  <div className="upload-area" onClick={() => fileInputRef.current?.click()}>
                    <div className="upload-icon">🎥</div>
                    <h3>Upload Dashcam Video</h3>
                    <p>Click here to select a video</p>
                    <span className="browse-btn">Browse Video</span>
                    <small>Maximum file size: 500 MB</small>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="video/*"
                      onChange={handleVideoSelect}
                      hidden
                    />
                  </div>
                ) : (
                  <div className="video-preview">
                    <video
                      key={processedVideoUrl || videoUrl}
                      src={processedVideoUrl || videoUrl}
                      controls
                      playsInline
                      autoPlay={Boolean(processedVideoUrl)}
                      preload="auto"
                    />

                    <div className="selected-video">
                      <div>
                        <strong>{video.name}</strong>
                        <span>{(video.size / (1024 * 1024)).toFixed(2)} MB</span>
                      </div>

                      <button className="remove-video" onClick={removeVideo}>
                        Remove
                      </button>
                    </div>
                  </div>
                )}

                <button
                  className={`start-analysis ${!video ? "disabled" : ""}`}
                  disabled={!video || isAnalyzing}
                  onClick={startAnalysis}
                >
                  {isAnalyzing ? "Analyzing Video..." : "Start AI Analysis"}
                </button>
              </div>

              <div className="card analysis-card">
                <div className="card-header">
                  <div>
                    <h3>Analysis Status</h3>
                    <p>AI detection pipeline</p>
                  </div>

                  <span
                    className={`analysis-status ${
                      isAnalyzing ? "processing" : analysisComplete ? "completed" : "waiting"
                    }`}
                  >
                    {isAnalyzing ? "Processing" : analysisComplete ? "Completed" : "Waiting"}
                  </span>
                </div>

                <div className="pipeline">
                  <div className={`pipeline-step ${video ? "done" : ""}`}>
                    <div className="pipeline-number">1</div>
                    <div>
                      <strong>Video Uploaded</strong>
                      <span>Dashcam footage selected</span>
                    </div>
                  </div>

                  <div className={`pipeline-step ${isAnalyzing || analysisComplete ? "done" : ""}`}>
                    <div className="pipeline-number">2</div>
                    <div>
                      <strong>AI Detection</strong>
                      <span>YOLO11 road defect detection</span>
                    </div>
                  </div>

                  <div className={`pipeline-step ${analysisComplete ? "done" : ""}`}>
                    <div className="pipeline-number">3</div>
                    <div>
                      <strong>Generate Results</strong>
                      <span>Prepare detection report</span>
                    </div>
                  </div>
                </div>

                {analysisComplete && analysisResult && (
                  <div className="demo-results">
                    <h3>YOLO Detection Results</h3>
                    <div className="result-grid">
                      <div>
                        <strong>{potholeCount}</strong>
                        <span>Potholes</span>
                      </div>
                      <div>
                        <strong>{crocodileCrackCount}</strong>
                        <span>Crocodile Cracks</span>
                      </div>
                      <div>
                        <strong>{longitudinalCrackCount}</strong>
                        <span>Longitudinal Cracks</span>
                      </div>
                    </div>
                    <div className="demo-note">
                      ✅ Actual YOLO11n detection completed successfully.
                    </div>
                  </div>
                )}
              </div>
            </div>

            {analysisComplete && resultVideoUrl && (
              <div className="card" style={{ marginTop: "24px", padding: "24px" }}>
                <div className="card-header">
                  <div>
                    <h3>🎯 AI Processed Result Video</h3>
                    <p>YOLO11n bounding boxes drawn on the dashcam footage</p>
                  </div>
                  <span className="analysis-status completed">Ready</span>
                </div>

                <div
                  style={{
                    width: "100%",
                    marginTop: "20px",
                    borderRadius: "12px",
                    overflow: "hidden",
                    background: "#000",
                  }}
                >
                  <video
                    key={resultVideoUrl}
                    src={resultVideoUrl}
                    controls
                    autoPlay
                    playsInline
                    preload="auto"
                    style={{
                      width: "100%",
                      maxHeight: "600px",
                      display: "block",
                      background: "#000",
                    }}
                  >
                    Your browser does not support video playback.
                  </video>
                </div>

                <div
                  style={{
                    marginTop: "16px",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    flexWrap: "wrap",
                  }}
                >
                  <div>
                    <strong>Detection Summary</strong>
                    <p style={{ marginTop: "6px" }}>
                      {totalDetections} total detections found in this video.
                    </p>
                    <p style={{ marginTop: "4px", fontSize: "13px", opacity: 0.7 }}>
                      Potholes: {potholeCount} | Crocodile Cracks: {crocodileCrackCount} |
                      Longitudinal Cracks: {longitudinalCrackCount}
                    </p>
                  </div>

                  <a
                    href={resultVideoUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="upload-btn"
                    style={{ textDecoration: "none", display: "inline-block" }}
                  >
                    Open Result Video →
                  </a>
                </div>
              </div>
            )}

            <div className="card detection-info-card">
              <div className="card-header">
                <div>
                  <h3>Detection Data</h3>
                  <p>Information generated from the uploaded video</p>
                </div>
              </div>

              <div className="data-grid">
                <div className="data-item">
                  <span className="data-icon">📍</span>
                  <div>
                    <strong>GPS Location</strong>
                    <small>
                      {analysisResult?.latitude != null && analysisResult?.longitude != null
                        ? `${analysisResult.latitude}, ${analysisResult.longitude}`
                        : "Latitude & longitude"}
                    </small>
                  </div>
                </div>

                <div className="data-item">
                  <span className="data-icon">🕐</span>
                  <div>
                    <strong>Timestamp</strong>
                    <small>{analysisResult?.history?.date || "Exact detection time"}</small>
                  </div>
                </div>

                <div className="data-item">
                  <span className="data-icon">🛣️</span>
                  <div>
                    <strong>Road Information</strong>
                    <small>{analysisResult?.filename || "Road name / segment"}</small>
                  </div>
                </div>

                <div className="data-item">
                  <span className="data-icon">⚠️</span>
                  <div>
                    <strong>Severity</strong>
                    <small>{analysisResult?.history?.severity || "Low / Medium / High"}</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activePage === "Detections" && (
          <div className="content" style={{ paddingTop: "28px", paddingBottom: "40px" }}>
            <section className="welcome" style={{ marginBottom: "24px" }}>
              <div>
                <span className="eyebrow">AI DETECTION MONITORING</span>
                <h2>Road Defect Detections</h2>
                <p>Review road-surface defects identified by the RoadGuard YOLO11n model.</p>
              </div>
              <button className="upload-btn" onClick={openVideoPage}>
                + Analyze New Video
              </button>
            </section>

            <section className="stats">
              {[
                ["Total Detections", totalDetections, "✓", "green", "AI Results"],
                ["Potholes", potholeCount, "◉", "blue", "Road surface defect"],
                ["Crocodile Cracks", crocodileCrackCount, "!", "red", "Road surface defect"],
                ["Longitudinal Cracks", longitudinalCrackCount, "●", "orange", "Road surface defect"],
              ].map(([label, value, icon, color, sub]) => (
                <div className="stat-card" key={label}>
                  <div className="stat-top">
                    <span>{label}</span>
                    <div className={`stat-icon ${color}`}>{icon}</div>
                  </div>
                  <h3>{analysisComplete ? value : "—"}</h3>
                  <p className="positive">
                    {sub}
                    <span>{analysisComplete ? "current analysis" : "waiting for analysis"}</span>
                  </p>
                </div>
              ))}
            </section>

            <div className="card" style={{ marginTop: "24px", padding: "24px" }}>
              <div className="card-header">
                <div>
                  <h3>Detection History</h3>
                  <p>Detection results from the latest AI analysis</p>
                </div>
                <span className={`analysis-status ${analysisComplete ? "completed" : "waiting"}`}>
                  {analysisComplete ? "Analysis Complete" : "No Analysis Yet"}
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  gap: "12px",
                  flexWrap: "wrap",
                  marginTop: "20px",
                  marginBottom: "18px",
                }}
              >
                <input
                  type="text"
                  placeholder="Search detection..."
                  value={detectionSearch}
                  onChange={(e) => setDetectionSearch(e.target.value)}
                  style={{
                    flex: "1 1 260px",
                    minWidth: "220px",
                    height: "44px",
                    border: "1px solid #dbe3ef",
                    borderRadius: "10px",
                    padding: "0 14px",
                    outline: "none",
                    fontSize: "14px",
                  }}
                />
                <select
                  value={detectionFilter}
                  onChange={(e) => setDetectionFilter(e.target.value)}
                  style={{
                    height: "44px",
                    minWidth: "170px",
                    border: "1px solid #dbe3ef",
                    borderRadius: "10px",
                    padding: "0 12px",
                    fontSize: "14px",
                    background: "#fff",
                  }}
                >
                  <option value="All">All Types</option>
                  <option value="Pothole">Potholes</option>
                  <option value="Crocodile Crack">Crocodile Cracks</option>
                  <option value="Longitudinal Crack">Longitudinal Cracks</option>
                </select>
              </div>

              {detectionsError && (
                <div style={{ color: "#dc2626", marginBottom: "12px", fontSize: "13px" }}>
                  {detectionsError}
                </div>
              )}

              {detectionsLoading ? (
                <div style={{ textAlign: "center", padding: "40px", color: "#64748b" }}>
                  Loading detection history...
                </div>
              ) : detections.length > 0 ? (
                <div
                  style={{
                    overflowX: "auto",
                    border: "1px solid #e6ebf2",
                    borderRadius: "12px",
                  }}
                >
                  <table
                    style={{
                      width: "100%",
                      borderCollapse: "collapse",
                      minWidth: "760px",
                    }}
                  >
                    <thead>
                      <tr style={{ background: "#f8fafc", textAlign: "left" }}>
                        <th style={tableHeaderStyle}>Detection</th>
                        <th style={tableHeaderStyle}>Type</th>
                        <th style={tableHeaderStyle}>Count</th>
                        <th style={tableHeaderStyle}>Model</th>
                        <th style={tableHeaderStyle}>Status</th>
                        <th style={tableHeaderStyle}>Video</th>
                      </tr>
                    </thead>

                    <tbody>
                      {detections.flatMap((item, index) => {
                        const rows = [
                          {
                            id: `DET-${String(index + 1).padStart(3, "0")}`,
                            type: "Pothole",
                            count: item.potholes ?? 0,
                          },
                          {
                            id: `DET-${String(index + 1).padStart(3, "0")}-C`,
                            type: "Crocodile Crack",
                            count: item.crocodile_cracks ?? 0,
                          },
                          {
                            id: `DET-${String(index + 1).padStart(3, "0")}-L`,
                            type: "Longitudinal Crack",
                            count: item.longitudinal_cracks ?? 0,
                          },
                        ];

                        return rows
                          .filter((row) => {
                            const filterOk =
                              detectionFilter === "All" || row.type === detectionFilter;
                            const q = detectionSearch.trim().toLowerCase();
                            return (
                              filterOk &&
                              (!q ||
                                row.type.toLowerCase().includes(q) ||
                                row.id.toLowerCase().includes(q))
                            );
                          })
                          .map((row) => (
                            <tr key={row.id}>
                              <td style={tableCellStyle}>
                                <strong>{row.id}</strong>
                              </td>
                              <td style={tableCellStyle}>{row.type}</td>
                              <td style={tableCellStyle}>
                                <strong style={{ fontSize: "18px", color: "#1769ff" }}>
                                  {row.count}
                                </strong>
                              </td>
                              <td style={tableCellStyle}>
                                {item.model || "RoadGuard YOLO11n"}
                              </td>
                              <td style={tableCellStyle}>
                                <span
                                  style={{
                                    padding: "6px 10px",
                                    borderRadius: "999px",
                                    background: "#ecfdf5",
                                    color: "#15803d",
                                    fontWeight: 600,
                                    fontSize: "12px",
                                  }}
                                >
                                  Detected
                                </span>
                              </td>
                              <td style={tableCellStyle}>{item.filename || "Current video"}</td>
                            </tr>
                          ));
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div
                  style={{
                    textAlign: "center",
                    padding: "64px 24px",
                    border: "1px dashed #d7deea",
                    borderRadius: "12px",
                    background: "#fafcff",
                  }}
                >
                  <div style={{ fontSize: "38px", marginBottom: "12px" }}>🔍</div>
                  <h3 style={{ margin: 0 }}>No detection results yet</h3>
                  <p style={{ margin: "8px auto 20px", maxWidth: "500px", color: "#64748b" }}>
                    Upload a dashcam video and run AI Analysis to populate this detection page.
                  </p>
                  <button className="upload-btn" onClick={openVideoPage}>
                    Analyze Dashcam Video →
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {activePage === "Roads" && (
          <div className="content" style={{ paddingTop: "28px", paddingBottom: "40px" }}>
            <section className="welcome" style={{ marginBottom: "24px" }}>
              <div>
                <span className="eyebrow">ROAD CONDITION MONITORING</span>
                <h2>Road Network</h2>
                <p>Review road segments and the defects detected by the RoadGuard AI system.</p>
              </div>
              <button className="upload-btn" onClick={openVideoPage}>
                + Analyze Video
              </button>
            </section>

            <section className="stats">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Road Segments</span>
                  <div className="stat-icon blue">⌁</div>
                </div>
                <h3>{detections.length || 0}</h3>
                <p className="positive">
                  Tracked<span>from AI analyses</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Potholes</span>
                  <div className="stat-icon blue">◉</div>
                </div>
                <h3>{historyPotholes}</h3>
                <p className="positive">
                  Detected<span>all saved analyses</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Detections</span>
                  <div className="stat-icon green">✓</div>
                </div>
                <h3>{historyTotalDetections}</h3>
                <p className="positive">
                  AI Results<span>all saved analyses</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>System Status</span>
                  <div className="stat-icon green">●</div>
                </div>
                <h3 style={{ fontSize: "24px" }}>Online</h3>
                <p className="positive">
                  FastAPI<span>connected to frontend</span>
                </p>
              </div>
            </section>
          </div>
        )}

        {activePage === "Analytics" && (
          <div className="content" style={{ paddingTop: "28px", paddingBottom: "40px" }}>
            <section className="welcome" style={{ marginBottom: "24px" }}>
              <div>
                <span className="eyebrow">AI ROAD SAFETY ANALYTICS</span>
                <h2>Detection Analytics</h2>
                <p>Analyze defect totals and the performance of completed RoadGuard AI analyses.</p>
              </div>
              <button className="view-btn" onClick={fetchDetections}>
                ↻ Refresh Data
              </button>
            </section>

            <section className="stats">
              <div className="stat-card">
                <div className="stat-top">
                  <span>Analyses</span>
                  <div className="stat-icon blue">▥</div>
                </div>
                <h3>{detections.length}</h3>
                <p className="positive">
                  Completed<span>saved AI analyses</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Potholes</span>
                  <div className="stat-icon blue">◉</div>
                </div>
                <h3>{historyPotholes}</h3>
                <p className="positive">
                  Detected<span>all analyses</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Total Detections</span>
                  <div className="stat-icon green">✓</div>
                </div>
                <h3>{historyTotalDetections}</h3>
                <p className="positive">
                  AI Results<span>all analyses</span>
                </p>
              </div>

              <div className="stat-card">
                <div className="stat-top">
                  <span>Latest Result</span>
                  <div className="stat-icon orange">●</div>
                </div>
                <h3>{latestDetection?.total_detections ?? 0}</h3>
                <p className="positive">
                  Latest analysis<span>detections</span>
                </p>
              </div>
            </section>
          </div>
        )}

        {activePage === "Settings" && (
          <div className="content" style={{ paddingTop: "28px", paddingBottom: "40px" }}>
            <section className="welcome" style={{ marginBottom: "24px" }}>
              <div>
                <span className="eyebrow">SYSTEM CONFIGURATION</span>
                <h2>Settings</h2>
                <p>RoadGuard frontend and AI backend connection status.</p>
              </div>
            </section>

            <div className="card" style={{ padding: "24px" }}>
              <div className="card-header">
                <div>
                  <h3>Backend Connection</h3>
                  <p>FastAPI service used for video analysis and detection history.</p>
                </div>
                <span className="analysis-status completed">Connected</span>
              </div>

              <div className="data-grid" style={{ marginTop: "20px" }}>
                <div className="data-item">
                  <span className="data-icon">🌐</span>
                  <div>
                    <strong>API URL</strong>
                    <small>{BACKEND_URL}</small>
                  </div>
                </div>
                <div className="data-item">
                  <span className="data-icon">🤖</span>
                  <div>
                    <strong>AI Model</strong>
                    <small>RoadGuard YOLO11n</small>
                  </div>
                </div>
                <div className="data-item">
                  <span className="data-icon">🎥</span>
                  <div>
                    <strong>Video Analysis</strong>
                    <small>FastAPI /upload-video</small>
                  </div>
                </div>
                <div className="data-item">
                  <span className="data-icon">📚</span>
                  <div>
                    <strong>Detection History</strong>
                    <small>FastAPI /detections</small>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {activePage === "Live Map" && (
          <main className="page-content live-map-page">
            <div className="page-header">
              <div>
                <span className="page-eyebrow">LIVE ROAD MONITORING</span>
                <h1>Live Map</h1>
                <p>
                  Monitor pothole and road-defect locations detected through AI dashcam analysis.
                </p>
              </div>

              <button className="live-map-refresh" onClick={fetchDetections}>
                ↻ Refresh
              </button>
            </div>

            <section className="live-map-stats">
              <div className="live-map-stat">
                <span>Total Detections</span>
                <strong>
                  {analysisResult?.total_detections ?? latestDetection?.total_detections ?? 0}
                </strong>
              </div>

              <div className="live-map-stat">
                <span>Potholes</span>
                <strong>{analysisResult?.potholes ?? latestDetection?.potholes ?? 0}</strong>
              </div>

              <div className="live-map-stat">
                <span>High Severity</span>
                <strong className="danger-text">
                  {
                    detections.filter(
                      (item) => String(item.severity).toLowerCase() === "high"
                    ).length
                  }
                </strong>
              </div>

              <div className="live-map-stat">
                <span>GPS Status</span>
                <strong className="gps-status">
                  {(analysisResult?.latitude ?? latestDetection?.latitude) != null &&
                  (analysisResult?.longitude ?? latestDetection?.longitude) != null
                    ? "Available"
                    : "Unavailable"}
                </strong>
              </div>
            </section>
          </main>
        )}
      </main>
    </div>
  );
}

export default App;