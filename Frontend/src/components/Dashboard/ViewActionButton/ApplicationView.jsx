import axios from "axios";
import React, { useEffect, useState, useRef } from "react";
import { Link, useParams, useLocation } from "react-router-dom";
import { useAuth } from "../../../context/authContext";
import { useToast } from "../../../context/ToastContext";
import AttachmentViewer from "../../common/AttachmentViewer";
import "./ViewActionButton.css";
import API_BASE_URL from "../../../config/api";

const ApplicationView = () => {
  const { id } = useParams();
  const location = useLocation();
  const { user: authUser } = useAuth();
  const toast = useToast();
  const [currentUser, setCurrentUser] = useState(authUser || null);
  const [app, setApp] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [considerPercentage, setConsiderPercentage] = useState(100);
  const [consideredFine, setConsideredFine] = useState(0);
  const latestActionIdRef = useRef(0);

  const isITRoute = location.pathname.toLowerCase().startsWith('/it-dashboard');
  const backPath = isITRoute
    ? '/IT-dashboard/students-applicationss'
    : '/authority-dashboard/students-applications';

  const token = localStorage.getItem("token");

  // Fetch logged-in user details to get fresh designation
  useEffect(() => {
    const fetchMe = async () => {
      try {
        if (!token) return;
        const res = await axios.get(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.data.success && res.data.user) {
          setCurrentUser(res.data.user);
        }
      } catch (err) {
        console.error("fetchMe error:", err);
      }
    };
    fetchMe();
  }, [token]);

  // Fetch application data
  useEffect(() => {
    const fetchApp = async () => {
      try {
        const res = await axios.get(
          `${API_BASE_URL}/api/student-application/application-view/${id}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );

        if (res.data.success) {
          setApp(res.data.application);
          setConsideredFine(res.data.application.totalFine);
        }
      } catch (err) {
        console.error(err);
        toast.error("Error fetching application data");
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchApp();
  }, [id, token, toast]);

  const userDesignation = currentUser?.designation || "";
  const isDeptHead = userDesignation === "Department Head";
  const isCoordinator = userDesignation === "Coordinator";
  const isDean = userDesignation === "Dean of the Faculty";
  const isController = userDesignation === "Controller of Examination" || (!userDesignation && currentUser?.role === "authority");

  // Handle recommendation action (Department Head, Coordinator, Dean) with Optimistic UI
  const handleRecommendationChange = async (type) => {
    if (!app) return;

    const reqId = ++latestActionIdRef.current;
    const previousApp = app;
    const recStatus = type === "recommend" ? "Recommended" : "Unrecommended";

    let statusPayload = "recommended";
    let targetField = "headRecommendation";
    if (isDeptHead) {
      statusPayload = type === "recommend" ? "recommend_by_head" : "unrecommend_by_head";
      targetField = "headRecommendation";
    } else if (isCoordinator) {
      statusPayload = type === "recommend" ? "recommend_by_coordinator" : "unrecommend_by_coordinator";
      targetField = "coordinatorRecommendation";
    } else if (isDean) {
      statusPayload = type === "recommend" ? "recommend_by_dean" : "unrecommend_by_dean";
      targetField = "deanRecommendation";
    } else {
      statusPayload = type === "recommend" ? "recommended" : "unrecommended";
      targetField = "headRecommendation";
    }

    // 1. Instant live optimistic update
    setApp((prev) => ({
      ...prev,
      [targetField]: {
        status: recStatus,
        recommendedByName: currentUser?.name || prev?.[targetField]?.recommendedByName || "",
        recommendedAt: new Date().toISOString(),
      },
    }));
    toast.success(`Application marked as ${recStatus}`);

    // 2. Sync with backend database
    try {
      const res = await axios.put(
        `${API_BASE_URL}/api/student-application/update-status/${id}`,
        { status: statusPayload },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (reqId === latestActionIdRef.current && res.data.success && res.data.application) {
        setApp(res.data.application);
      }
    } catch (error) {
      console.error(error);
      if (reqId === latestActionIdRef.current) {
        setApp(previousApp);
        toast.error(error.response?.data?.message || "Failed to save recommendation. Reverted.");
      }
    }
  };

  // Handle Controller approval / rejection with Optimistic UI
  const handleControllerStatusChange = async (finalDecision) => {
    if (!app) return;

    const reqId = ++latestActionIdRef.current;
    const previousApp = app;
    const nextAuthorityStatus = finalDecision === "approve" ? "Approved" : "Rejected";
    const statusPayload =
      finalDecision === "approve"
        ? "approved_by_controller"
        : "rejected_by_controller";

    // 1. Instant live optimistic update
    setApp((prev) => ({
      ...prev,
      authorityStatus: nextAuthorityStatus,
    }));
    toast.success(`Application ${nextAuthorityStatus}`);

    // 2. Sync with backend database
    try {
      const res = await axios.put(
        `${API_BASE_URL}/api/student-application/update-status/${id}`,
        { status: statusPayload },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (reqId === latestActionIdRef.current && res.data.success && res.data.application) {
        setApp(res.data.application);
        window.dispatchEvent(new Event("specialPermissionUpdated"));
      }
    } catch (error) {
      console.error(error);
      if (reqId === latestActionIdRef.current) {
        setApp(previousApp);
        toast.error(error.response?.data?.message || "Failed to update authority status. Reverted.");
      }
    }
  };

  // Update considered fine amount
  const handleConsiderAmount = async () => {
    const newFine = Math.round(app.totalFine * (considerPercentage / 100));
    setConsideredFine(newFine);

    try {
      setActionLoading(true);
      const res = await axios.put(
        `${API_BASE_URL}/api/student-application/update-consider-amount/${id}`,
        { percentage: considerPercentage },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.data.success) {
        setApp(res.data.application);
        toast.success("Fine consideration amount applied successfully!");
      }
    } catch (error) {
      console.error(error);
      toast.error("Failed to update total fine");
    } finally {
      setActionLoading(false);
    }
  };

  // Grant special permission directly in view with Optimistic UI
  const handleGrantPermission = async () => {
    const confirmGrant = window.confirm(
      `Grant Special Examination Permission for ${app.name} (${app.studentId})?\nThis student has attended 5+ special exams.`
    );
    if (!confirmGrant) return;

    const prevApp = app;
    setApp((prev) => ({ ...prev, specialPermissionGranted: true }));
    toast.success("Special exam permission granted! Moved to Pending lists.");

    try {
      const res = await axios.put(
        `${API_BASE_URL}/api/student-application/grant-permission/${id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.data.success) {
        window.dispatchEvent(new Event("specialPermissionUpdated"));
      }
    } catch (err) {
      console.error(err);
      setApp(prevApp);
      toast.error(err.response?.data?.message || "Failed to grant special permission. Reverted.");
    }
  };

  if (loading) return <div className="loading"><div className="ring"></div></div>;
  if (!app) return <div>No application data found</div>;

  // Determine recommendation states
  const headStatus = app.headRecommendation?.status;
  const coordinatorStatus = app.coordinatorRecommendation?.status;
  const deanStatus = app.deanRecommendation?.status;

  const hasNoRecommendationsAtAll =
    (!headStatus || headStatus === "Pending") &&
    (!coordinatorStatus || coordinatorStatus === "Pending") &&
    (!deanStatus || deanStatus === "Pending");

  // Check if current user has already recommended
  let currentSubRoleRecommended = false;
  let currentSubRoleUnrecommended = false;

  if (isDeptHead) {
    currentSubRoleRecommended = headStatus === "Recommended";
    currentSubRoleUnrecommended = headStatus === "Unrecommended";
  } else if (isCoordinator) {
    currentSubRoleRecommended = coordinatorStatus === "Recommended";
    currentSubRoleUnrecommended = coordinatorStatus === "Unrecommended";
  } else if (isDean) {
    currentSubRoleRecommended = deanStatus === "Recommended";
    currentSubRoleUnrecommended = deanStatus === "Unrecommended";
  }

  return (
    <div className="main-content">
      <div className="dashboard-container">
        <h2 className="dashboard-title">Full Application Details</h2>

        <div className="back">
          <Link to={backPath}>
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
                gap: "10px"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                  <i
                    className={`fa-solid ${app.specialPermissionGranted ? "fa-circle-check" : "fa-triangle-exclamation"}`}
                    style={{ fontSize: "24px", color: app.specialPermissionGranted ? "#22c55e" : "#ef4444" }}
                  ></i>
                  <div>
                    <span style={{ fontWeight: "700", color: app.specialPermissionGranted ? "#22c55e" : "#ef4444", fontSize: "15px" }}>
                      {app.specialPermissionGranted
                        ? "Special Exam Physical Permission: GRANTED (Student has attended 5+ times)"
                        : "Special Exam Physical Permission: REQUIRED (Student has attended 5+ times)"}
                    </span>
                    {!app.specialPermissionGranted && (
                      <p style={{ margin: "4px 0 0", fontSize: "13px", color: "#fca5a5" }}>
                        Student must meet Authority physically with required proof documents.
                      </p>
                    )}
                  </div>
                </div>

                {/* Any of the 4 Authority sub-categories can grant 5+ permission */}
                {!app.specialPermissionGranted && (currentUser?.role?.toLowerCase() === "authority" || isDeptHead || isCoordinator || isDean || isController) && (
                  <button
                    onClick={handleGrantPermission}
                    disabled={actionLoading}
                    style={{
                      backgroundColor: "#16a34a",
                      color: "#ffffff",
                      border: "none",
                      padding: "9px 20px",
                      borderRadius: "8px",
                      fontWeight: "700",
                      fontSize: "13.5px",
                      cursor: "pointer",
                      boxShadow: "0 3px 10px rgba(22, 163, 74, 0.4)",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px"
                    }}
                  >
                    <i className="fa-solid fa-key"></i> Grant 5+ Permission
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Controller of Examination: Recommendation Overview Notification */}
          {isController && (
            <div style={{ marginBottom: "22px" }}>
              {hasNoRecommendationsAtAll ? (
                <div style={{
                  backgroundColor: "rgba(245, 158, 11, 0.12)",
                  border: "1.5px solid #f59e0b",
                  borderRadius: "10px",
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  color: "#fbbf24",
                  fontWeight: "600",
                  fontSize: "14.5px"
                }}>
                  <i className="fa-solid fa-triangle-exclamation" style={{ fontSize: "20px" }}></i>
                  <span>Nobody has recommended this application yet.</span>
                </div>
              ) : (
                <div style={{
                  backgroundColor: "rgba(16, 185, 129, 0.12)",
                  border: "1.5px solid #10b981",
                  borderRadius: "10px",
                  padding: "14px 18px",
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  color: "#34d399",
                  fontWeight: "600",
                  fontSize: "14px"
                }}>
                  <i className="fa-solid fa-circle-check" style={{ fontSize: "20px" }}></i>
                  <span>Recommendations received from authorities. Review below before final approval.</span>
                </div>
              )}
            </div>
          )}

          {/* Action Decision Buttons & Recommendations Display */}
          <div className="action-buttons">
            <div className="status-container-view">

              {/* 1. Department Head & Coordinator: Recommend & Unrecommend Buttons */}
              {(isDeptHead || isCoordinator) && (
                <>
                  <button
                    className={`btn-recommend ${currentSubRoleRecommended ? "active" : ""}`}
                    onClick={() => handleRecommendationChange("recommend")}
                    title="Recommend this application"
                  >
                    <i className="fa-solid fa-thumbs-up"></i>
                    {currentSubRoleRecommended ? "Recommended" : "Recommend"}
                  </button>

                  <button
                    className={`btn-unrecommend ${currentSubRoleUnrecommended ? "active" : ""}`}
                    onClick={() => handleRecommendationChange("unrecommend")}
                    title="Do not recommend this application"
                  >
                    <i className="fa-solid fa-thumbs-down"></i>
                    {currentSubRoleUnrecommended ? "Unrecommended" : "Unrecommend"}
                  </button>
                </>
              )}

              {/* 2. Dean of the Faculty: Recommend & Unrecommend Buttons */}
              {isDean && (
                <>
                  <button
                    className={`btn-recommend ${currentSubRoleRecommended ? "active" : ""}`}
                    onClick={() => handleRecommendationChange("recommend")}
                    title="Recommend this application"
                  >
                    <i className="fa-solid fa-thumbs-up"></i>
                    {currentSubRoleRecommended ? "Recommended (Dean)" : "Recommend (Dean)"}
                  </button>

                  <button
                    className={`btn-unrecommend ${currentSubRoleUnrecommended ? "active" : ""}`}
                    onClick={() => handleRecommendationChange("unrecommend")}
                    title="Do not recommend this application"
                  >
                    <i className="fa-solid fa-thumbs-down"></i>
                    {currentSubRoleUnrecommended ? "Unrecommended (Dean)" : "Unrecommend (Dean)"}
                  </button>
                </>
              )}

              {/* 3. Controller of Examination: Final Approve & Reject Buttons */}
              {isController && (
                <>
                  <button
                    className={`btn-authority ${app.authorityStatus === "Approved" ? "approved" : ""}`}
                    onClick={() => handleControllerStatusChange("approve")}
                  >
                    <i className="fa-solid fa-circle-check"></i>
                    {app.authorityStatus === "Approved" ? "Approved" : "Approve (Controller)"}
                  </button>

                  <button
                    className={`btn-authority ${app.authorityStatus === "Rejected" ? "rejected" : ""}`}
                    onClick={() => handleControllerStatusChange("reject")}
                  >
                    <i className="fa-solid fa-circle-xmark"></i>
                    {app.authorityStatus === "Rejected" ? "Rejected" : "Reject (Controller)"}
                  </button>
                </>
              )}
            </div>

            {/* Course-wise Faculty Review Status Pills */}
            <div className="faculty-status-list">
              {app.facultyStatuses?.map((item, index) => (
                <span
                  key={index}
                  className={`status-text-view faculty-status-item ${item.status === "Approved" ? "approved" : item.status === "Rejected" ? "rejected" : "pending"}`}
                >
                  <i className={`fa-solid ${item.status === "Approved" ? "fa-circle-check" : item.status === "Rejected" ? "fa-circle-xmark" : "fa-clock"}`}></i>
                  Faculty: {item.status} [{item.facultyAcr}]
                </span>
              ))}
            </div>
          </div>

          {/* Sub-Authorities Recommendation Status Card */}
          <div style={{
            background: "rgba(15, 23, 42, 0.45)",
            border: "1px solid rgba(56, 189, 248, 0.2)",
            borderRadius: "12px",
            padding: "16px 20px",
            marginBottom: "24px"
          }}>
            <h4 style={{ margin: "0 0 12px", color: "#38bdf8", fontSize: "14.5px", textTransform: "uppercase", letterSpacing: "0.5px" }}>
              <i className="fa-solid fa-clipboard-check" style={{ marginRight: "8px" }}></i>
              Authorities Review & Recommendation Details
            </h4>

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: "14px" }}>
              
              {/* Department Head Box */}
              <div style={{ background: "rgba(2, 6, 23, 0.4)", padding: "12px 14px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>Department Head</div>
                <div style={{ marginTop: "6px" }}>
                  {headStatus === "Recommended" ? (
                    <span style={{ color: "#34d399", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-check"></i> Recommended {app.headRecommendation?.recommendedByName && `(${app.headRecommendation.recommendedByName})`}
                    </span>
                  ) : headStatus === "Unrecommended" ? (
                    <span style={{ color: "#f87171", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-xmark"></i> Not Recommended {app.headRecommendation?.recommendedByName && `(${app.headRecommendation.recommendedByName})`}
                    </span>
                  ) : (
                    <span style={{ color: "#64748b", fontStyle: "italic" }}>&nbsp;</span>
                  )}
                </div>
              </div>

              {/* Coordinator Box */}
              <div style={{ background: "rgba(2, 6, 23, 0.4)", padding: "12px 14px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.08)", minHeight: "68px" }}>
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>Coordinator</div>
                <div style={{ marginTop: "6px" }}>
                  {coordinatorStatus === "Recommended" ? (
                    <span style={{ color: "#34d399", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-check"></i> Recommended {app.coordinatorRecommendation?.recommendedByName && `(${app.coordinatorRecommendation.recommendedByName})`}
                    </span>
                  ) : coordinatorStatus === "Unrecommended" ? (
                    <span style={{ color: "#f87171", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-xmark"></i> Not Recommended {app.coordinatorRecommendation?.recommendedByName && `(${app.coordinatorRecommendation.recommendedByName})`}
                    </span>
                  ) : (
                    <span style={{ color: "#64748b", fontStyle: "italic" }}>&nbsp;</span>
                  )}
                </div>
              </div>

              {/* Dean of the Faculty Box */}
              <div style={{ background: "rgba(2, 6, 23, 0.4)", padding: "12px 14px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>Dean of the Faculty</div>
                <div style={{ marginTop: "6px" }}>
                  {deanStatus === "Recommended" ? (
                    <span style={{ color: "#34d399", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-check"></i> Recommended {app.deanRecommendation?.recommendedByName && `(${app.deanRecommendation.recommendedByName})`}
                    </span>
                  ) : deanStatus === "Unrecommended" ? (
                    <span style={{ color: "#f87171", fontWeight: "700", display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <i className="fa-solid fa-xmark"></i> Not Recommended {app.deanRecommendation?.recommendedByName && `(${app.deanRecommendation.recommendedByName})`}
                    </span>
                  ) : (
                    <span style={{ color: "#64748b", fontStyle: "italic" }}>Not any recommendation from Dean of the Faculty</span>
                  )}
                </div>
              </div>

              {/* Final Authority Box */}
              <div style={{ background: "rgba(2, 6, 23, 0.4)", padding: "12px 14px", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.08)" }}>
                <div style={{ fontSize: "12px", color: "#94a3b8", fontWeight: "600", textTransform: "uppercase" }}>Controller Decision</div>
                <div style={{ marginTop: "6px" }}>
                  <span style={{
                    fontWeight: "800",
                    color: app.authorityStatus === "Approved" ? "#34d399" : app.authorityStatus === "Rejected" ? "#f87171" : "#fbbf24"
                  }}>
                    {app.authorityStatus || "Pending"}
                  </span>
                </div>
              </div>

            </div>
          </div>

          {/* Application Details Summary */}
          <h3><strong>Application Submit Date:</strong> {new Date(app.missedExamDate).toLocaleDateString()}</h3>
          <p><strong>Department:</strong> {app.department}</p>
          <p><strong>Student ID:</strong> {app.studentId}</p>
          <p><strong>Name:</strong> {app.name}</p>
          <p><strong>Exam Type:</strong> {app.missedExamType}</p>
          <p><strong>Semester:</strong> {app.semester} (Section: {app.section})</p>
          <p>
            <strong>Total Fine:</strong> {consideredFine} Tk{" "}
            {considerPercentage < 100 && `(${100 - considerPercentage}% considered)`}
          </p>

          {/* Fine consideration (Visible for Controller of Examination or Authority) */}
          {isController && (
            <div style={{ margin: "14px 0" }}>
              <div className="consider-amount">
                <label>
                  Consider Amount (%):{" "}
                  <select value={considerPercentage} onChange={(e) => setConsiderPercentage(Number(e.target.value))}>
                    <option value={100}>0% Waiver (Full 100% Fine)</option>
                    <option value={90}>10% Waiver (Pay 90%)</option>
                    <option value={80}>20% Waiver (Pay 80%)</option>
                    <option value={70}>30% Waiver (Pay 70%)</option>
                    <option value={50}>50% Waiver (Pay 50%)</option>
                    <option value={0}>100% Waiver (Free / 0 Tk)</option>
                  </select>
                </label>
                <button onClick={handleConsiderAmount} disabled={actionLoading} style={{ marginLeft: "10px" }}>
                  <i className="fa-solid fa-check"></i> Apply Fine Waiver
                </button>
              </div>
            </div>
          )}

          {/* Courses List */}
          <h3>Courses:</h3>
          <ul>
            {app.courses?.map((course, index) => (
              <li key={index}>
                <strong>{course.courseId}</strong> - {course.courseTitle} (Faculty: {course.facultyAcr}) -
                (Missed Date: {course.missedExamDate ? new Date(course.missedExamDate).toISOString().split("T")[0].split("-").reverse().join("-") : "N/A"})
              </li>
            ))}
          </ul>

          {/* Reason */}
          <div className="reason-box"><strong>Reason:</strong> {app.reason}</div>

          {/* Attachment */}
          <AttachmentViewer attachment={app.attachment} />
        </div>
      </div>
    </div>
  );
};

export default ApplicationView;
