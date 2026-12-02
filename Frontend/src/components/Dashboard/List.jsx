import React, { useEffect, useState } from "react";
import { Link } from 'react-router-dom';
import axios from "axios";
import DataTable from "react-data-table-component";
import StudentButtons from "./studentButtons"; // default import
import Avatar from "../common/Avatar";
import "./list.css";
import API_BASE_URL from "../../config/api";


//student list
const List = () => {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [authority, setAuthority] = useState(null);


  const fetchAuthorityProfile = async () => {
    try {
      const res = await axios.get(`${API_BASE_URL}/api/auth/me`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem("token")}`,
        },
      });

      if (res.data.success) {
        setAuthority(res.data.user);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const filteredStudents = students
    .filter((student) => {
      if (!authority) return false;

      return (
        student.department?.toLowerCase() ===
        authority.department?.toLowerCase()
      );
    })
    .filter((student) =>
      (student.studentId || "")
        .toLowerCase()
        .includes(search.toLowerCase())
    );



  const fetchStudents = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_BASE_URL}/api/students`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });

      if (res.data.success) {
        let i = 1;
        setStudents(res.data.students.map((s) => ({
          _id: s._id,
          sno: i++,
          studentId: s.user?.userID || "N/A",
          name: s.user?.name || "N/A",
          department: s.user?.department || "N/A",
          specialExamCount: s.specialExamCount ?? 0,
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
    { name: "Student ID", selector: (row) => row.studentId, sortable: true, grow: 1.2, minWidth: "120px" },
    {
      name: "Image",
      cell: (row) => <Avatar src={row.profileImage} alt={row.name} />,
      width: "86px",
      center: true,
    },
    { name: "Name", selector: (row) => row.name, sortable: true, grow: 1.8, minWidth: "140px" },
    { name: "S.E.P.", selector: (row) => row.specialExamCount, sortable: true, grow: 0.9, minWidth: "85px", center: true },
    {
      name: "Action",
      cell: (row) => (
        <StudentButtons
          id={row._id}
          specialExamCount={row.specialExamCount}
          studentId={row.studentId}
          studentName={row.name}
          onRefresh={fetchStudents}
        />
      ),
      grow: 1.4,
      minWidth: "165px",
      center: true,
    },
  ];

  useEffect(() => {
    fetchAuthorityProfile();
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
        <h2 className="dashboard-title">Manage Students</h2>

        <div className="search-box glass">
          <input
            type="text"
            placeholder="Search by Student ID"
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

export default List;
