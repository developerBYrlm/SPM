import axios from "axios";
import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../../context/ToastContext";
import AttachmentViewer from "../common/AttachmentViewer";
import "../Dashboard/ViewActionButton/ViewActionButton.css";
import API_BASE_URL from "../../config/api";

const ACADApplicationView = () => {
  const { id } = useParams();
  const toast = useToast();
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchApplication = async () => {
      try {
        const { data } = await axios.get(
          `${API_BASE_URL}/api/student-application/application-view/${id}`,
          { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
        );

        if (data.success) setApp(data.application);
      } catch (error) {
        console.error(error);
        toast.error("Error fetching application data");
      } finally {
        setLoading(false);
      }
    };

    fetchApplication();
  }, [id, toast]);

  const getStatusClass = (status) => {
    const value = status?.toLowerCase();
    if (value === "approved") return "approved";
    if (value === "rejected") return "rejected";
    return "pending";
  };

  const formatDate = (date) =>
    date ? new Date(date).toLocaleDateString() : "N/A";

  if (loading) {
    return <div className="loading"><div className="ring" /></div>;
  }

  if (!app) {
    return <div className="main-content"><p>Application not found.</p></div>;
  }

  return (
    <div className="main-content">
      <div className="dashboard-container">
        <h2 className="dashboard-title">Application Details</h2>

        <div className="back">
          <Link to="/acad-dashboard/students-acad-applications">
            <i className="fa-solid fa-backward" />
          </Link>
        </div>

        <div className="details-card">
          {/* 5+ special exams physical permission alert banner */}
          {app.requiresSpecialPermission && (
            <div
              style={{
                backgroundColor: app.specialPermissionGranted
                  ? "rgba(34, 197, 94, 0.12)"
                  : "rgba(239, 68, 68, 0.12)",
                border: `2px solid ${app.specialPermissionGranted ? "#22c55e" : "#ef4444"}`,
                borderRadius: "10px",
                padding: "16px 20px",
                marginBottom: "22px",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <i
                  className={`fa-solid ${app.specialPermissionGranted ? "fa-circle-check" : "fa-triangle-exclamation"}`}
                  style={{ fontSize: "24px", color: app.specialPermissionGranted ? "#22c55e" : "#ef4444" }}
                ></i>
                <div>
                  <h4 style={{ margin: 0, color: app.specialPermissionGranted ? "#22c55e" : "#ef4444", fontSize: "16px", fontWeight: "700" }}>
                    {app.specialPermissionGranted
                      ? "Special Examination Permission Granted"
                      : "Special Examination Physical Permission Required (5+ Attended)"}
                  </h4>
                  <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#cbd5e1" }}>
                    {app.specialPermissionGranted
                      ? "The Department Head or Coordinator has physically approved this student's application to sit for additional special examinations."
                      : "This student has attended 5 or more special exams. They must visit the department in-person for physical permission before ACAD processing."}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Sub-Authorities Recommendation Status Card */}
          <div
            style={{
              background: "rgba(15, 23, 42, 0.45)",
              border: "1px solid rgba(56, 189, 248, 0.2)",
              borderRadius: "12px",
              padding: "16px 20px",
              marginBottom: "24px",
            }}
          >
            <h4
              style={{
                margin: "0 0 12px",
                color: "#38bdf8",
                fontSize: "14.5px",
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              <i className="fa-solid fa-clipboard-check" style={{ marginRight: "8px" }}></i>
              Authorities Review & Recommendation Details
            </h4>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: "14px",
              }}
            >
              {/* Department Head Box */}
              <div
                style={{
                  background: "rgba(2, 6, 23, 0.4)",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.08)",
                  minHeight: "68px",
                }}
              >
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>
                  Department Head
                </div>
                <div style={{ marginTop: "6px" }}>
                  {app.headRecommendation?.status === "Recommended" ? (
                    <span style={{ color: "#34d399", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-check"></i> Recommended{" "}
                      {app.headRecommendation?.recommendedByName && `(${app.headRecommendation.recommendedByName})`}
                    </span>
                  ) : app.headRecommendation?.status === "Unrecommended" ? (
                    <span style={{ color: "#f87171", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-xmark"></i> Not Recommended{" "}
                      {app.headRecommendation?.recommendedByName && `(${app.headRecommendation.recommendedByName})`}
                    </span>
                  ) : (
                    <span style={{ color: "#64748b", fontStyle: "italic" }}>&nbsp;</span>
                  )}
                </div>
              </div>

              {/* Coordinator Box */}
              <div
                style={{
                  background: "rgba(2, 6, 23, 0.4)",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.08)",
                  minHeight: "68px",
                }}
              >
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>
                  Coordinator
                </div>
                <div style={{ marginTop: "6px" }}>
                  {app.coordinatorRecommendation?.status === "Recommended" ? (
                    <span style={{ color: "#34d399", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-check"></i> Recommended{" "}
                      {app.coordinatorRecommendation?.recommendedByName && `(${app.coordinatorRecommendation.recommendedByName})`}
                    </span>
                  ) : app.coordinatorRecommendation?.status === "Unrecommended" ? (
                    <span style={{ color: "#f87171", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-xmark"></i> Not Recommended{" "}
                      {app.coordinatorRecommendation?.recommendedByName && `(${app.coordinatorRecommendation.recommendedByName})`}
                    </span>
                  ) : (
                    <span style={{ color: "#64748b", fontStyle: "italic" }}>&nbsp;</span>
                  )}
                </div>
              </div>

              {/* Dean of the Faculty Box */}
              <div
                style={{
                  background: "rgba(2, 6, 23, 0.4)",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.08)",
                  minHeight: "68px",
                }}
              >
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>
                  Dean of the Faculty
                </div>
                <div style={{ marginTop: "6px" }}>
                  {app.deanRecommendation?.status === "Recommended" ? (
                    <span style={{ color: "#34d399", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-check"></i> Recommended{" "}
                      {app.deanRecommendation?.recommendedByName && `(${app.deanRecommendation.recommendedByName})`}
                    </span>
                  ) : app.deanRecommendation?.status === "Unrecommended" ? (
                    <span style={{ color: "#f87171", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-xmark"></i> Not Recommended{" "}
                      {app.deanRecommendation?.recommendedByName && `(${app.deanRecommendation.recommendedByName})`}
                    </span>
                  ) : (
                    <span style={{ color: "#64748b", fontStyle: "italic" }}>Not any recommendation from Dean of the Faculty</span>
                  )}
                </div>
              </div>

              {/* Controller of Examination Box */}
              <div
                style={{
                  background: "rgba(2, 6, 23, 0.4)",
                  padding: "12px 14px",
                  borderRadius: "8px",
                  border: "1px solid rgba(255,255,255,0.08)",
                  minHeight: "68px",
                }}
              >
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>
                  Controller Decision
                </div>
                <div style={{ marginTop: "6px" }}>
                  <span
                    style={{
                      fontWeight: "800",
                      color:
                        app.authorityStatus === "Approved"
                          ? "#34d399"
                          : app.authorityStatus === "Rejected"
                          ? "#f87171"
                          : "#fbbf24",
                    }}
                  >
                    {app.authorityStatus || "Pending Decision"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="status-container-view">
            <div className="faculty-status-list">
              <span className={`status-text-view ${getStatusClass(app.authorityStatus)}`}>
                Authority: {app.authorityStatus || "Pending"}
              </span>
            </div>

            <div className="faculty-status-list">
              {app.facultyStatuses?.map((item, index) => (
                <span
                  key={item._id || `${item.facultyAcr}-${index}`}
                  className={`status-text-view ${getStatusClass(item.status)}`}
                >
                  Faculty: {item.status || "Pending"} [{item.facultyAcr}]
                </span>
              ))}
            </div>
          </div>

          <h3><strong>Application Submit Date:</strong> {formatDate(app.createdAt)}</h3>
          <p><strong>Department:</strong> {app.department || "N/A"}</p>
          <p><strong>Student ID:</strong> {app.studentId || "N/A"}</p>
          <p><strong>Name:</strong> {app.name || "N/A"}</p>
          <p><strong>Exam Type:</strong> {app.missedExamType || "N/A"}</p>
          <p><strong>Semester:</strong> {app.semester || "N/A"} (Section: {app.section || "N/A"})</p>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              flexWrap: "wrap",
              gap: "12px",
              background: "linear-gradient(135deg, rgba(245, 158, 11, 0.22) 0%, rgba(234, 179, 8, 0.12) 100%)",
              border: "2px solid #f59e0b",
              borderRadius: "12px",
              padding: "10px 18px",
              margin: "10px 0 18px 0",
              boxShadow: "0 0 22px rgba(245, 158, 11, 0.35)",
            }}
          >
            <i className="fa-solid fa-coins" style={{ color: "#fbbf24", fontSize: "20px" }}></i>
            <span style={{ color: "#fde68a", fontWeight: "800", fontSize: "15px", letterSpacing: "0.3px" }}>
              Total Fine Amount:
            </span>
            <span
              style={{
                background: "linear-gradient(135deg, #f59e0b 0%, #fbbf24 100%)",
                color: "#040916",
                fontWeight: "900",
                fontSize: "17px",
                padding: "4px 14px",
                borderRadius: "8px",
                boxShadow: "0 2px 10px rgba(245, 158, 11, 0.45)",
              }}
            >
              {app.totalFine ?? 0} Tk
            </span>
          </div>

          <h3>Missed Courses:</h3>
          <ul>
            {app.courses?.map((course, index) => (
              <li key={course._id || `${course.courseId}-${index}`}>
                {course.courseId} - {course.courseTitle} (Faculty: {course.facultyAcr}) - Date: {formatDate(course.missedExamDate)}
              </li>
            ))}
          </ul>

          <pre className="reason-box">{app.reason || "No reason provided."}</pre>

          <AttachmentViewer attachment={app.attachment} />
        </div>
      </div>
    </div>
  );
};

export default ACADApplicationView;