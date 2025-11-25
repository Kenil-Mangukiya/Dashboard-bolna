import mongoose from "mongoose";

const calledPhoneSchema = new mongoose.Schema(
    {
        phone_number: {
            type: String,
            required: true,
            unique: true,
            index: true
        },
        called_at: {
            type: Date,
            default: Date.now,
            index: true
        }
    },
    {
        timestamps: true
    }
);

// Index for faster lookups
calledPhoneSchema.index({ phone_number: 1 });

const CalledPhone = mongoose.model("CalledPhone", calledPhoneSchema);

export default CalledPhone;

