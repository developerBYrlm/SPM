import axios from 'axios'
import React, { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useToast } from '../../context/ToastContext'
import Avatar from '../common/Avatar'
import '../Dashboard/ViewActionButton/ViewActionButton.css'
import API_BASE_URL from "../../config/api";

const ACADProfile = () => {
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
          `${API_BASE_URL}/api/acad/acad-view/${id}`,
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
        toast.error("ACAD not found")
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
        <h2 className="dashboard-title">  ACAD Details</h2>

        <div className="back">
          <Link to="/acad-dashboard">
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
            alt={student.user?.name || "ACAD"}
            className="profile-avatar"
          />
        </div>

        <div className="student-info">
          <p><strong>ACAD Department: </strong> {student.user.department}</p>
          <p><strong>ACAD ID: </strong> {student.studentId}</p>
          <p><strong>Name:</strong> {student.user.name}</p>
          <p><strong>Email:</strong> {student.user.email}</p>
          <p><strong>Phone:</strong> {student.phone}</p>
          <p><strong>Gender:</strong> {student.gender}</p>
        </div>
      </div>
    </div>
  )
}

export default ACADProfile
