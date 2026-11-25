import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../context/ToastContext";
import './studentButtons.css'
import API_BASE_URL from "../../config/api";

const StudentButtons = ({ id, specialExamCount = 0, studentId = "", studentName = "", onRefresh }) => {
  const navigate = useNavigate();
  const toast = useToast();

  const handleGrantPermission = async () => {
    const confirmGrant = window.confirm(
      `Grant Special Examination Permission for ${studentName || studentId || "this student"}?\nThis student has attended ${specialExamCount} special exams.`
    );

    if (confirmGrant) {
      try {
        const response = await axios.put(
          `${API_BASE_URL}/api/student-application/grant-student-permission/${id}`,
          {},
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        );

        if (response.data.success) {
          toast.success(response.data.message || "Special permission granted successfully!");
          window.dispatchEvent(new Event("specialPermissionUpdated"));
          if (onRefresh) onRefresh();
        }
      } catch (error) {
        toast.error(error.response?.data?.message || error.response?.data?.error || "Failed to grant permission");
      }
    }
  };

  const handleRemove = async () => {
    const confirmRemove = window.confirm("Are you sure you want to remove this student?");

    if (confirmRemove) {
      try {
        const response = await axios.delete(
          `${API_BASE_URL}/api/students/remove/${id}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        );

        if (response.data.success) {
          toast.success("Student removed successfully");
          if (onRefresh) onRefresh();
        }
      } catch (error) {
        toast.error(error.response?.data?.error || "Delete failed");
      }
    }
  };

  return (
    <div className="action-btn-group">
      <button
        className="student-action-btn btn-view"
        onClick={() => navigate(`/authority-dashboard/students/view/${id}`)}
        title="View"
      >
        <i className="fa-solid fa-eye"></i>
      </button>

      <button
        className="student-action-btn btn-edit"
        onClick={() => navigate(`/authority-dashboard/students/edit/${id}`)}
        title="Edit"
      >
        <i className="fa-solid fa-pen-to-square"></i>
      </button>

      <button
        className={`student-action-btn btn-permission ${specialExamCount >= 5 ? "active" : "disabled"}`}
        onClick={specialExamCount >= 5 ? handleGrantPermission : undefined}
        disabled={specialExamCount < 5}
        title={
          specialExamCount >= 5
            ? `Grant 5+ Special Exam Permission (Attended ${specialExamCount} times)`
            : `Permission not required (Attended ${specialExamCount}/5 exams)`
        }
      >
        <i className="fa-solid fa-key"></i>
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

export default StudentButtons;