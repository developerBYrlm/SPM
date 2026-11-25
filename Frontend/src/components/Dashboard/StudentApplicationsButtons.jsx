import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import { useToast } from '../../context/ToastContext';
import "./studentButtons.css"
import API_BASE_URL from "../../config/api";

const StudentApplicationButtons = ({ id, onDeleteSuccess }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();

  const basePath = location.pathname.startsWith('/it-dashboard')
    ? '/it-dashboard'
    : '/authority-dashboard';

  const handleRemove = async () => {
    if (window.confirm("Are you sure you want to remove this application?")) {
      try {
        const res = await axios.delete(`${API_BASE_URL}/api/student-application/application-remove/${id}`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` },
        });
        if (res.data.success) {
          toast.success("Application removed");
          window.dispatchEvent(new Event("specialPermissionUpdated"));
          onDeleteSuccess();
        }
      } catch (err) {
        console.error(err);
        toast.error("Failed to remove application");
      }
    }
  };

  return (
    <div className="action-btn-group">
      <button
        className="student-action-btn btn-view"
        onClick={() => navigate(`${basePath}/application/application-view/${id}`)}
        title="View"
      >
        <i className="fa-solid fa-eye"></i>
      </button>
      <button
        className="student-action-btn btn-leave"
        onClick={handleRemove}
        title="Remove"
      >
        <i className="fa-solid fa-trash-can"></i>
      </button>
    </div>
  );
};

export default StudentApplicationButtons;