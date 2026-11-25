import mongoose from "mongoose";
 
const userSchema = new mongoose.Schema({
    name: { type: String, required: true }, 
    email: { type: String, required: true },
    password: { type: String, required: true },
    userID: { type: String, required: true },

    role: { 
        type: String, 
        enum: ["authority", "student", "faculty", "ACAD", "IT"], 
        required: true 
    },
    designation: {
        type: String,
        enum: [
            "Department Head",
            "Dean of the Faculty",
            "Controller of Examination",
            "Coordinator",
            null
        ],
        default: null
    },
    department: { 
        type: String, 
        enum: ["Developer", "CSE", "EEE", "BBA", "Law", "IT team"], 
        required: true 
    },

    profileImage: { type: String },

    createdAt: { type: Date, default: Date.now },
    updatedAt: { type: Date, default: Date.now }
});

const User = mongoose.model("User", userSchema);
export default User;
