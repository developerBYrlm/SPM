import axios from 'axios';
import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useToast } from '../../context/ToastContext';
import PasswordInput from '../common/PasswordInput';
import '../Dashboard/add.css'
import '../Dashboard/ViewActionButton/ViewActionButton.css'
import API_BASE_URL from "../../config/api";


const FacultyProfileUpdate = () => {
  const navigate = useNavigate()
  const toast = useToast()
  const { id } = useParams()
  const [loading, setLoading] = useState(true)


  const [formData, setFormData] = useState({
    email: '',
    studentId: '',
    name: '',
    phone: '',
    password: '',
    image: null
  })

  useEffect(() => {
    const fetchStudent = async () => {
      try {
        const res = await axios.get(
          `${API_BASE_URL}/api/faculty/faculty-view/${id}`,
          {
            headers: {
              Authorization: `Bearer ${localStorage.getItem("token")}`
            }
          }
        )

        if (res.data.success) {
          const s = res.data.student

          setFormData({
            email: s.user.email,
            studentId: s.studentId,
            name: s.user.name,
            phone: s.phone,
            password: '',
            image: null
          })
        }
      } catch (err) {
        console.error(err)
      } finally {
        setLoading(false)
      }
    }

    fetchStudent()
  }, [id])


  if (loading) {
    return (
      <div className="loading">
        <div className="ring"></div>
      </div>
    );
  }


  const handleChange = (e) => {
    const { name, value, files } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: name === "image" ? files[0] : value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    const token = localStorage.getItem("token")
    if (!token) {
      toast.error("Unauthorized.")
      return
    }

    const formDataObj = new FormData()
    Object.entries(formData).forEach(([key, value]) => {
      if (value !== null && value !== "") {
        formDataObj.append(key, value)
      }
    })

    try {
      const res = await axios.post(
        `${API_BASE_URL}/api/faculty/faculty-edit/${id}`,
        formDataObj,
        {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      )

      if (res.data.success) {
        toast.success("Account updated successfully")
        navigate("/faculty-dashboard")
      }

    } catch (error) {
      console.error(error)
      toast.error(
        error.response?.data?.error ||
        "Server error occurred"
      )
    }
  }

  return (
    <div className="main-content">
      <div className="user-dashboard">

        <h2 className="form-title">Update Information</h2>

        <div className="back">

          <Link to="/faculty-dashboard">
            <i className="fa-solid fa-backward"></i>
          </Link>

        </div>

        <form className="glass-form" onSubmit={handleSubmit}>

          <div className="form-group">
            <label>Email</label>
            <input type="email" name="email" placeholder='Insert a Valid Email'
              onInput={(e) => e.target.value = e.target.value.replace(/[^a-z0-9.@]/g, '')}
              onChange={handleChange} />
          </div>

          <div className="form-group">
            <label>Acronym </label>
            <input type="text" name="studentId" placeholder='Insert Acronym' value={formData.studentId}
              onInput={(e) => e.target.value = e.target.value.replace(/[^A-Z]/g, '')}
              required
              readOnly
              onChange={handleChange} />
          </div>

          <div className="form-group">
            <label>Name</label>
            <input type="text" name="name" placeholder='Insert Full Name' value={formData.name}
              onInput={(e) => e.target.value = e.target.value.replace(/[^A-Za-z.\s]/g, '')}
              onChange={handleChange} />
          </div>

          <div className="form-group">
            <label>Phone</label>
            <input type="tel" name="phone" placeholder='01*********' maxLength={11}
              onInput={(e) => e.target.value = e.target.value.replace(/[^0-9]/g, '')}
              onChange={handleChange}
            />
          </div>

          <div className="form-group">
            <label>Update Password</label>
            <PasswordInput onChange={handleChange} />
          </div>

          <div className="form-group">
            <label>Profile Image</label>
            <input type="file" name="image" accept="image/*" onChange={handleChange} />
          </div>

          <button type="submit" className="submit-btn">
            <i className="fa-solid fa-floppy-disk"></i> Update Profile
          </button>

        </form>

      </div>
    </div>
  )
}

export default FacultyProfileUpdate
