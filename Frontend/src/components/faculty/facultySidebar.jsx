import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/authContext';
import '../Dashboard/authoritySidebar.css';


const FacultySidebar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    sessionStorage.removeItem("facultyLoginPopup");
    if (logout) logout(); 
    navigate('/login');
  };
 
  return (
    <div>
      {/* Sidebar */}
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
        <h3 className="sidebar-titles">Special Exam Applications</h3>

        <div className="sidebar-welcome">
          <p className="welcome-text">
            <span className="welcome-tag">Welcome</span>
            <span className="sidebar-user-name">{user?.name || "Faculty"}</span>
          </p>
        </div>

        <ul className="sidebar-menu">
          <li>
            <NavLink
              to="/faculty-dashboard"
              end
              className={({ isActive }) =>
                isActive
                  ? "sidebar-item custom-hover active"
                  : "sidebar-item custom-hover"
              }
            >
              <i className="fa-solid fa-gauge"></i>
              <span>Dashboard</span>
            </NavLink>
          </li>

              {/* under work */}
          {/* <li>
            <NavLink to="/faculty-dashboard/student-routine-view-faculty"  className="sidebar-item custom-hover">
              
              <i class="fa-solid fa-calendar-days"></i>
              <span>Exam Routine</span>
            </NavLink>
          </li> */}

          <li>
            <NavLink to="/faculty-dashboard/students" className="sidebar-item custom-hover">
               <i className="fa-solid fa-user-graduate"></i>
                   <span>Students</span>
            </NavLink>
          </li>

          <li>
             <NavLink to="/faculty-dashboard/students-faculty-applications" className="sidebar-item custom-hover">
               <i className="fa-solid fa-file"></i>
               <span>Student Application</span>
             </NavLink>
         </li> 

        
        </ul>
        
        <div className='developer'>
          <a href="https://www.facebook.com/robiulislam.RLM"  target="_blank"  rel="noopener noreferrer">
          Developed by RLM (NUBian)            
          </a>
        </div>

        <div>
          <button className="logout-btn" onClick={handleLogout}>
            Log out
          </button>
        </div>
      </div>
    </div>
  );
};

export default FacultySidebar;
