import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import DataTable from "react-data-table-component";
import { useToast } from "../../../context/ToastContext";
import "../list.css";
import "../studentButtons.css";
import "../ViewActionButton/ViewActionButton.css";
import API_BASE_URL from "../../../config/api";

const SpecialPermissionList = () => {
  const [applications, setApplications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [search, setSearch] = useState("");
  const [authority, setAuthority] = useState(null);
  const navigate = useNavigate();
  const toast = useToast();

  const token = localStorage.getItem("token");

  useEffect(() => {
    let active = true;
    const loadData = async () => {
      try {
        const [profileRes, appsRes] = await Promise.all([
          axios.get(`${API_BASE_URL}/api/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          axios.get(`${API_BASE_URL}/api/student-application`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);
        if (!active) return;
        if (profileRes.data.success) setAuthority(profileRes.data.user);
        if (appsRes.data.success) setApplications(appsRes.data.applications);
      } catch (err) {
        console.error(err);
      } finally {
        if (active) setLoading(false);
      }
    };
    loadData();
    return () => { active = false; };
  }, [token]);

  const handleGrantPermission = async (row) => {
    const confirmGrant = window.confirm(
      `Grant Special Exam Permission for ${row.name} (${row.studentId})?\n\nOnce permitted after physical verification, this application will automatically move to the regular Authority Pending list (and become visible to Faculty & ACAD).`
    );
    if (!confirmGrant) return;

    const previousApps = applications;
    setApplications((prev) =>
      prev.map((app) =>
        app._id === row._id ? { ...app, specialPermissionGranted: true } : app
      )
    );
    toast.success(`Permission granted for ${row.name}! Moved to Authority Pending list.`);

    try {
      setActionId(row._id);
      const res = await axios.put(
        `${API_BASE_URL}/api/student-application/grant-permission/${row._id}`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.data.success) {
        window.dispatchEvent(new Event("specialPermissionUpdated"));
      }
    } catch (err) {
      console.error(err);
      setApplications(previousApps);
      toast.error(
        err.response?.data?.message || "Failed to grant special exam permission. Reverted."
      );
    } finally {
      setActionId(null);
    }
  };

  // Only show 5+ special exam applications awaiting physical permission
  const filteredApplications = applications
    .filter((app) => {
      if (!authority) return false;
      return (
        app.department?.toLowerCase() === authority.department?.toLowerCase()
      );
    })
    .filter(
      (app) =>
        app.requiresSpecialPermission === true &&
        app.specialPermissionGranted !== true &&
        app.authorityStatus === "Pending"
    )
    .filter(
      (app) =>
        (app.studentId || "").toLowerCase().includes(search.toLowerCase()) ||
        (app.name || "").toLowerCase().includes(search.toLowerCase())
    );

  const columns = [
    {
      name: "Student ID",
      selector: (row) => row.studentId,
      sortable: true,
      grow: 1.1,
      minWidth: "120px",
    },
    {
      name: "Name",
      selector: (row) => row.name,
      sortable: true,
      grow: 1.5,
      minWidth: "145px",
    },
    {
      name: "Exam Type",
      selector: (row) => row.missedExamType,
      sortable: true,
      grow: 1.1,
      minWidth: "120px",
      center: true,
      cell: (row) => (
        <span style={{ textTransform: "capitalize" }}>{row.missedExamType}</span>
      ),
    },
    {
      name: "Previous Attempts",
      selector: (row) => row.specialExamCountAtSubmission ?? 5,
      sortable: true,
      grow: 1.1,
      minWidth: "140px",
      center: true,
      cell: (row) => (
        <span
          style={{
            background: "rgba(239, 68, 68, 0.2)",
            border: "1px solid rgba(239, 68, 68, 0.55)",
            color: "#fca5a5",
            fontWeight: "700",
            padding: "4px 10px",
            borderRadius: "9999px",
            fontSize: "12px",
          }}
        >
          {row.specialExamCountAtSubmission ?? 5}+ Times
        </span>
      ),
    },
    {
      name: "Total Fine",
      selector: (row) => row.totalFine ?? 0,
      sortable: true,
      grow: 0.9,
      minWidth: "105px",
      center: true,
      cell: (row) => `${row.totalFine ?? 0} Tk`,
    },
    {
      name: "Action",
      grow: 1.4,
      minWidth: "185px",
      center: true,
      cell: (row) => (
        <div className="action-btn-group">
          <button
            className="student-action-btn btn-view"
            onClick={() =>
              navigate(`/authority-dashboard/application/application-view/${row._id}`)
            }
            title="View Full Application"
          >
            <i className="fa-solid fa-eye"></i>
          </button>

          <button
            className="student-action-btn btn-permission active"
            onClick={() => handleGrantPermission(row)}
            disabled={actionId === row._id}
            title="Approve Physical Permission (Moves to Regular Pending)"
            style={{
              width: "auto",
              padding: "0 12px",
              gap: "6px",
              fontSize: "12px",
              fontWeight: "700",
            }}
          >
            <i className="fa-solid fa-key"></i>
            <span>{actionId === row._id ? "Permitting..." : "Permit"}</span>
          </button>
        </div>
      ),
    },
  ];

  if (loading) {
    return (
      <div className="loading">
        <div className="ring"></div>
      </div>
    );
  }

  return (
    <div className="main-content">
      <div className="dashboard-container">
        <h2 className="dashboard-title">
          5+ Special Exam Permission Requests
        </h2>

        <p
          style={{
            color: "#cbd5e1",
            fontSize: "13.5px",
            marginBottom: "18px",
            background: "rgba(239, 68, 68, 0.12)",
            border: "1px solid rgba(239, 68, 68, 0.35)",
            borderRadius: "10px",
            padding: "10px 16px",
          }}
        >
          <i
            className="fa-solid fa-triangle-exclamation"
            style={{ color: "#f87171", marginRight: "8px" }}
          ></i>
          Students listed here have already attended <strong>5 or more</strong>{" "}
          special exams. After physical verification, any Authority member can click{" "}
          <strong>Permit</strong> to move their application to the regular{" "}
          <strong>Applications Pending</strong> list.
        </p>

        <div className="search-box glass">
          <input
            type="text"
            placeholder="Search by Student ID or Name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <div className="back">
          <Link to="/authority-dashboard">
            <i className="fa-solid fa-backward"></i>
          </Link>
        </div>

        <div className="table-wrapper glass">
          <DataTable
            keyField="_id"
            columns={columns}
            data={filteredApplications}
            progressPending={loading}
            pagination
            responsive
            noDataComponent={
              <div style={{ padding: "28px", color: "#94a3b8", fontWeight: "600" }}>
                No pending 5+ special exam permission requests at the moment.
              </div>
            }
          />
        </div>
      </div>
    </div>
  );
};

export default SpecialPermissionList;
