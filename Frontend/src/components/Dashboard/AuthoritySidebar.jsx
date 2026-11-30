import React, { useEffect, useState, useCallback } from 'react'
import { NavLink, useNavigate, useLocation } from 'react-router-dom'
import axios from 'axios';
import { useAuth } from '../../context/authContext';
import './authoritySidebar.css'
import API_BASE_URL from "../../config/api";


const AuthoritySidebar = () => {
    const { user: authUser, logout } = useAuth();
    const [freshUser, setFreshUser] = useState(null);
    const user = freshUser || authUser;
    const [specialPendingCount, setSpecialPendingCount] = useState(0);
    const navigate = useNavigate();
    const location = useLocation();

  const fetchSpecialPendingCount = useCallback(async (dept) => {
    try {
      const token = localStorage.getItem("token");
      if (!token) return;

      const res = await axios.get(`${API_BASE_URL}/api/student-application`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (res.data.success && Array.isArray(res.data.applications)) {
        const count = res.data.applications.filter(
          (app) =>
            (!dept || app.department?.toLowerCase() === dept.toLowerCase()) &&
            app.requiresSpecialPermission === true &&
            app.specialPermissionGranted !== true &&
            app.authorityStatus === "Pending"
        ).length;
        setSpecialPendingCount(count);
      }
    } catch (e) {
      console.error("Failed to fetch special permission count:", e);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const fetchFreshProfile = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
        });
        if (active && res.data.success && res.data.user) {
          setFreshUser(res.data.user);
        }
      } catch (e) {
        console.error("Could not fetch fresh user profile:", e);
      }
    };

    if (localStorage.getItem("token")) {
      fetchFreshProfile();
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    const syncCount = async () => {
      try {
        const token = localStorage.getItem("token");
        if (!token) return;
        const res = await axios.get(`${API_BASE_URL}/api/student-application`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (active && res.data.success && Array.isArray(res.data.applications)) {
          const dept = user?.department;
          const count = res.data.applications.filter(
            (app) =>
              (!dept || app.department?.toLowerCase() === dept.toLowerCase()) &&
              app.requiresSpecialPermission === true &&
              app.specialPermissionGranted !== true &&
              app.authorityStatus === "Pending"
          ).length;
          setSpecialPendingCount(count);
        }
      } catch (e) {
        console.error("Failed to sync special permission count:", e);
      }
    };

    syncCount();
    return () => { active = false; };
  }, [location.pathname, user?.department]);

  useEffect(() => {
    const handlePermissionUpdate = () => {
      fetchSpecialPendingCount(user?.department);
    };
    window.addEventListener("specialPermissionUpdated", handlePermissionUpdate);
    return () => {
      window.removeEventListener("specialPermissionUpdated", handlePermissionUpdate);
    };
  }, [user?.department, fetchSpecialPendingCount]);

  const handleLogout = () => {
    
    sessionStorage.removeItem("authorityLoginPopup");

    if (logout) logout();

    navigate('/login'); 
};

  return (
      <div>
      <div className="sidebar">
        <h3 className="sidebar-titlee">
          <a
            href="https://www.nub.ac.bd/"
            target="_blank"
            rel="noopener noreferrer"
            title="Northern University Bangladesh"
          >
            NUB
          </a>
        </h3>
        <h3 className="sidebar-titles">Special Exam Management System</h3>

        <div className="sidebar-welcome">
          <p className="welcome-text">
            <span className="welcome-tag">Welcome</span>
            <span className="sidebar-designation">
              {user?.designation || "Authority"}
            </span>
            <span className="sidebar-user-name">{user?.name || "Authority"}</span>
          </p>
        </div>

        <ul className="sidebar-menu">
          <li>
            <NavLink to="/authority-dashboard" 
            end 
            className={({ isActive }) => 
            isActive 
            ? "sidebar-item custom-hover active" 
            : "sidebar-item custom-hover" }>
              
              <i className="fa-solid fa-gauge"></i>
              <span>Dashboard</span>
            </NavLink>
          </li>

          {/* under work.. */}
          {/* <li>
            <NavLink to="/authority-dashboard/students-routine"  className="sidebar-item custom-hover">
              <i class="fa-solid fa-calendar-days"></i>
              <span>Exam Routine</span>
            </NavLink>
          </li> */}

          <li>
            <NavLink to="/authority-dashboard/date-time" className="sidebar-item custom-hover">
              <i className="fa-solid fa-calendar-days"></i>
              <span>Date & Time</span>
            </NavLink>
          </li>

          <li>
            <NavLink to="/authority-dashboard/students" className="sidebar-item custom-hover">
              <i className="fa-solid fa-user-graduate"></i>
              <span>Students</span>
            </NavLink>
          </li>

          <li>
            <NavLink to="/authority-dashboard/students-applications" className="sidebar-item custom-hover">
              <i className="fa-solid fa-file"></i>
              <span>Student Application</span>
            </NavLink>
          </li> 

          <li>
            <NavLink to="/authority-dashboard/faculty" className="sidebar-item custom-hover">
              <i className="fa-solid fa-person-chalkboard"></i>
              <span>Faculty</span>
            </NavLink>
          </li>

          <li>
            <NavLink to="/authority-dashboard/acad" className="sidebar-item custom-hover">
              <i className="fa-solid fa-computer"></i>
              <span>ACAD</span>
            </NavLink>
          </li>

          <li>
            <NavLink to="/authority-dashboard/special-permission" className="sidebar-item custom-hover">
              <i className="fa-solid fa-key"></i>
              <span>5+ Exam Permission</span>
              <span className={`sidebar-count-badge ${specialPendingCount > 0 ? "has-items" : ""}`}>
                {specialPendingCount}
              </span>
            </NavLink>
          </li>

          {/* <li>
            <NavLink to="/authority-dashboard/leave" className="sidebar-item custom-hover">
              <i className="fa-solid fa-person-running"></i>
              <span>Leave</span>
            </NavLink>
          </li> */}

          

          {/* <li>
            <NavLink to="/authority-dashboard/settings" className="sidebar-item custom-hover">
              <i className="fa-solid fa-gears"></i>
              <span>Settings</span>
            </NavLink>
          </li> */}

        </ul>

        <div className='developer'>
          <a href="https://www.facebook.com/robiulislam.RLM"  target="_blank"  rel="noopener noreferrer">
          Developed by RLM (NUBian)            
          </a>
        </div>

        <div>
            <button className="logout-btn" onClick={handleLogout}>Log out</button>
        </div>
      </div>
    </div>
  );
};

  
export default AuthoritySidebar
