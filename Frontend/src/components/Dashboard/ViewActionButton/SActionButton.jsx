import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useToast } from '../../../context/ToastContext'
import Avatar from '../../common/Avatar'
import './ViewActionButton.css'
import API_BASE_URL from "../../../config/api";

const SActionButton = () => {
  const { id } = useParams()
  const toast = useToast()
  const [student, setStudent] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const fetchStudent = async () => {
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

  if (!student) { return <div>No student data found</div> }

  return (
    <div className="main-content">
      <div className="dashboard-container">
        <h2 className="dashboard-title">  Student Details</h2>

        <div className="back">
          <Link to="/authority-dashboard/students">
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
          <p><strong>Student Name:</strong> {student.user.name}</p>
          <p><strong>Email:</strong> {student.user.email}</p>
          <p><strong>Phone:</strong> {student.phone}</p>
          <p><strong>Gender:</strong> {student.gender}</p>
          <p className="special-exam-count">
            <strong>
              Approved Special Exam Count:
            </strong>

            <span>
              {student.specialExamCount ?? 0}
            </span>
          </p>
        </div>
      </div>
    </div>
  )
}

export default SActionButton
