import axios from "axios";
import React, { useEffect, useState, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { useToast } from "../../context/ToastContext";
import AttachmentViewer from "../common/AttachmentViewer";
import "../Dashboard/ViewActionButton/ViewActionButton.css";
import API_BASE_URL from "../../config/api";

const FacultyApplicationView = () => {
  const { id } = useParams();
  const toast = useToast();
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [facultyAcr, setFacultyAcr] = useState("");
  const latestReqRef = useRef(0);

  // Get faculty and application data
  useEffect(() => {
    const fetchFaculty = async () => {
      try {
        const res = await axios.get(
          `${API_BASE_URL}/api/auth/me`,
          { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
        );

        if (res.data.success) {
          setFacultyAcr(res.data.user.userID.trim().toUpperCase());
        }
      } catch (err) {
        console.error(err);
      }
    };

    const fetchApp = async () => {
      try {
        const res = await axios.get(
          `${API_BASE_URL}/api/student-application/application-view/${id}`,
          { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
        );

        if (res.data.success) setApp(res.data.application);
      } catch (err) {
        console.error(err);
        toast.error("Error fetching data");
      } finally {
        setLoading(false);
      }
    };

    fetchFaculty();
    fetchApp();
  }, [id, toast]);

  // Update faculty status with Optimistic UI
  const handleStatusChange = async (status) => {
    if (!app) return;
    const reqId = ++latestReqRef.current;
    const prevApp = app;
    const nextStatus = status === "approved_by_faculty" ? "Approved" : "Rejected";

    setApp((prev) => ({
      ...prev,
      facultyStatuses: (prev.facultyStatuses || []).map((item) =>
        item.facultyAcr?.trim().toUpperCase() === facultyAcr
          ? { ...item, status: nextStatus }
          : item
      ),
    }));
    toast.success(`Faculty status marked as ${nextStatus}`);

    try {
      const res = await axios.put(
        `${API_BASE_URL}/api/student-application/update-status/${id}`,
        { status },
        { headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } }
      );

      if (reqId === latestReqRef.current && res.data.success) {
        setApp(res.data.application);
      }
    } catch (error) {
      console.error(error);
      if (reqId === latestReqRef.current) {
        setApp(prevApp);
        toast.error("Failed to update status. Reverted.");
      }
    }
  };

  // Show loading
  if (loading) return <div className="loading"><div className="ring"></div></div>;
  if (!app) return <div>Application not found</div>;

  // Get current faculty status
  const facultyStatus = app.facultyStatuses?.find(
    (item) => item.facultyAcr?.trim().toUpperCase() === facultyAcr
  )?.status || "Pending";

  return (
    <div className="main-content">
      <div className="dashboard-container">
        <h2 className="dashboard-title">Full Application Details</h2>

        {/* Back button */}
        <div className="back">
          <Link to="/faculty-dashboard">
            <i className="fa-solid fa-backward"></i>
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
                      : "This student has attended 5 or more special exams. They must visit the department in-person for physical permission before faculty review."}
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

          {/* Status and action buttons */}
          <div className="action-buttons">
            <div className="status-container-view">
              <span
                className={`status-text-view ${app.authorityStatus === "Approved"
                  ? "approved"
                  : app.authorityStatus === "Rejected"
                    ? "rejected"
                    : "pending"
                  }`}
              >
                Authority: {app.authorityStatus || "Pending"}
              </span>
            </div>

            <button
              className={`btn-faculty ${facultyStatus.toLowerCase() === "approved"
                ? "approved"
                : facultyStatus.toLowerCase() === "rejected"
                  ? "rejected"
                  : ""
                }`}
              onClick={() => handleStatusChange("approved_by_faculty")}
            >
              <i className="fa-solid fa-circle-check"></i> {facultyStatus.toLowerCase() === "approved" ? "Approved" : "Approve (Faculty)"}
            </button>

            <button
              className={`btn-faculty ${facultyStatus.toLowerCase() === "rejected"
                ? "rejected"
                : facultyStatus.toLowerCase() === "approved"
                  ? "approved"
                  : ""
                }`}
              onClick={() => handleStatusChange("rejected_by_faculty")}
            >
              <i className="fa-solid fa-circle-xmark"></i> {facultyStatus.toLowerCase() === "rejected" ? "Rejected" : "Reject (Faculty)"}
            </button>
          </div>

          {/* Application details */}
          <h3><strong>Application Submit Date:</strong> {new Date(app.missedExamDate).toLocaleDateString()}</h3>
          <p><strong>Department:</strong> {app.department}</p>
          <p><strong>Student ID:</strong> {app.studentId}</p>
          <p><strong>Name:</strong> {app.name}</p>
          <p><strong>Exam Type:</strong> {app.missedExamType}</p>
          <p><strong>Semester:</strong> {app.semester} (Section: {app.section})</p>
          <p><strong>Total Fine:</strong> {app.totalFine} Tk</p>

          {/* Course list */}
          <h3>Courses:</h3>
          <ul>
            {app.courses?.map((course, index) => (
              <li key={index}>
                {course.courseId} - {course.courseTitle} (Faculty: {course.facultyAcr}) -
                Date: {new Date(course.missedExamDate).toLocaleDateString()}
              </li>
            ))}
          </ul>

          {/* Application reason */}
          <div className="reason-box">{app.reason}</div>

          {/* PDF attachment */}
          <AttachmentViewer attachment={app.attachment} />
        </div>
      </div>
    </div>
  );
};

export default FacultyApplicationView;