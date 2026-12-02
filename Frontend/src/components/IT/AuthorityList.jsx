import React, { useEffect, useState } from "react";
import { Link } from 'react-router-dom';
import axios from "axios";
import DataTable from "react-data-table-component";
import AuthorityButtons from "./ActionButtons/AuthorityActionButtons"; // default import
import Avatar from "../common/Avatar";
import "../Dashboard/list.css";
import API_BASE_URL from "../../config/api";

const AuthorityList = () => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");

  const filteredStudents = students
    .filter((student) =>
      (student.studentId || "").toLowerCase().includes(search.toLowerCase()) ||
      (student.name || "").toLowerCase().includes(search.toLowerCase()) ||
      (student.designation || "").toLowerCase().includes(search.toLowerCase())
    );

  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/authority`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });

      if (res.data.success) {
        let i = 1;
        setStudents(res.data.students.map((s) => ({
          _id: s._id,
          sno: i++,
          studentId: s.user?.userID || "N/A",
          name: s.user?.name || "N/A",
          designation: s.user?.designation || "N/A",
          department: s.user?.department || "N/A",
          profileImage: s.user?.profileImage ? `${API_BASE_URL}/imageUploads/uploads/${s.user.profileImage}` : "",
        })));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const columns = [
    { name: "Authority Acronym", selector: (row) => row.studentId, sortable: true, grow: 1.2, minWidth: "125px" },
    {
      name: "Image",
      cell: (row) => <Avatar src={row.profileImage} alt={row.name} />,
      width: "86px",
      center: true,
    },
    { name: "Name", selector: (row) => row.name, sortable: true, grow: 1.8, minWidth: "140px" },
    {
      name: "Designation",
      selector: (row) => row.designation,
      sortable: true,
      grow: 1.5,
      minWidth: "160px",
      cell: (row) => (
        <span style={{ fontWeight: 600, color: "#38bdf8" }}>
          {row.designation || "N/A"}
        </span>
      ),
    },
    { name: "Department", selector: (row) => row.department, sortable: true, grow: 1, minWidth: "105px", center: true },
    {
      name: "Action",
      cell: (row) => <AuthorityButtons id={row._id} onDeleteSuccess={fetchStudents} />,
      grow: 1.2,
      minWidth: "125px",
      center: true,
    },
  ];

  useEffect(() => {
    fetchStudents();
  }, []);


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
        <h2 className="dashboard-title">Manage Authority</h2>

        <div className="search-box glass">
          <input
            type="text"
            placeholder="Search by Authority Acronym"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />

        </div>

        <div className="back">
          <Link to="/it-dashboard">
            <i className="fa-solid fa-backward"></i>
          </Link>
        </div>

        <div className="table-wrapper glass">
          <DataTable
            keyField="_id"
            columns={columns}
            data={filteredStudents}
            progressPending={loading}
            pagination
            responsive
          />
        </div>
      </div>
    </div>
  );
};
export default AuthorityList
