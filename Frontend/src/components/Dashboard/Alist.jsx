import React, { useEffect, useState } from "react";
import { Link } from 'react-router-dom';
import axios from "axios";
import DataTable from "react-data-table-component";
import AcadButtons from "./acadButtons";
import Avatar from "../common/Avatar";
import "./list.css";
import './ViewActionButton/ViewActionButton.css'
import API_BASE_URL from "../../config/api";


// acad list

const AList = () => {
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
      if (!authority) return true;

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
      const res = await axios.get(`${API_BASE_URL}/api/acad`, {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
      });

      if (res.data.success) {
        let i = 1;
        setStudents(res.data.students.map((s) => ({
          _id: s._id,
          sno: i++,
          studentId: s.user?.userID || "N/A",
          name: s.user?.name || "N/A",
          department: s.user?.department,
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
    { name: "ACAD ID", selector: (row) => row.studentId, sortable: true, grow: 1.3, minWidth: "130px" },
    {
      name: "Image",
      cell: (row) => <Avatar src={row.profileImage} alt={row.name} />,
      width: "86px",
      center: true,
    },
    { name: "Name", selector: (row) => row.name, sortable: true, grow: 2, minWidth: "150px" },
    {
      name: "Action",
      cell: (row) => <AcadButtons id={row._id} onDeleteSuccess={fetchStudents} />,
      grow: 1.2,
      minWidth: "125px",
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
        <h2 className="dashboard-title">Manage ACAD</h2>

        <div className="search-box glass">
          <input
            type="text"
            placeholder="Search by ACAD ID"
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

export default AList;
