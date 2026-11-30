import React from "react";

const DashboardHeader = ({
  title,
  subtitle = "Special Exam Management System",
  icon = "fa-gauge-high",
}) => {
  return (
    <div className="dashboard-hero">
      <div className="dashboard-hero-icon" aria-hidden="true">
        <i className={`fa-solid ${icon}`}></i>
      </div>
      <div className="dashboard-hero-content">
        <h3 className="dashboard-hero-title">{title}</h3>
        {subtitle && <span className="dashboard-hero-subtitle">{subtitle}</span>}
      </div>
    </div>
  );
};

export default DashboardHeader;
