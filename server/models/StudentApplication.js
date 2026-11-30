import mongoose, { Schema } from "mongoose";

const studentApplicationSchema = new mongoose.Schema({
  user: { type: Schema.Types.ObjectId, ref: "User", required: true },

  studentId: { type: String, required: true },
  name: { type: String, required: true },

  missedExamType: { type: String, required: true },
  missedExamDate: { type: Date, required: true },

  semester: { type: String, required: true, trim: true, uppercase: true },
  section: { type: String, required: true, trim: true, uppercase: true },
  reason: { type: String, required: true },

  department: {
    type: String,
    enum: ["CSE", "EEE", "BBA", "Law"],
    required: true
  },

  courses: [
    {
      courseTitle: String,
      facultyAcr: String,
      courseId: String,
      missedExamDate: Date,
      fine: Number
    }
  ],

  facultyStatuses: [
    {
      facultyAcr: { type: String, required: true },
      status: {
        type: String,
        enum: ["Pending", "Approved", "Rejected"],
        default: "Pending"
      }
    }
  ],

  totalFine: { type: Number, default: 0 },
  attachment: { type: String },

  authorityStatus: {
    type: String,
    enum: ["Pending", "Approved", "Rejected"],
    default: "Pending"
  },

  approvedByAuthority: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  headRecommendation: {
    status: {
      type: String,
      enum: ["Pending", "Recommended", "Unrecommended"],
      default: "Pending"
    },
    recommendedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    recommendedByName: { type: String, default: "" },
    recommendedAt: { type: Date, default: null },
    comment: { type: String, default: "" }
  },

  coordinatorRecommendation: {
    status: {
      type: String,
      enum: ["Pending", "Recommended", "Unrecommended"],
      default: "Pending"
    },
    recommendedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    recommendedByName: { type: String, default: "" },
    recommendedAt: { type: Date, default: null },
    comment: { type: String, default: "" }
  },

  deanRecommendation: {
    status: {
      type: String,
      enum: ["Pending", "Recommended", "Unrecommended"],
      default: "Pending"
    },
    recommendedBy: {
      type: Schema.Types.ObjectId,
      ref: "User",
      default: null
    },
    recommendedByName: { type: String, default: "" },
    recommendedAt: { type: Date, default: null },
    comment: { type: String, default: "" }
  },

  specialExamCounted: { type: Boolean, default: false },

  specialExamCountAtSubmission: { type: Number, default: 0 },
  requiresSpecialPermission: { type: Boolean, default: false },
  specialPermissionGranted: { type: Boolean, default: false },
  specialPermissionToken: { type: String, default: null },
  specialPermissionGrantedAt: { type: Date, default: null },
  specialPermissionGrantedBy: {
    type: Schema.Types.ObjectId,
    ref: "User",
    default: null
  },

  createdAt: { type: Date, default: Date.now }
});

export default mongoose.model("StudentApplication", studentApplicationSchema);