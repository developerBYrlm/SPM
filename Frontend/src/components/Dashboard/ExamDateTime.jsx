import React, { useEffect, useState } from "react";
import { useToast } from "../../context/ToastContext";
import "./add.css";
import API_BASE_URL from "../../config/api";

const ExamDateTime = () => {
  const toast = useToast();
  const [formData, setFormData] = useState({
    applicationDeadlineDate: "",
    applicationDeadlineText: "",
    specialExamStartDate: "",
    specialExamText: "",
  });

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const token = localStorage.getItem("token");

  // Change date to input format
  const formatDateForInput = (dateValue) => {
    if (!dateValue) return "";

    const date = new Date(dateValue);

    if (isNaN(date.getTime())) return "";

    return date.toISOString().slice(0, 10);
  };

  // Get saved exam schedule
  useEffect(() => {
    const fetchExamSchedule = async () => {
      try {
        const response = await fetch(
          `${API_BASE_URL}/api/exam-schedule`,
          {
            method: "GET",
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (data.success && data.schedule) {
          setFormData({
            applicationDeadlineDate: formatDateForInput(
              data.schedule.applicationDeadlineDate
            ),
            applicationDeadlineText:
              data.schedule.applicationDeadlineText || "",
            specialExamStartDate: formatDateForInput(
              data.schedule.specialExamStartDate
            ),
            specialExamText: data.schedule.specialExamText || "",
          });
        }
      } catch (error) {
        console.error("Fetch exam schedule error:", error);
      }
    };

    if (token) {
      fetchExamSchedule();
    }
  }, [token]);

  // Update input data
  const handleChange = (event) => {
    const { name, value } = event.target;

    setFormData((previousData) => ({
      ...previousData,
      [name]: value,
    }));
  };

  // Save or update exam schedule
  const handleSubmit = async (event) => {
    event.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(
        `${API_BASE_URL}/api/exam-schedule`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify(formData),
        }
      );

      const data = await response.json();

      if (data.success) {
        const msg = data.message || "Exam schedule saved successfully";
        setMessage(msg);
        toast.success(msg);

        if (data.schedule) {
          setFormData({
            applicationDeadlineDate: formatDateForInput(
              data.schedule.applicationDeadlineDate
            ),
            applicationDeadlineText:
              data.schedule.applicationDeadlineText || "",
            specialExamStartDate: formatDateForInput(
              data.schedule.specialExamStartDate
            ),
            specialExamText: data.schedule.specialExamText || "",
          });
        }
      } else {
        const errMsg = data.error || "Failed to save exam schedule";
        setMessage(errMsg);
        toast.error(errMsg);
      }
    } catch (error) {
      console.error("Save exam schedule error:", error);
      setMessage("Server error. Please try again.");
      toast.error("Server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="main-content">
      <div className="user-dashboard exam-date-dashboard">
        <h2 className="form-title">Exam Date & Mail Notice</h2>

        {message && <p className="exam-message">{message}</p>}

        <form
          className="glass-form exam-date-form"
          onSubmit={handleSubmit}
        >
          <div className="form-group">
            <label>Application Deadline Date</label>

            <input
              type="date"
              name="applicationDeadlineDate"
              value={formData.applicationDeadlineDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group exam-textarea-group">
            <label>Application Deadline Mail Text</label>

            <textarea
              name="applicationDeadlineText"
              value={formData.applicationDeadlineText}
              onChange={handleChange}
              placeholder="Write the mail text for application deadline..."
              required
            />
          </div>

          <div className="form-group">
            <label>Special Exam Start Date</label>

            <input
              type="date"
              name="specialExamStartDate"
              value={formData.specialExamStartDate}
              onChange={handleChange}
              required
            />
          </div>

          <div className="form-group exam-textarea-group">
            <label>Special Exam Mail Text</label>

            <textarea
              name="specialExamText"
              value={formData.specialExamText}
              onChange={handleChange}
              placeholder="Write the mail text for special exam reminder..."
              required
            />
          </div>

          <button
            type="submit"
            className="submit-btn"
            disabled={loading}
          >
            {loading ? "Saving..." : "Submit / Update"}
            <i className="fa-solid fa-paper-plane"></i>
          </button>
        </form>
      </div>
    </div>
  );
};

export default ExamDateTime;