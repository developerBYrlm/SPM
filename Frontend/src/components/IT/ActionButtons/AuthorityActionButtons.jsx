import axios from "axios";
import { useNavigate } from "react-router-dom";
import { useToast } from "../../../context/ToastContext";
import "../../Dashboard/studentButtons.css";
import API_BASE_URL from "../../../config/api";


const AuthorityActionButtons = ({ id, onDeleteSuccess }) => {
  const navigate = useNavigate();
  const toast = useToast();

  const handleRemove = async () => {
    const confirmRemove = window.confirm("Are you sure you want to remove this Authority member?");

    if (confirmRemove) {
      try {
        const response = await axios.delete(
          `${API_BASE_URL}/api/authority/authority-remove/${id}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        );

        if (response.data.success) {
          toast.success("Authority removed successfully");
          if (onDeleteSuccess) onDeleteSuccess();
          else setTimeout(() => window.location.reload(), 700);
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
        onClick={() => navigate(`/it-dashboard/authority/authority-view/${id}`)}
        title="View"
      >
        <i className="fa-solid fa-eye"></i>
      </button>

      <button
        className="student-action-btn btn-edit"
        onClick={() => navigate(`/it-dashboard/authority/authority-edit/${id}`)}
        title="Edit"
      >
        <i className="fa-solid fa-pen-to-square"></i>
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

export default AuthorityActionButtons;
