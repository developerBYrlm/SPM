import React from "react";
import API_BASE_URL from "../../config/api";

const AttachmentViewer = ({ attachment, baseUrl = `${API_BASE_URL}` }) => {
  if (!attachment) return null;

  const cleanPath = attachment.replace(/^\/+/, "");
  const fileUrl = `${baseUrl}/${cleanPath}`;
  const isImage = /\.(jpg|jpeg|png|gif|webp)$/i.test(cleanPath);
  const pdfSrc = isImage ? fileUrl : `${fileUrl}#view=FitH&navpanes=0`;

  return (
    <div className="pdf-view">
      <div className="pdf-view-header">
        <h3 style={{ margin: 0 }}>
          <i
            className={`fa-solid ${isImage ? "fa-image" : "fa-file-pdf"}`}
            style={{ marginRight: "8px", WebkitTextFillColor: "#38bdf8" }}
          ></i>
          Attachment
        </h3>

        <div className="pdf-view-actions">
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="pdf-action-btn"
          >
            <i className="fa-solid fa-up-right-from-square"></i> Open Full View
          </a>

          <a
            href={fileUrl}
            download
            className="pdf-action-btn secondary"
          >
            <i className="fa-solid fa-download"></i> Download
          </a>
        </div>
      </div>

      <div className="pdf-frame-wrapper">
        {isImage ? (
          <img
            src={fileUrl}
            alt="Application Attachment"
            className="attachment-image-preview"
          />
        ) : (
          <iframe
            src={pdfSrc}
            title="Application Attachment PDF"
            className="attachment-pdf-frame"
          />
        )}
      </div>
    </div>
  );
};

export default AttachmentViewer;
