import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useToast } from '../../context/ToastContext'
import Avatar from '../common/Avatar'
import '../Dashboard/ViewActionButton/ViewActionButton.css'
import API_BASE_URL from "../../config/api";

const StudentProfile = () => {
  const { id } = useParams()
  const toast = useToast()
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStudent = async () => {

      if (!id || id === "null") {
        setLoading(false);
        return;
      }

      try {
        const response = await axios.get(
          `${API_BASE_URL}/api/students/view/${id}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`,
            },
          }
        )

        if (response.data.success) {
          setStudent(response.data.student)
        }
      } catch (error) {
        console.error(error)
        toast.error("Student not found")
      } finally {
        setLoading(false)
      }
    }

    fetchStudent()
  }, [id, toast])


  if (loading) {
    return (
      <div className="loading">
        <div className="ring"></div>
      </div>
    );
  }

  if (!student || !student.user) { return <div>No student data found for ID: {id}</div> }

  return (
    <div className="main-content">
      <div className="dashboard-container">
        <h2 className="dashboard-title">  Student Profile Details</h2>

        <div className="back">
          <Link to="/student-dashboard">
            <i className="fa-solid fa-backward"></i>
          </Link>

        </div>
        <div className="ImageFrame">
          <Avatar
            src={
              student.user?.profileImage
                ? `${API_BASE_URL}/imageUploads/uploads/${student.user.profileImage}`
                : ""
            }
            alt={student.user?.name || "Student"}
            className="profile-avatar"
          />
        </div>

        <div className="student-info">
          <p><strong>Department:</strong> {student.user.department}</p>
          <p><strong>Student ID:</strong> {student.studentId}</p>
          <p><strong>Name:</strong> {student.user.name}</p>
          <p><strong>Email:</strong> {student.user.email}</p>
          <p><strong>Phone:</strong> {student.phone}</p>
          <p><strong>Gender:</strong> {student.gender}</p>
          <p className="special-exam-count">
            <strong>
              Total participation in Special Exams:
            </strong>

            <span>
              {student.specialExamCount ?? 0}
            </span>
          </p>
          <p>
            <strong style={{ color: "#ffffff" }}>
              You may not attend the Special Exam more than <u>5 times</u>.
            </strong>
          </p>
        </div>
      </div>
    </div>
  )
}

export default StudentProfile
