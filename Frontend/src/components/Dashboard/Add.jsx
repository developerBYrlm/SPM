import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { useToast } from "../../context/ToastContext";
import "./add.css";
import API_BASE_URL from "../../config/api";

const Add = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    email: "", studentId: "", name: "", gender: "", phone: "",
    role: "", designation: "", department: "", password: "", image: null
  });

  // Update input data
  const handleChange = (e) => {
    const { name, value, files, type } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === "file" ? files?.[0] ?? null : value,
    }));
  };

  // Send data to server
  const handleSubmit = async (e) => {
    e.preventDefault();
    const token = localStorage.getItem("token");

    if (!token) {
      toast.error("Unauthorized. Please login again.");
      return;
    }

    // Create form data for text and image
    const formDataObj = new FormData();
    Object.entries(formData).forEach(([key, value]) => {
      if (value !== null && value !== "") formDataObj.append(key, value);
    });

    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/students/add`,
        formDataObj,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (res.data.success) {
        toast.success("Account created successfully");
        navigate("/authority-dashboard");
      }
    } catch (error) {
      console.error(error);
      toast.error(error.response?.data?.error || "Server error occurred");
    }
  };

  return (
    <div className="main-content">
      <div className="user-dashboard">
        <h2 className="form-title">Add New User</h2>

        {/* Back button */}
        <div className="back">
          <Link to="/authority-dashboard">
            <i className="fa-solid fa-backward"></i>
          </Link>
        </div>

        <form className="glass-form" onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Email</label>
            <input
              type="email" name="email" placeholder="Insert a Valid Email" required
              onInput={(e) => e.target.value = e.target.value.replace(/[^a-z0-9@.\s]/g, "")}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>ID / Acronym</label>
            <input
              type="text" name="studentId" placeholder="Insert Full ID / Acronym" required
              onInput={(e) => e.target.value = e.target.value.replace(/[^A-Z0-9\s]/g, "")}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Name</label>
            <input
              type="text" name="name" placeholder="Insert Full Name" required
              onInput={(e) => e.target.value = e.target.value.replace(/[^A-Za-z\s]/g, "")}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Gender</label>
            <select name="gender" required onChange={handleChange}>
              <option value="">Select Gender</option>
              <option value="Male">Male</option>
              <option value="Female">Female</option>
            </select>
          </div>

          <div className="form-group">
            <label>Phone</label>
            <input
              type="tel" name="phone" placeholder="01*********" maxLength={11} required
              onInput={(e) => e.target.value = e.target.value.replace(/[^0-9]/g, "")}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Department</label>
            <select name="department" required onChange={handleChange}>
              <option value="">Select Department</option>
              <option value="CSE">CSE</option>
              <option value="EEE">EEE</option>
              <option value="BBA">BBA</option>
              <option value="Law">Law</option>
            </select>
          </div>

          <div className="form-group">
            <label>Role</label>
            <select name="role" required onChange={handleChange} value={formData.role}>
              <option value="">Select Role</option>
              <option value="student">Student</option>
              <option value="faculty">Faculty</option>
              <option value="authority">Authority</option>
              <option value="ACAD">ACAD</option>
            </select>
          </div>

          {formData.role === "authority" && (
            <div className="form-group">
              <label>Authority Designation</label>
              <select
                name="designation"
                required
                onChange={handleChange}
                value={formData.designation}
              >
                <option value="">Select Designation</option>
                <option value="Department Head">Department Head</option>
                <option value="Dean of the Faculty">Dean of the Faculty</option>
                <option value="Controller of Examination">Controller of Examination</option>
                <option value="Coordinator">Coordinator</option>
              </select>
            </div>
          )}

          <div className="form-group password-group">
            <label>Password</label>
            <div className="password-wrapper">
              <input
                type={showPassword ? "text" : "password"} name="password"
                placeholder="Include letters, symbol & numbers" minLength={6}
                required onChange={handleChange}
              />

              {/* Show or hide password */}
              <i
                className={`fa-solid ${showPassword ? "fa-eye-slash" : "fa-eye"}`}
                onClick={() => setShowPassword(!showPassword)}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Profile Image</label>
            <input type="file" name="image" accept="image/*" onChange={handleChange} />
          </div>

          <button type="submit" className="submit-btn">
            Add <i className="fa-solid fa-user-plus"></i>
          </button>
        </form>
      </div>
    </div>
  );
};

export default Add;